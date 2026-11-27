import json

from shapely.geometry import shape
from shapely.ops import transform, unary_union, nearest_points
from pyproj import Transformer

FILE = "assets/maps/campus-map.geojson"

project = Transformer.from_crs(
    "EPSG:4326", "EPSG:32651", always_xy=True
).transform

with open(FILE, encoding="utf-8") as f:
    data = json.load(f)

paths = {}

for feature in data["features"]:
    props = feature.get("properties") or {}

    if props.get("category") != "pathway":
        continue

    geom = transform(project, shape(feature["geometry"]))

    paths[props["id"]] = {
        "name": props.get("name", "Unnamed"),
        "geometry": geom,
    }

isolated_ids = ["path-008", "path-009", "path-014"]

main_ids = [
    path_id for path_id in paths
    if path_id not in isolated_ids
]

main_network = unary_union([
    paths[path_id]["geometry"] for path_id in main_ids
])

print("\n=== ISOLATED PATH ENDPOINT INSPECTION ===")

for path_id in isolated_ids:
    path = paths[path_id]
    line = path["geometry"]

    print(f"\n{path_id}: {path['name']}")

    coords = list(line.coords)

    for label, coord in [
        ("START", coords[0]),
        ("END", coords[-1]),
    ]:
        from shapely.geometry import Point

        endpoint = Point(coord)
        _, nearest = nearest_points(endpoint, main_network)

        print(
            f"  {label}: "
            f"({coord[0]:.2f}, {coord[1]:.2f})"
        )
        print(
            f"    Nearest main-network point: "
            f"({nearest.x:.2f}, {nearest.y:.2f})"
        )
        print(
            f"    Gap: {endpoint.distance(nearest):.2f} m"
        )

print("\n=== CAMPUS GATE INSPECTION ===")

for feature in data["features"]:
    props = feature.get("properties") or {}

    if props.get("id") == "campus-gate":
        gate = transform(project, shape(feature["geometry"]))
        nearest_path, nearest_point = nearest_points(gate, main_network)

        print(f"Gate to main network: {gate.distance(nearest_point):.2f} m")
        print(f"Gate position: ({gate.x:.2f}, {gate.y:.2f})")
        print(
            f"Nearest network position: "
            f"({nearest_point.x:.2f}, {nearest_point.y:.2f})"
        )
        break

print("\nNo source files were modified.")
