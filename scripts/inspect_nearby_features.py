import json

from shapely.geometry import shape, Point
from shapely.ops import transform, unary_union
from pyproj import Transformer

FILE = "assets/maps/campus-map.geojson"

project = Transformer.from_crs(
    "EPSG:4326", "EPSG:32651", always_xy=True
).transform

with open(FILE, encoding="utf-8") as f:
    data = json.load(f)

paths = []
points = []

for feature in data["features"]:
    props = feature.get("properties") or {}
    if not feature.get("geometry"):
        continue

    geom = transform(project, shape(feature["geometry"]))

    if props.get("category") == "pathway":
        paths.append({
            "id": props.get("id"),
            "name": props.get("name", "Unnamed"),
            "geometry": geom,
        })

    elif geom.geom_type == "Point":
        points.append({
            "id": props.get("id", "unknown"),
            "name": props.get("name", "Unnamed"),
            "category": props.get("category", "unknown"),
            "geometry": geom,
        })

main_ids = {"path-008", "path-009", "path-014"}
main_network = unary_union([
    p["geometry"] for p in paths if p["id"] not in main_ids
])

print("\n=== NEAREST FEATURES TO ISOLATED PATH ENDPOINTS ===")

for path in paths:
    if path["id"] not in main_ids:
        continue

    coords = list(path["geometry"].coords)

    print(f"\n{path['id']}: {path['name']}")

    for label, coord in [("START", coords[0]), ("END", coords[-1])]:
        endpoint = Point(coord)

        print(f"\n  {label}:")

        nearest_points_list = sorted(
            points,
            key=lambda p: endpoint.distance(p["geometry"])
        )[:5]

        for item in nearest_points_list:
            print(
                f"    {item['id']} | {item['name']} "
                f"[{item['category']}] — "
                f"{endpoint.distance(item['geometry']):.2f} m"
            )

        print(
            f"    Main pathway network — "
            f"{endpoint.distance(main_network):.2f} m"
        )

print("\n=== GATE NEARBY FEATURES ===")

for item in points:
    if item["id"] == "campus-gate":
        gate = item["geometry"]

        for nearby in sorted(
            points,
            key=lambda p: gate.distance(p["geometry"])
        )[:8]:
            print(
                f"{nearby['id']} | {nearby['name']} "
                f"[{nearby['category']}] — "
                f"{gate.distance(nearby['geometry']):.2f} m"
            )
        break

print("\nNo source files were modified.")
