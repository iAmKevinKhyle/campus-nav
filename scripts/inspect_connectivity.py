import json
from collections import defaultdict

from shapely.geometry import shape
from shapely.ops import transform, unary_union
from pyproj import Transformer

FILE = "assets/maps/campus-map.geojson"

project = Transformer.from_crs(
    "EPSG:4326", "EPSG:32651", always_xy=True
).transform

with open(FILE, encoding="utf-8") as f:
    data = json.load(f)

paths = []
gate = None

for feature in data["features"]:
    props = feature.get("properties") or {}
    geom_data = feature.get("geometry")
    if not geom_data:
        continue

    geom = transform(project, shape(geom_data))

    if props.get("category") == "pathway":
        paths.append({
            "id": props.get("id", "unknown"),
            "name": props.get("name", "Unnamed"),
            "geometry": geom,
        })

    if props.get("id") == "campus-gate":
        gate = geom

noded = unary_union([p["geometry"] for p in paths])

def extract_lines(geom):
    if geom.geom_type == "LineString":
        return [geom]
    if geom.geom_type in ("MultiLineString", "GeometryCollection"):
        result = []
        for part in geom.geoms:
            result.extend(extract_lines(part))
        return result
    return []

segments = extract_lines(noded)

def key(coord):
    return (round(coord[0], 1), round(coord[1], 1))

graph = defaultdict(set)

for segment in segments:
    coords = list(segment.coords)
    if len(coords) < 2:
        continue
    a, b = key(coords[0]), key(coords[-1])
    graph[a].add(b)
    graph[b].add(a)

unseen = set(graph)
components = []

while unseen:
    start = unseen.pop()
    stack = [start]
    nodes = {start}

    while stack:
        current = stack.pop()
        for neighbor in graph[current]:
            if neighbor in unseen:
                unseen.remove(neighbor)
                nodes.add(neighbor)
                stack.append(neighbor)

    components.append(nodes)

components.sort(key=len, reverse=True)

component_geometries = []

for nodes in components:
    node_set = set(nodes)
    component_segments = []

    for segment in segments:
        coords = list(segment.coords)
        if len(coords) < 2:
            continue
        if key(coords[0]) in node_set and key(coords[-1]) in node_set:
            component_segments.append(segment)

    component_geometries.append(unary_union(component_segments))

print("\n=== PATHWAYS BY CONNECTED COMPONENT ===")

for i, component_geom in enumerate(component_geometries, start=1):
    print(f"\nCOMPONENT {i} ({len(components[i-1])} nodes)")

    assigned = []

    for path in paths:
        shared_length = path["geometry"].intersection(component_geom).length
        if shared_length > 0.1:
            assigned.append((path["id"], path["name"], shared_length))

    for path_id, name, length in sorted(assigned):
        print(f"  {path_id}: {name} ({length:.2f} m)")

    if i > 1:
        print(
            "  Distance to main component: "
            f"{component_geom.distance(component_geometries[0]):.2f} m"
        )

print("\n=== CAMPUS GATE CONNECTION CHECK ===")

if gate:
    for path in sorted(paths, key=lambda p: gate.distance(p["geometry"]))[:5]:
        print(
            f"{path['id']}: {path['name']} — "
            f"{gate.distance(path['geometry']):.2f} m"
        )
else:
    print("Campus gate point not found.")

print("\nNo source files were modified.")
