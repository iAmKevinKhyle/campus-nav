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

for feature in data["features"]:
    props = feature.get("properties") or {}

    if props.get("category") != "pathway":
        continue

    geom = transform(project, shape(feature["geometry"]))

    paths.append({
        "id": props.get("id"),
        "name": props.get("name", "Unnamed"),
        "geometry": geom,
    })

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

print("\n=== UPDATED PATHWAY COMPONENTS ===")

for index, nodes in enumerate(components, start=1):
    node_set = set(nodes)
    component_segments = [
        segment for segment in segments
        if len(segment.coords) >= 2
        and key(segment.coords[0]) in node_set
        and key(segment.coords[-1]) in node_set
    ]

    component_geom = unary_union(component_segments)

    print(f"\nCOMPONENT {index}: {len(nodes)} nodes")

    for path in paths:
        shared = path["geometry"].intersection(component_geom).length

        if shared > 0.1:
            print(
                f"  {path['id']} | {path['name']} "
                f"| {shared:.2f} m"
            )

print("\n=== PATH-009 VS PATH-028 ===")

by_id = {p["id"]: p for p in paths}

if "path-009" in by_id and "path-028" in by_id:
    a = by_id["path-009"]["geometry"]
    b = by_id["path-028"]["geometry"]

    print(f"Path 009 length: {a.length:.2f} m")
    print(f"Path 028 length: {b.length:.2f} m")
    print(f"Shared length: {a.intersection(b).length:.2f} m")
    print(f"Distance apart: {a.distance(b):.2f} m")
    print(f"Hausdorff distance: {a.hausdorff_distance(b):.2f} m")
else:
    print("One or both pathway IDs were not found.")

print("\nNo source files were modified.")
