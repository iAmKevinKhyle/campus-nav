import heapq
import json
import math
import sys
from pathlib import Path

FILE = Path("assets/maps/outdoor-graph.json")

TEST_DESTINATIONS = {
    "Building 1 - Central Entrance": "entrance-building-1-b",
    "Building 2 - Central Entrance": "entrance-building-2-b",
    "Building 3 - Central Entrance": "entrance-building-3-b",
    "Gymnasium - Main Entrance": "entrance-gym-a",
    "CvSU Hostel - Main Entrance": "entrance-hostel",
    "Canteen - Open Entrance": "entrance-canteen-open",
    "CVSU Circle": "cvsu-circle",
}


def heuristic(a, b):
    return math.hypot(a["x"] - b["x"], a["y"] - b["y"])


def find_astar_path(nodes, adjacency, start_id, goal_id):
    start = nodes[start_id]
    goal = nodes[goal_id]

    open_heap = [
        (heuristic(start, goal), 0.0, start_id)
    ]

    came_from = {}
    g_score = {start_id: 0.0}

    while open_heap:
        _, current_cost, current_id = heapq.heappop(open_heap)

        if current_cost > g_score.get(current_id, math.inf):
            continue

        if current_id == goal_id:
            node_path = [goal_id]
            edge_path = []
            current = goal_id

            while current in came_from:
                previous, edge_id = came_from[current]
                node_path.append(previous)
                edge_path.append(edge_id)
                current = previous

            node_path.reverse()
            edge_path.reverse()

            return {
                "nodes": node_path,
                "edges": edge_path,
                "distance": g_score[goal_id],
            }

        for neighbor_id, edge in adjacency[current_id]:
            tentative = current_cost + edge["distanceMeters"]

            if tentative < g_score.get(neighbor_id, math.inf):
                g_score[neighbor_id] = tentative
                came_from[neighbor_id] = (
                    current_id,
                    edge["id"]
                )

                estimate = tentative + heuristic(
                    nodes[neighbor_id],
                    goal
                )

                heapq.heappush(
                    open_heap,
                    (estimate, tentative, neighbor_id)
                )

    return None


def main():
    with FILE.open("r", encoding="utf-8") as f:
        graph = json.load(f)

    nodes = {
        node["id"]: node
        for node in graph["nodes"]
    }

    destinations = {
        destination["featureId"]: destination
        for destination in graph["destinations"]
    }

    adjacency = {node_id: [] for node_id in nodes}

    for edge in graph["edges"]:
        a = edge["fromNodeId"]
        b = edge["toNodeId"]

        if a not in nodes or b not in nodes:
            print(f"ERROR: Invalid edge {edge['id']}")
            sys.exit(1)

        adjacency[a].append((b, edge))
        adjacency[b].append((a, edge))

    gate = destinations.get("campus-gate")

    if not gate:
        print("ERROR: Campus Gate destination not found.")
        sys.exit(1)

    start_id = gate["nodeId"]

    if start_id not in nodes:
        print("ERROR: Campus Gate node does not exist.")
        sys.exit(1)

    print("=== OUTDOOR A* ROUTE TEST ===")
    print(f"Starting point: Campus Gate ({start_id})")
    print(f"Destinations to test: {len(TEST_DESTINATIONS)}")

    passed = 0
    failed = 0

    for name, feature_id in TEST_DESTINATIONS.items():
        destination = destinations.get(feature_id)

        if not destination:
            print(f"\nFAIL: {name}")
            print(f"  Destination feature not found: {feature_id}")
            failed += 1
            continue

        goal_id = destination["nodeId"]

        if goal_id not in nodes:
            print(f"\nFAIL: {name}")
            print(f"  Destination node not found: {goal_id}")
            failed += 1
            continue

        route = find_astar_path(
            nodes,
            adjacency,
            start_id,
            goal_id
        )

        if not route:
            print(f"\nFAIL: No route to {name}")
            failed += 1
            continue

        # Independently verify the returned edge sequence.
        verified_distance = 0.0

        for edge_id in route["edges"]:
            edge = next(
                (e for e in graph["edges"] if e["id"] == edge_id),
                None
            )

            if edge is None:
                print(f"\nFAIL: Missing edge {edge_id}")
                failed += 1
                break

            verified_distance += edge["distanceMeters"]
        else:
            if not math.isclose(
                verified_distance,
                route["distance"],
                rel_tol=1e-9,
                abs_tol=0.001
            ):
                print(f"\nFAIL: Distance mismatch for {name}")
                failed += 1
                continue

            print(f"\nPASS: {name}")
            print(f"  Destination node: {goal_id}")
            print(f"  Route distance: {route['distance']:.2f} m")
            print(f"  Graph edges used: {len(route['edges'])}")
            print(f"  Node sequence: {' -> '.join(route['nodes'])}")
            passed += 1

    print("\n=== TEST SUMMARY ===")
    print(f"Passed: {passed}")
    print(f"Failed: {failed}")

    if failed == 0:
        print("PASS: All selected destinations have valid A* routes.")
    else:
        print("REVIEW REQUIRED: Some routes failed.")
        sys.exit(1)


if __name__ == "__main__":
    main()
