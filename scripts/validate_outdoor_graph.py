import json
from collections import defaultdict, deque
from pathlib import Path

from shapely.geometry import LineString

FILE = Path("assets/maps/outdoor-graph.json")

# Geometries closer than this are considered potential duplicates.
GEOMETRY_TOLERANCE_METERS = 0.03

with FILE.open("r", encoding="utf-8") as f:
    graph = json.load(f)

nodes = {node["id"]: node for node in graph["nodes"]}
edges = graph["edges"]
destinations = graph["destinations"]

adjacency = defaultdict(list)
edge_groups = defaultdict(list)
invalid_edges = []
duplicate_edges = []
parallel_groups = []

# Validate edges and build graph adjacency.
for edge in edges:
    a = edge["fromNodeId"]
    b = edge["toNodeId"]
    distance = edge["distanceMeters"]

    if a not in nodes or b not in nodes:
        invalid_edges.append(edge["id"])
        continue

    if distance <= 0 or a == b:
        invalid_edges.append(edge["id"])
        continue

    try:
        geometry = LineString(edge["coordinates"])
    except (KeyError, TypeError, ValueError):
        invalid_edges.append(edge["id"])
        continue

    if geometry.is_empty or not geometry.is_valid or geometry.length <= 0:
        invalid_edges.append(edge["id"])
        continue

    pair = tuple(sorted((a, b)))
    edge_groups[pair].append((edge, geometry))

    adjacency[a].append(b)
    adjacency[b].append(a)

# Compare geometry only among edges connecting the same node pair.
for pair, group in edge_groups.items():
    if len(group) < 2:
        continue

    duplicates_in_group = set()

    for i in range(len(group)):
        edge_a, geometry_a = group[i]

        for j in range(i + 1, len(group)):
            edge_b, geometry_b = group[j]

            hausdorff = geometry_a.hausdorff_distance(geometry_b)

            if hausdorff <= GEOMETRY_TOLERANCE_METERS:
                duplicates_in_group.add(edge_b["id"])

    if duplicates_in_group:
        duplicate_edges.extend(sorted(duplicates_in_group))
    else:
        parallel_groups.append({
            "nodes": pair,
            "edgeIds": [item[0]["id"] for item in group],
        })

# Find connected components.
unvisited = set(nodes)
components = []

while unvisited:
    start = next(iter(unvisited))
    queue = deque([start])
    visited = {start}
    unvisited.remove(start)

    while queue:
        current = queue.popleft()

        for neighbor in adjacency[current]:
            if neighbor in unvisited:
                unvisited.remove(neighbor)
                visited.add(neighbor)
                queue.append(neighbor)

    components.append(visited)

# Locate Campus Gate.
gate = next(
    (d for d in destinations if d["featureId"] == "campus-gate"),
    None
)

reachable = set()

if gate and gate["nodeId"] in nodes:
    queue = deque([gate["nodeId"]])
    reachable = {gate["nodeId"]}

    while queue:
        current = queue.popleft()

        for neighbor in adjacency[current]:
            if neighbor not in reachable:
                reachable.add(neighbor)
                queue.append(neighbor)

unreachable_destinations = [
    d for d in destinations
    if not gate or d["nodeId"] not in reachable
]

isolated_nodes = [
    node_id for node_id in nodes
    if not adjacency[node_id]
]

print("=== OUTDOOR GRAPH VALIDATION ===")
print(f"Nodes: {len(nodes)}")
print(f"Edges: {len(edges)}")
print(f"Destinations: {len(destinations)}")
print(f"Connected components: {len(components)}")
print(f"Isolated nodes: {len(isolated_nodes)}")
print(f"Duplicate geometry edges: {len(duplicate_edges)}")
print(f"Parallel edge groups: {len(parallel_groups)}")
print(f"Invalid edges: {len(invalid_edges)}")

if gate and gate["nodeId"] in nodes:
    print(f"\nCampus Gate node: {gate['nodeId']}")
    print(f"Nodes reachable from Gate: {len(reachable)} / {len(nodes)}")
    print(
        "Destinations reachable from Gate: "
        f"{len(destinations) - len(unreachable_destinations)} "
        f"/ {len(destinations)}"
    )
else:
    print("\nERROR: Campus Gate destination or node not found.")

if parallel_groups:
    print("\n=== PARALLEL EDGE GROUPS ===")
    for group in parallel_groups:
        print(
            f'{group["nodes"]}: '
            f'{", ".join(group["edgeIds"])}'
        )

if duplicate_edges:
    print("\n=== POTENTIAL DUPLICATE GEOMETRY ===")
    print(", ".join(duplicate_edges))

if invalid_edges:
    print("\n=== INVALID EDGES ===")
    print(", ".join(invalid_edges))

if len(components) > 1:
    print("\n=== DISCONNECTED COMPONENTS ===")
    for index, component in enumerate(components, start=1):
        print(f"Component {index}: {len(component)} nodes")

if isolated_nodes:
    print("\n=== ISOLATED NODES ===")
    for node_id in isolated_nodes:
        print(node_id)

if unreachable_destinations:
    print("\n=== UNREACHABLE DESTINATIONS ===")
    for destination in unreachable_destinations:
        print(
            f'{destination["featureId"]} '
            f'({destination["name"]}) -> {destination["nodeId"]}'
        )

passed = (
    len(components) == 1
    and not isolated_nodes
    and not duplicate_edges
    and not invalid_edges
    and not unreachable_destinations
)

if passed:
    print("\nPASS: Graph topology and destination connectivity checks passed.")
    if parallel_groups:
        print("NOTE: Parallel edges are retained; physical routes still need survey verification.")
else:
    print("\nREVIEW REQUIRED: Graph validation found issues.")
