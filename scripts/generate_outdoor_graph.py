import json
import math
from collections import defaultdict
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import LineString, Point, shape
from shapely.ops import nearest_points, substring, transform, unary_union

SOURCE = Path("assets/maps/campus-map.geojson")
OUTPUT = Path("assets/maps/outdoor-graph.json")

# Measured from the campus pathway endpoint diagnostics.
ENDPOINT_SNAP_TOLERANCE = 0.025
DESTINATION_SNAP_TOLERANCE = 0.15
SOURCE_MATCH_TOLERANCE = 0.03

# These points must remain excluded from student routing.
EXCLUDED_POINTS = {"guard-house", "back-stage"}

TO_METERS = Transformer.from_crs(
    "EPSG:4326", "EPSG:32651", always_xy=True
).transform

TO_WGS84 = Transformer.from_crs(
    "EPSG:32651", "EPSG:4326", always_xy=True
).transform


def project_geometry(geometry):
    return transform(TO_METERS, geometry)


def get_lines(geometry):
    if geometry.geom_type == "LineString":
        return [geometry]

    if hasattr(geometry, "geoms"):
        result = []
        for part in geometry.geoms:
            result.extend(get_lines(part))
        return result

    return []


def distance(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


class UnionFind:
    def __init__(self, size):
        self.parent = list(range(size))
        self.rank = [0] * size

    def find(self, value):
        if self.parent[value] != value:
            self.parent[value] = self.find(self.parent[value])
        return self.parent[value]

    def union(self, a, b):
        ra = self.find(a)
        rb = self.find(b)

        if ra == rb:
            return

        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra

        self.parent[rb] = ra

        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1


def cluster_endpoints(endpoints, tolerance):
    """
    Cluster nearby segment endpoints transitively.
    Return endpoint -> cluster mapping and cluster coordinates.
    """
    uf = UnionFind(len(endpoints))

    for i in range(len(endpoints)):
        for j in range(i + 1, len(endpoints)):
            if distance(endpoints[i], endpoints[j]) <= tolerance:
                uf.union(i, j)

    members = defaultdict(list)

    for index, coordinate in enumerate(endpoints):
        members[uf.find(index)].append(coordinate)

    clusters = {}

    for root, coordinates in members.items():
        x = sum(p[0] for p in coordinates) / len(coordinates)
        y = sum(p[1] for p in coordinates) / len(coordinates)

        representative = (round(x, 3), round(y, 3))

        max_displacement = max(
            distance(p, representative) for p in coordinates
        )

        clusters[root] = {
            "coordinate": representative,
            "memberCount": len(coordinates),
            "maxDisplacementMeters": max_displacement,
        }

    endpoint_to_root = {
        index: uf.find(index)
        for index in range(len(endpoints))
    }

    return endpoint_to_root, clusters


def source_coverage(section, source_geometry):
    """
    Estimate what fraction of a physical edge lies within the
    source-match tolerance of an original pathway.
    """
    count = max(3, math.ceil(section.length / 0.25) + 1)

    covered = 0
    distances = []

    for i in range(count):
        measure = section.length * i / (count - 1)
        sample = section.interpolate(measure)
        gap = source_geometry.distance(sample)

        distances.append(gap)

        if gap <= SOURCE_MATCH_TOLERANCE:
            covered += 1

    return covered / count, sum(distances) / len(distances)


def main():
    with SOURCE.open("r", encoding="utf-8") as f:
        data = json.load(f)

    source_paths = []
    points = []

    for feature in data["features"]:
        geometry_data = feature.get("geometry")

        if not geometry_data:
            continue

        props = feature.get("properties", {})
        geometry = project_geometry(shape(geometry_data))

        if props.get("category") == "pathway":
            if geometry.geom_type != "LineString":
                raise ValueError(
                    f"Pathway {props.get('id')} is not a LineString"
                )

            source_paths.append({
                "id": props.get("id"),
                "name": props.get("name", "Unnamed pathway"),
                "pathType": props.get("path_type", "pathway"),
                "accessibleSourceValue": props.get("accessible"),
                "geometry": geometry,
            })

        elif geometry.geom_type == "Point":
            feature_id = props.get("id")

            if feature_id in EXCLUDED_POINTS:
                continue

            points.append({
                "id": feature_id,
                "name": props.get("name", "Unnamed point"),
                "category": props.get("category"),
                "geometry": geometry,
            })

    if not source_paths:
        raise RuntimeError("No pathway features found.")

    # Dissolve exact overlaps and node exact intersections.
    network = unary_union([
        item["geometry"] for item in source_paths
    ])

    components = [
        line for line in get_lines(network)
        if line.length > 0.001
    ]

    if not components:
        raise RuntimeError("No usable pathway geometry found.")

    print("=== SOURCE NETWORK ===")
    print(f"Original pathways: {len(source_paths)}")
    print(f"Noded line components: {len(components)}")
    print(f"Physical network length: {network.length:.3f} m")

    # Find the nearest pathway position for each eligible destination.
    # These positions will become graph nodes after the lines are split.
    component_splits = defaultdict(list)
    destination_positions = {}
    unconnected_points = []

    for item in points:
        nearest = nearest_points(item["geometry"], network)[1]
        snap_distance = item["geometry"].distance(nearest)

        if snap_distance > DESTINATION_SNAP_TOLERANCE:
            unconnected_points.append({
                "id": item["id"],
                "name": item["name"],
                "distanceMeters": round(snap_distance, 3),
            })
            continue

        best_index = min(
            range(len(components)),
            key=lambda i: components[i].distance(item["geometry"])
        )

        component = components[best_index]
        projected_point = nearest_points(
            item["geometry"], component
        )[1]

        measure = component.project(projected_point)
        component_splits[best_index].append(measure)

        destination_positions[item["id"]] = {
            "name": item["name"],
            "category": item["category"],
            "coordinate": (
                projected_point.x,
                projected_point.y
            ),
            "snapDistanceMeters": snap_distance,
        }

    # Split noded components at destination positions.
    sections = []

    for component_index, component in enumerate(components):
        measures = [0.0, component.length]
        measures.extend(component_splits[component_index])

        measures.sort()

        unique_measures = []

        for measure in measures:
            if (
                not unique_measures
                or measure - unique_measures[-1] > 0.001
            ):
                unique_measures.append(measure)

        for i in range(1, len(unique_measures)):
            start = unique_measures[i - 1]
            end = unique_measures[i]

            if end - start <= 0.001:
                continue

            section = substring(component, start, end)

            if (
                section.geom_type == "LineString"
                and section.length > 0.001
            ):
                sections.append(section)

    # Each section has two endpoints. Cluster nearby endpoints so
    # physically connected walkways receive the same graph node.
    endpoints = []

    for section in sections:
        endpoints.append(section.coords[0][:2])
        endpoints.append(section.coords[-1][:2])

    endpoint_to_root, clusters = cluster_endpoints(
        endpoints,
        ENDPOINT_SNAP_TOLERANCE
    )

    print("\n=== ENDPOINT NORMALIZATION ===")
    print(f"Segment sections: {len(sections)}")
    print(f"Original endpoints: {len(endpoints)}")
    print(f"Shared graph nodes: {len(clusters)}")

    max_displacement = max(
        (
            item["maxDisplacementMeters"]
            for item in clusters.values()
        ),
        default=0.0
    )

    print(
        "Maximum endpoint displacement: "
        f"{max_displacement:.4f} m"
    )

    # Give graph nodes deterministic IDs based on their coordinates.
    ordered_roots = sorted(
        clusters,
        key=lambda root: clusters[root]["coordinate"]
    )

    root_to_id = {
        root: f"out-{index:04d}"
        for index, root in enumerate(ordered_roots, 1)
    }

    nodes = []

    for root in ordered_roots:
        x, y = clusters[root]["coordinate"]
        longitude, latitude = TO_WGS84(x, y)

        nodes.append({
            "id": root_to_id[root],
            "x": x,
            "y": y,
            "longitude": longitude,
            "latitude": latitude,
            "endpointCount": clusters[root]["memberCount"],
            "maxSnapDisplacementMeters": round(
                clusters[root]["maxDisplacementMeters"], 4
            ),
        })

    # Construct edges using the shared endpoint-cluster coordinates.
    raw_edges = []

    for index, section in enumerate(sections):
        start_root = endpoint_to_root[index * 2]
        end_root = endpoint_to_root[index * 2 + 1]

        if start_root == end_root:
            continue

        start_coordinate = clusters[start_root]["coordinate"]
        end_coordinate = clusters[end_root]["coordinate"]

        coordinates = [
            (round(x, 3), round(y, 3))
            for x, y in section.coords
        ]

        coordinates[0] = start_coordinate
        coordinates[-1] = end_coordinate

        adjusted = LineString(coordinates)

        if adjusted.length <= 0.001:
            continue

        matching_paths = []

        for source in source_paths:
            coverage, mean_distance = source_coverage(
                adjusted, source["geometry"]
            )

            if coverage >= 0.80:
                matching_paths.append({
                    "id": source["id"],
                    "name": source["name"],
                    "pathType": source["pathType"],
                    "accessibilitySourceValue":
                        source["accessibleSourceValue"],
                })

        raw_edges.append({
            "fromRoot": start_root,
            "toRoot": end_root,
            "geometry": adjusted,
            "sourcePaths": matching_paths,
        })

    # Combine duplicate physical edges only when their geometries
    # are also within the source-match tolerance.
    grouped_edges = {}

    for edge in raw_edges:
        pair = tuple(sorted((
            edge["fromRoot"],
            edge["toRoot"]
        )))

        existing = grouped_edges.get(pair)

        if existing is None:
            grouped_edges[pair] = edge
            continue

        if (
            existing["geometry"].hausdorff_distance(
                edge["geometry"]
            ) <= SOURCE_MATCH_TOLERANCE
        ):
            known = {
                item["id"]: item
                for item in existing["sourcePaths"]
            }

            for item in edge["sourcePaths"]:
                known[item["id"]] = item

            existing["sourcePaths"] = list(known.values())
        else:
            # Preserve distinct geometry rather than silently
            # merging two potentially different walkways.
            pair = pair + (len(grouped_edges),)
            grouped_edges[pair] = edge

    edges = []
    edges_without_source = []

    for index, edge in enumerate(
        sorted(
            grouped_edges.values(),
            key=lambda item: (
                min(item["fromRoot"], item["toRoot"]),
                max(item["fromRoot"], item["toRoot"])
            )
        ),
        1
    ):
        source_items = sorted(
            edge["sourcePaths"],
            key=lambda item: item["id"] or ""
        )

        from_id = root_to_id[edge["fromRoot"]]
        to_id = root_to_id[edge["toRoot"]]

        if not source_items:
            edges_without_source.append(f"edge-{index:04d}")

        edges.append({
            "id": f"edge-{index:04d}",
            "fromNodeId": from_id,
            "toNodeId": to_id,
            "distanceMeters": round(edge["geometry"].length, 3),
            "coordinates": [
                [round(x, 3), round(y, 3)]
                for x, y in edge["geometry"].coords
            ],
            "bidirectional": True,
            "pathTypes": sorted({
                item["pathType"] for item in source_items
            }),
            "sourcePathIds": [
                item["id"] for item in source_items
            ],
            "sourcePaths": source_items,
            "accessibilityStatus": "unverified",
        })

    # Attach each destination to its nearest shared graph node.
    destinations = []
    destination_node_errors = []

    for feature_id, item in destination_positions.items():
        coordinate = item["coordinate"]

        nearest_root = min(
            clusters,
            key=lambda root: distance(
                coordinate,
                clusters[root]["coordinate"]
            )
        )

        node_distance = distance(
            coordinate,
            clusters[nearest_root]["coordinate"]
        )

        if node_distance > ENDPOINT_SNAP_TOLERANCE + 0.002:
            destination_node_errors.append({
                "id": feature_id,
                "nodeDistanceMeters": round(node_distance, 4),
            })
            continue

        destinations.append({
            "featureId": feature_id,
            "name": item["name"],
            "category": item["category"],
            "nodeId": root_to_id[nearest_root],
            "snapDistanceMeters": round(
                item["snapDistanceMeters"], 3
            ),
        })

    output = {
        "metadata": {
            "source": str(SOURCE),
            "coordinateSystem": "EPSG:32651",
            "distanceUnit": "meters",
            "endpointSnapToleranceMeters":
                ENDPOINT_SNAP_TOLERANCE,
            "destinationSnapToleranceMeters":
                DESTINATION_SNAP_TOLERANCE,
            "sourceMatchToleranceMeters":
                SOURCE_MATCH_TOLERANCE,
            "pathwayFeatureCount": len(source_paths),
            "nodedNetworkComponents": len(components),
            "networkLengthMeters": round(network.length, 3),
            "endpointSnappingApplied": True,
            "overlappingPathwaysMerged": True,
            "accessibilityVerified": False,
        },
        "nodes": nodes,
        "edges": edges,
        "destinations": sorted(
            destinations,
            key=lambda item: item["featureId"]
        ),
        "unconnectedPoints": unconnected_points,
        "edgesWithoutSourcePaths": edges_without_source,
        "destinationNodeErrors": destination_node_errors,
        "excludedFeatures": sorted(EXCLUDED_POINTS),
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)

    with OUTPUT.open("w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    print("\n=== OUTDOOR GRAPH GENERATED ===")
    print(f"Nodes: {len(nodes)}")
    print(f"Physical edges: {len(edges)}")
    print(f"Destinations: {len(destinations)}")
    print(f"Unconnected points: {len(unconnected_points)}")
    print(f"Edges without source paths: {len(edges_without_source)}")
    print(f"Destination node errors: {len(destination_node_errors)}")
    print(f"Output: {OUTPUT}")

    if unconnected_points:
        print("\n=== UNCONNECTED DESTINATIONS ===")
        for item in unconnected_points:
            print(
                f'{item["id"]}: '
                f'{item["distanceMeters"]:.3f} m'
            )

    if edges_without_source:
        print("\n=== EDGES WITHOUT SOURCE PATHS ===")
        print(", ".join(edges_without_source))

    if destination_node_errors:
        print("\n=== DESTINATION NODE ERRORS ===")
        for item in destination_node_errors:
            print(item)


if __name__ == "__main__":
    main()
