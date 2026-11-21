export type GraphNode = { id: string; x: number; y: number };
export type GraphEdge = { from: string; to: string; cost: number };

function heuristic(a: GraphNode, b: GraphNode): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * A* over an undirected weighted graph.
 * Coordinates should use one consistent floor-plan coordinate system.
 * Cross-floor edges (stairs/elevators) should be explicitly modeled.
 */
export function findAStarPath(
  nodes: GraphNode[],
  edges: GraphEdge[],
  startId: string,
  goalId: string
): string[] {
  const byId = new Map(nodes.map(n => [n.id, n]));
  const start = byId.get(startId);
  const goal = byId.get(goalId);
  if (!start || !goal) return [];

  const adjacency = new Map<string, Array<{ id: string; cost: number }>>();
  for (const node of nodes) adjacency.set(node.id, []);
  for (const edge of edges) {
    adjacency.get(edge.from)?.push({ id: edge.to, cost: edge.cost });
    adjacency.get(edge.to)?.push({ id: edge.from, cost: edge.cost });
  }

  const open = new Set<string>([startId]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[startId, 0]]);
  const fScore = new Map<string, number>([[startId, heuristic(start, goal)]]);

  while (open.size > 0) {
    let currentId: string | undefined;
    let best = Number.POSITIVE_INFINITY;
    for (const id of open) {
      const score = fScore.get(id) ?? Number.POSITIVE_INFINITY;
      if (score < best) { best = score; currentId = id; }
    }
    if (!currentId) break;
    if (currentId === goalId) {
      const path = [currentId];
      while (cameFrom.has(currentId)) {
        currentId = cameFrom.get(currentId)!;
        path.unshift(currentId);
      }
      return path;
    }

    open.delete(currentId);
    for (const neighbor of adjacency.get(currentId) ?? []) {
      const tentative = (gScore.get(currentId) ?? Number.POSITIVE_INFINITY) + neighbor.cost;
      if (tentative < (gScore.get(neighbor.id) ?? Number.POSITIVE_INFINITY)) {
        cameFrom.set(neighbor.id, currentId);
        gScore.set(neighbor.id, tentative);
        const n = byId.get(neighbor.id)!;
        fScore.set(neighbor.id, tentative + heuristic(n, goal));
        open.add(neighbor.id);
      }
    }
  }
  return [];
}
