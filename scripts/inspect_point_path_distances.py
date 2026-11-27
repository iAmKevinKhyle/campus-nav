import json
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import Point, shape
from shapely.ops import transform, unary_union

GEOJSON = Path("assets/maps/campus-map.geojson")

with GEOJSON.open() as f:
    data = json.load(f)

project = Transformer.from_crs(
    "EPSG:4326",
    "EPSG:32651",
    always_xy=True
).transform

pathways = []
points = []

for feature in data["features"]:
    geometry = shape(feature["geometry"])
    props = feature.get("properties", {})

    if props.get("category") == "pathway":
        pathways.append(transform(project, geometry))

    elif geometry.geom_type == "Point":
        points.append((props, transform(project, geometry)))

network = unary_union(pathways)

print("\n=== POINT-TO-PATHWAY DISTANCES ===")
print("Distances are measured to the nearest mapped pathway.\n")

for props, point in sorted(points, key=lambda item: item[1].distance(network)):
    distance = point.distance(network)
    print(
        f"{props.get('id', 'NO_ID'):<30}"
        f"{distance:8.2f} m   "
        f"{props.get('category', 'unknown'):<12}"
        f"{props.get('name', 'Unnamed')}"
    )

print("\n=== DISTANCE CHECK ===")
print("0.00–0.05 m: effectively on the pathway")
print("0.05–0.50 m: very close; inspect placement")
print("0.50–2.00 m: likely needs survey review")
print("Over 2.00 m: do not automatically connect")
