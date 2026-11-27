import graphJson from '../../assets/maps/outdoor-graph.json';

export type OutdoorMapCoordinate = [number, number];

type XY = OutdoorMapCoordinate;

type GraphNode = {
  id: string;
  x: number;
  y: number;
  longitude: number;
  latitude: number;
};

type GraphEdge = {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  distanceMeters: number;
  coordinates: XY[];
  bidirectional: boolean;
};

type GraphDestination = {
  featureId: string;
  name: string;
  category: string;
  nodeId: string;
  snapDistanceMeters: number;
};

export type MappedOutdoorDestination = GraphDestination;

type CampusGraph = {
  metadata: {
    coordinateSystem: string;
    distanceUnit: string;
  };
  nodes: GraphNode[];
  edges: GraphEdge[];
  destinations: GraphDestination[];
};

const graph = graphJson as unknown as CampusGraph;

export type GPSPosition = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
};

export type OutdoorRoute = {
  destinationFeatureId: string;
  destinationName: string;
  distanceMeters: number;
  startSnapDistanceMeters: number;
  nodeIds: string[];
  edgeIds: string[];
  coordinates: XY[];
};

type Arc = {
  to: string;
  cost: number;
  edgeId: string;
  coordinates: XY[];
};

type PreviousStep = {
  from: string;
  arc: Arc;
};

const MAX_GPS_ACCURACY_METERS = 35;
const MAX_PATH_SNAP_DISTANCE_METERS = 25;

const nodesById = new Map(
  graph.nodes.map(node => [node.id, node])
);

const destinationsByFeatureId = new Map(
  graph.destinations.map(destination => [
    destination.featureId,
    destination,
  ])
);

/**
 * Convert WGS84 latitude/longitude to UTM Zone 51N.
 * Output coordinates are in meters (EPSG:32651).
 */
function toUTM51(latitude: number, longitude: number): XY {
  const a = 6378137;
  const eccentricitySquared = 0.00669438;
  const k0 = 0.9996;

  const lat = latitude * Math.PI / 180;
  const lon = longitude * Math.PI / 180;
  const centralMeridian = 123 * Math.PI / 180;

  const ePrimeSquared =
    eccentricitySquared / (1 - eccentricitySquared);

  const N =
    a / Math.sqrt(
      1 - eccentricitySquared * Math.sin(lat) ** 2
    );

  const T = Math.tan(lat) ** 2;
  const C = ePrimeSquared * Math.cos(lat) ** 2;
  const A = Math.cos(lat) * (lon - centralMeridian);

  const M =
    a *
    (
      (1
        - eccentricitySquared / 4
        - 3 * eccentricitySquared ** 2 / 64
        - 5 * eccentricitySquared ** 3 / 256) * lat
      -
      (3 * eccentricitySquared / 8
        + 3 * eccentricitySquared ** 2 / 32
        + 45 * eccentricitySquared ** 3 / 1024)
        * Math.sin(2 * lat)
      +
      (15 * eccentricitySquared ** 2 / 256
        + 45 * eccentricitySquared ** 3 / 1024)
        * Math.sin(4 * lat)
      -
      (35 * eccentricitySquared ** 3 / 3072)
        * Math.sin(6 * lat)
    );

  const x =
    k0 * N *
    (
      A
      + (1 - T + C) * A ** 3 / 6
      + (5 - 18 * T + T ** 2 + 72 * C
        - 58 * ePrimeSquared) * A ** 5 / 120
    ) + 500000;

  const y =
    k0 *
    (
      M + N * Math.tan(lat) *
      (
        A ** 2 / 2
        + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24
        + (61 - 58 * T + T ** 2 + 600 * C
          - 330 * ePrimeSquared) * A ** 6 / 720
      )
    );

  return [x, y];
}

function distance(a: XY, b: XY): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function interpolate(a: XY, b: XY, t: number): XY {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
}

type NearestPoint = {
  point: XY;
  distanceMeters: number;
  edge: GraphEdge;
  segmentIndex: number;
  segmentT: number;
};

/**
 * Find the closest point on any pathway segment.
 */
function findNearestPath(position: XY): NearestPoint | null {
  let best: NearestPoint | null = null;

  for (const edge of graph.edges) {
    for (let i = 0; i < edge.coordinates.length - 1; i++) {
      const a = edge.coordinates[i];
      const b = edge.coordinates[i + 1];

      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const lengthSquared = dx * dx + dy * dy;

      if (lengthSquared === 0) continue;

      const t = Math.max(
        0,
        Math.min(
          1,
          (
            (position[0] - a[0]) * dx
            + (position[1] - a[1]) * dy
          ) / lengthSquared
        )
      );

      const projected = interpolate(a, b, t);
      const separation = distance(position, projected);

      if (!best || separation < best.distanceMeters) {
        best = {
          point: projected,
          distanceMeters: separation,
          edge,
          segmentIndex: i,
          segmentT: t,
        };
      }
    }
  }

  return best;
}

/**
 * Split a polyline at a point on one of its segments.
 */
function splitPolyline(
  coordinates: XY[],
  segmentIndex: number,
  segmentT: number,
  point: XY
): { left: XY[]; right: XY[] } {
  const left = coordinates
    .slice(0, segmentIndex + 1)
    .map(c => [...c] as XY);

  left.push(point);

  const right: XY[] = [point];

  right.push(
    ...coordinates
      .slice(segmentIndex + 1)
      .map(c => [...c] as XY)
  );

  return { left, right };
}

function polylineLength(coordinates: XY[]): number {
  let total = 0;

  for (let i = 0; i < coordinates.length - 1; i++) {
    total += distance(coordinates[i], coordinates[i + 1]);
  }

  return total;
}

function reverseCoordinates(coordinates: XY[]): XY[] {
  return [...coordinates].reverse();
}

/**
 * Calculate an A* route from a GPS position to a graph destination.
 */
export function calculateOutdoorRoute(
  position: GPSPosition,
  destinationFeatureId: string
): OutdoorRoute {
  if (
    !Number.isFinite(position.latitude)
    || !Number.isFinite(position.longitude)
    || position.latitude < -90
    || position.latitude > 90
    || position.longitude < -180
    || position.longitude > 180
  ) {
    throw new Error('The GPS position is invalid.');
  }

  if (
    position.accuracy === null
    || !Number.isFinite(position.accuracy)
    || position.accuracy > MAX_GPS_ACCURACY_METERS
  ) {
    throw new Error(
      'GPS accuracy is too low. Move to a more open area and try again.'
    );
  }

  const destination =
    destinationsByFeatureId.get(destinationFeatureId);

  if (!destination) {
    throw new Error(
      `No mapped outdoor destination exists for "${destinationFeatureId}".`
    );
  }

  const goal = nodesById.get(destination.nodeId);

  if (!goal) {
    throw new Error('The destination node is missing from the graph.');
  }

  const userXY = toUTM51(
    position.latitude,
    position.longitude
  );

  const nearest = findNearestPath(userXY);

  if (!nearest) {
    throw new Error('No walkable pathways are available in the graph.');
  }

  if (
    nearest.distanceMeters > MAX_PATH_SNAP_DISTANCE_METERS
  ) {
    throw new Error(
      'You appear to be too far from a mapped campus pathway. Move closer to a walkway and try again.'
    );
  }

  const virtualStartId = '__gps_start__';

  const adjacency = new Map<string, Arc[]>();

  for (const node of graph.nodes) {
    adjacency.set(node.id, []);
  }

  adjacency.set(virtualStartId, []);

  function addArc(from: string, arc: Arc) {
    adjacency.get(from)?.push(arc);
  }

  // Add the existing graph edges.
  for (const edge of graph.edges) {
    addArc(edge.fromNodeId, {
      to: edge.toNodeId,
      cost: edge.distanceMeters,
      edgeId: edge.id,
      coordinates: edge.coordinates,
    });

    if (edge.bidirectional) {
      addArc(edge.toNodeId, {
        to: edge.fromNodeId,
        cost: edge.distanceMeters,
        edgeId: edge.id,
        coordinates: reverseCoordinates(edge.coordinates),
      });
    }
  }

  // Split the nearest edge at the user's projected position.
  const split = splitPolyline(
    nearest.edge.coordinates,
    nearest.segmentIndex,
    nearest.segmentT,
    nearest.point
  );

  const leftCoordinates = reverseCoordinates(split.left);
  const rightCoordinates = split.right;

  const fromNodeId = nearest.edge.fromNodeId;
  const toNodeId = nearest.edge.toNodeId;

  addArc(virtualStartId, {
    to: fromNodeId,
    cost: polylineLength(leftCoordinates),
    edgeId: `${nearest.edge.id}:gps-left`,
    coordinates: leftCoordinates,
  });

  addArc(virtualStartId, {
    to: toNodeId,
    cost: polylineLength(rightCoordinates),
    edgeId: `${nearest.edge.id}:gps-right`,
    coordinates: rightCoordinates,
  });

  // A* search.
  const open = new Set<string>([virtualStartId]);
  const cameFrom = new Map<string, PreviousStep>();
  const gScore = new Map<string, number>([
    [virtualStartId, 0],
  ]);

  const startHeuristic = distance(
    nearest.point,
    [goal.x, goal.y]
  );

  const fScore = new Map<string, number>([
    [virtualStartId, startHeuristic],
  ]);

  let reached = false;

  while (open.size > 0) {
    let currentId: string | null = null;
    let bestScore = Infinity;

    for (const id of open) {
      const score = fScore.get(id) ?? Infinity;

      if (score < bestScore) {
        bestScore = score;
        currentId = id;
      }
    }

    if (currentId === null) break;

    if (currentId === goal.id) {
      reached = true;
      break;
    }

    open.delete(currentId);

    for (const arc of adjacency.get(currentId) ?? []) {
      const tentative =
        (gScore.get(currentId) ?? Infinity) + arc.cost;

      if (tentative < (gScore.get(arc.to) ?? Infinity)) {
        cameFrom.set(arc.to, {
          from: currentId,
          arc,
        });

        gScore.set(arc.to, tentative);

        const nextNode = nodesById.get(arc.to);

        if (!nextNode) continue;

        const heuristic = distance(
          [nextNode.x, nextNode.y],
          [goal.x, goal.y]
        );

        fScore.set(arc.to, tentative + heuristic);
        open.add(arc.to);
      }
    }
  }

  if (!reached) {
    throw new Error('No route exists to this destination.');
  }

  // Reconstruct route.
  const steps: PreviousStep[] = [];
  let currentId = goal.id;

  while (currentId !== virtualStartId) {
    const step = cameFrom.get(currentId);

    if (!step) {
      throw new Error('Could not reconstruct the calculated route.');
    }

    steps.unshift(step);
    currentId = step.from;
  }

  const routeCoordinates: XY[] = [];
  const routeNodeIds = [virtualStartId];
  const routeEdgeIds: string[] = [];

  for (const step of steps) {
    const coords = step.arc.coordinates;

    if (routeCoordinates.length === 0) {
      routeCoordinates.push(...coords);
    } else {
      routeCoordinates.push(...coords.slice(1));
    }

    routeNodeIds.push(step.arc.to);
    routeEdgeIds.push(step.arc.edgeId);
  }

  return {
    destinationFeatureId: destination.featureId,
    destinationName: destination.name,
    distanceMeters: gScore.get(goal.id) ?? 0,
    startSnapDistanceMeters: nearest.distanceMeters,
    nodeIds: routeNodeIds,
    edgeIds: routeEdgeIds,
    coordinates: routeCoordinates,
  };
}

export function wgs84ToOutdoorMapCoordinate(
  coordinate: [number, number]
): OutdoorMapCoordinate {
  const [longitude, latitude] = coordinate;

  if (
    !Number.isFinite(latitude)
    || !Number.isFinite(longitude)
    || latitude < -90
    || latitude > 90
    || longitude < -180
    || longitude > 180
  ) {
    throw new Error('The WGS84 coordinate is invalid.');
  }

  return toUTM51(latitude, longitude);
}

/**
 * Available graph destinations, useful for validation and selection.
 */
export function listMappedOutdoorDestinations(): MappedOutdoorDestination[] {
  return graph.destinations;
}

export function getOutdoorNodePosition(
  nodeId: string
): GPSPosition | null {
  const node = nodesById.get(nodeId);

  if (!node) return null;

  return {
    latitude: node.latitude,
    longitude: node.longitude,
    accuracy: 5,
  };
}
