import json
from pathlib import Path
from collections import defaultdict

from shapely.geometry import shape, Point, LineString, MultiLineString
from shapely.ops import transform, unary_union
from pyproj import Transformer

GEOJSON_FILE = Path("assets/maps/campus-map.geojson")

# WGS84 longitude/latitude -> UTM Zone 51N, in meters
project = Transformer.from_crs(
    "EPSG:4326", "EPSG:32651", always_xy=True
).transform

with GEOJSON_FILE.open(encoding="utf-8") as f:
    data = json.load(f)

features = data.get("features", [])

paths = []
entrances = []
all_ids = []
invalid = []

for index, feature in enumerate(features):
    props = feature.get("properties") or {}
    geom_data = feature.get("geometry")

    feature_id = props.get("id", f"feature-{index}")
    category = props.get("category", "uncategorized")
    name = props.get("name", feature_id)

    if props.get("id"):
        all_ids.append(props["id"])

    if not geom_data:
        invalid.append(f"{feature_id}: missing geometry")
        continue

    try:
        geom = shape(geom_data)
        metric_geom = transform(project, geom)

        if not geom.is_valid:
            invalid.append(f"{feature_id}: invalid geometry")

        if category == "pathway":
            if metric_geom.geom_type in ("LineString", "MultiLineString"):
                paths.append({
                    "id": feature_id,
                    "name": name,
                    "geometry": metric_geom,
                    "length": metric_geom.length,
                })
            else:
                invalid.append(
                    f"{feature_id}: pathway is {metric_geom.geom_type}, not a line"
                )

        elif category == "entrance":
            if metric_geom.geom_type == "Point":
                entrances.append({
                    "id": feature_id,
                    "name": name,
                    "geometry": metric_geom,
                    "building_id": props.get("building_id"),
                    "place_id": props.get("place_id"),
                })
            else:
                invalid.append(
                    f"{feature_id}: entrance is {metric_geom.geom_type}, not a point"
                )

    except Exception as e:
        invalid.append(f"{feature_id}: {e}")

print("\n=== CAMPUS MAP VALIDATION ===")
print(f"Total features: {len(features)}")
print(f"Pathways: {len(paths)}")
print(f"Entrances: {len(entrances)}")

# 1. Check duplicate IDs
print("\n=== 1. DUPLICATE FEATURE IDS ===")
duplicates = sorted({
    item for item in all_ids if all_ids.count(item) > 1
})

if duplicates:
    for item in duplicates:
        print(f"WARNING: Duplicate ID: {item}")
else:
    print("No duplicate IDs found.")

# 2. Check entrance distance to nearest pathway
print("\n=== 2. ENTRANCE-TO-PATHWAY DISTANCES ===")

path_geometries = [p["geometry"] for p in paths]

if not path_geometries:
    print("WARNING: No pathway geometries found.")
else:
    combined_paths = unary_union(path_geometries)

    for entrance in entrances:
        point = entrance["geometry"]
        nearest_distance = point.distance(combined_paths)

        nearest_path = min(
            paths,
            key=lambda p: point.distance(p["geometry"])
        )

        status = "OK" if nearest_distance <= 3 else "CHECK"

        print(
            f"{status}: {entrance['id']} -> "
            f"{nearest_path['id']} "
            f"({nearest_distance:.2f} m)"
        )

# 3. Find substantial overlapping pathway geometry
print("\n=== 3. OVERLAPPING PATHWAYS ===")

overlap_found = False

for i, first in enumerate(paths):
    for second in paths[i + 1:]:
        shared = first["geometry"].intersection(second["geometry"])

        if shared.length > 1:
            shorter_length = min(first["length"], second["length"])
            ratio = shared.length / shorter_length if shorter_length else 0

            if ratio >= 0.20:
                overlap_found = True
                print(
                    f"CHECK: {first['id']} and {second['id']} "
                    f"share {shared.length:.2f} m "
                    f"({ratio * 100:.1f}% of shorter path)"
                )

if not overlap_found:
    print("No substantial overlaps detected.")

# 4. Analyze connected pathway components
print("\n=== 4. PATHWAY CONNECTIVITY ===")

if not path_geometries:
    print("Cannot analyze connectivity: no pathways.")
else:
    noded = unary_union(path_geometries)

    def extract_lines(geometry):
        if geometry.geom_type == "LineString":
            return [geometry]
        if geometry.geom_type == "MultiLineString":
            return list(geometry.geoms)
        if geometry.geom_type == "GeometryCollection":
            result = []
            for part in geometry.geoms:
                result.extend(extract_lines(part))
            return result
        return []

    segments = extract_lines(noded)

    # Endpoints within 10 cm are treated as the same graph node.
    def node_key(coord):
        return (round(coord[0], 1), round(coord[1], 1))

    graph = defaultdict(set)

    for segment in segments:
        coords = list(segment.coords)
        if len(coords) < 2:
            continue

        start = node_key(coords[0])
        end = node_key(coords[-1])

        graph[start].add(end)
        graph[end].add(start)

    unseen = set(graph)
    components = []

    while unseen:
        start = unseen.pop()
        stack = [start]
        component = {start}

        while stack:
            current = stack.pop()
            for neighbor in graph[current]:
                if neighbor in unseen:
                    unseen.remove(neighbor)
                    component.add(neighbor)
                    stack.append(neighbor)

        components.append(component)

    components.sort(key=len, reverse=True)

    print(f"Noded line segments: {len(segments)}")
    print(f"Connected components: {len(components)}")

    for i, component in enumerate(components, start=1):
        print(f"Component {i}: {len(component)} junction/end nodes")

    if len(components) > 1:
        print(
            "CHECK: The pathway network has multiple disconnected "
            "components. Some may be intentional."
        )
    else:
        print("All pathway lines form one connected network.")

# 5. Geometry problems
print("\n=== 5. GEOMETRY ISSUES ===")

if invalid:
    for issue in invalid:
        print(f"WARNING: {issue}")
else:
    print("No missing or invalid geometries detected.")

print("\n=== VALIDATION COMPLETE ===")
print("Original GeoJSON was not modified.")
