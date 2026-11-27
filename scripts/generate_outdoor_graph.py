import json
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import LineString, Point, shape
from shapely.ops import nearest_points, transform, unary_union

SOURCE = Path("assets/maps/campus-map.geojson")
OUTPUT = Path("assets/maps/outdoor-graph.json")

# Coordinate reference systems
TO_METERS = Transformer.from_crs(
    "EPSG:4326", "EPSG:32651", always_xy=True
).transform

TO_WGS84 = Transformer.from_crs(
    "EPSG:32651", "EPSG:4326", always_xy=True
).transform

# Conservative tolerance for associating surveyed points with pathways.
SNAP_TOLERANCE = 0.15

# Points that must not become student routing destinations.
EXCLUDED_POINTS = {
    "guard-house",
    "back-stage",
}

def project_geometry(geometry):
    return transform(TO_METERS, geometry)

def rounded_coordinate(x, y):
    return (round(x, 3), round(y, 3))

def line_components(geometry):
    if geometry.geom_type == "LineString":
        return [geometry]

    if geometry.geom_type == "MultiLineString":
        return list(geometry.geoms)

    if geometry.geom_type == "GeometryCollection":
        result = []
        for item in geometry.geoms:
            result.extend(line_components(item))
        return result

    return []

def main():
    with SOURCE.open("r", encoding="utf-8") as file:
        data = json.load(file)

    source_paths = []
    projected_points = []

    for feature in data["features"]:
        props = feature.get("properties", {})
        geometry_data = feature.get("geometry")

        if not geometry_data:
            continue

        geometry = project_geometry(shape(geometry_data))
        category = props.get("category")

        if category == "pathway" and geometry.geom_type == "LineString":
            source_paths.append({
                "id": props.get("id"),
                "name": props.get("name", "Unnamed pathway"),
                "path_type": props.get("path_type", "pathway"),
                "accessible_source_value": props.get("accessible"),
                "geometry": geometry,
            })

        elif geometry.geom_type == "Point":
            feature_id = props.get("id")

            if feature_id in EXCLUDED_POINTS:
                continue

            projected_points.append({
                "id": feature_id,
                "name": props.get("name", "Unnamed point"),
                "category": category,
                "geometry": geometry,
            })

    if not source_paths:
        raise RuntimeError("No pathway LineStrings found in the GeoJSON.")

    # Dissolve overlapping paths and node their intersections.
    network = unary_union([item["geometry"] for item in source_paths])
    components = line_components(network)

    # Each physical segment is stored once.
    raw_edges = {}
    point_node_ids = {}
    unsnapped_points = []

    for component in components:
        coordinates = list(component.coords)

        # Find eligible points that lie close to this component.
        component_points = []

        for item in projected_points:
            nearest = nearest_points(item["geometry"], component)[1]
            distance = item["geometry"].distance(nearest)

            if distance <= SNAP_TOLERANCE:
                measure = component.project(nearest)
                component_points.append((measure, item, nearest))

        # Split each straight coordinate segment at nearby point locations.
        cumulative = [0.0]
        for index in range(1, len(coordinates)):
            segment = LineString([
                coordinates[index - 1],
                coordinates[index]
            ])
            cumulative.append(cumulative[-1] + segment.length)

        for index in range(1, len(coordinates)):
            x1, y1 = coordinates[index - 1]
            x2, y2 = coordinates[index]

            segment_start = cumulative[index - 1]
            segment_end = cumulative[index]

            segment = LineString([(x1, y1), (x2, y2)])

            if segment.length == 0:
                continue

            breakpoints = [(0.0, rounded_coordinate(x1, y1)),
                           (segment.length, rounded_coordinate(x2, y2))]

            for measure, item, nearest in component_points:
                if segment_start - 0.001 <= measure <= segment_end + 0.001:
                    local_measure = max(
                        0.0,
                        min(segment.length, measure - segment_start)
                    )
                    coord = segment.interpolate(local_measure)
                    breakpoints.append((
                        local_measure,
                        rounded_coordinate(coord.x, coord.y)
                    ))
                    point_node_ids[item["id"]] = rounded_coordinate(
                        nearest.x, nearest.y
                    )

            breakpoints.sort(key=lambda entry: entry[0])

            # Remove duplicate breakpoints.
            unique_breakpoints = []
            seen = set()

            for measure, coordinate in breakpoints:
                if coordinate not in seen:
                    unique_breakpoints.append((measure, coordinate))
                    seen.add(coordinate)

            for pair_index in range(1, len(unique_breakpoints)):
                start_measure, start_coord = unique_breakpoints[pair_index - 1]
                end_measure, end_coord = unique_breakpoints[pair_index]

                if start_coord == end_coord:
                    continue

                # Determine which original pathways cover this physical segment.
                physical_segment = LineString([start_coord, end_coord])
                midpoint = physical_segment.interpolate(0.5, normalized=True)

                matching_paths = []

                for source in source_paths:
                    overlap_length = physical_segment.intersection(
                        source["geometry"]
                    ).length

                    if overlap_length >= physical_segment.length - 0.02:
                        matching_paths.append(source)

                if not matching_paths:
                    continue

                # Stable, direction-independent edge key.
                edge_key = tuple(sorted([start_coord, end_coord]))

                if edge_key not in raw_edges:
                    raw_edges[edge_key] = {
                        "from": edge_key[0],
                        "to": edge_key[1],
                        "distanceMeters": round(
                            physical_segment.length, 3
                        ),
                        "sourcePaths": [],
                    }

                existing_ids = {
                    item["id"]
                    for item in raw_edges[edge_key]["sourcePaths"]
                }

                for source in matching_paths:
                    if source["id"] not in existing_ids:
                        raw_edges[edge_key]["sourcePaths"].append({
                            "id": source["id"],
                            "name": source["name"],
                            "pathType": source["path_type"],
                            "accessibilitySourceValue":
                                source["accessible_source_value"],
                        })
                        existing_ids.add(source["id"])

    # Report points that were too far from every pathway.
    for item in projected_points:
        if item["id"] not in point_node_ids:
            nearest = nearest_points(item["geometry"], network)[1]
            distance = item["geometry"].distance(nearest)

            unsnapped_points.append({
                "id": item["id"],
                "name": item["name"],
                "distanceMeters": round(distance, 3),
            })

    # Assign deterministic node IDs from sorted projected coordinates.
    coordinates = set()

    for edge in raw_edges.values():
        coordinates.add(edge["from"])
        coordinates.add(edge["to"])

    for coordinate in point_node_ids.values():
        coordinates.add(coordinate)

    sorted_coordinates = sorted(coordinates)
    coordinate_to_id = {
        coordinate: f"out-{index + 1:04d}"
        for index, coordinate in enumerate(sorted_coordinates)
    }

    nodes = []

    for coordinate in sorted_coordinates:
        x, y = coordinate
        longitude, latitude = TO_WGS84(x, y)

        nodes.append({
            "id": coordinate_to_id[coordinate],
            "x": x,
            "y": y,
            "longitude": longitude,
            "latitude": latitude,
        })

    edges = []

    for index, edge in enumerate(
        sorted(raw_edges.values(), key=lambda item: (
            item["from"], item["to"]
        )),
        start=1
    ):
        source_paths_for_edge = sorted(
            edge["sourcePaths"],
            key=lambda item: item["id"] or ""
        )

        edges.append({
            "id": f"edge-{index:04d}",
            "fromNodeId": coordinate_to_id[edge["from"]],
            "toNodeId": coordinate_to_id[edge["to"]],
            "distanceMeters": edge["distanceMeters"],
            "bidirectional": True,
            "pathTypes": sorted({
                item["pathType"] for item in source_paths_for_edge
            }),
            "sourcePathIds": [
                item["id"] for item in source_paths_for_edge
            ],
            "sourcePaths": source_paths_for_edge,
            "accessibilityStatus": "unverified",
        })

    destinations = []

    for item in projected_points:
        coordinate = point_node_ids.get(item["id"])

        if coordinate is None:
            continue

        destinations.append({
            "featureId": item["id"],
            "name": item["name"],
            "category": item["category"],
            "nodeId": coordinate_to_id[coordinate],
        })

    output = {
        "metadata": {
            "source": str(SOURCE),
            "coordinateSystem": "EPSG:32651",
            "distanceUnit": "meters",
            "snapToleranceMeters": SNAP_TOLERANCE,
            "pathwayFeatureCount": len(source_paths),
            "overlappingPathwaysMerged": True,
            "accessibilityVerified": False,
        },
        "nodes": nodes,
        "edges": edges,
        "destinations": destinations,
        "unconnectedPoints": unsnapped_points,
        "excludedFeatures": sorted(EXCLUDED_POINTS),
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)

    with OUTPUT.open("w", encoding="utf-8") as file:
        json.dump(output, file, indent=2, ensure_ascii=False)

    print("=== OUTDOOR GRAPH GENERATED ===")
    print(f"Source pathways: {len(source_paths)}")
    print(f"Graph nodes: {len(nodes)}")
    print(f"Physical edges: {len(edges)}")
    print(f"Destinations connected: {len(destinations)}")
    print(f"Points requiring review: {len(unsnapped_points)}")
    print(f"Output: {OUTPUT}")

    if unsnapped_points:
        print("\n=== POINTS REQUIRING REVIEW ===")
        for item in unsnapped_points:
            print(
                f"{item['id']}: {item['distanceMeters']:.3f} m "
                f"({item['name']})"
            )

    print("\n=== DESTINATIONS ===")
    for item in destinations:
        print(f"{item['featureId']} -> {item['nodeId']}")

if __name__ == "__main__":
    main()
