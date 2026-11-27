import {
  getOutdoorNodePosition,
  listMappedOutdoorDestinations,
  OutdoorRoute,
} from '../navigation/outdoorRouting';
import { CurrentCoordinates } from '../location/location';

export type SimulatorStartLocation = {
  id: string;
  name: string;
  category: string;
  nodeId: string;
  latitude: number;
  longitude: number;
};

export function listSimulatorStartLocations(): SimulatorStartLocation[] {
  return listMappedOutdoorDestinations()
    .filter(destination =>
      !/guard house/i.test(destination.name)
      && destination.featureId !== 'backstage'
      && !/backstage center/i.test(destination.name)
    )
    .flatMap(destination => {
      const position = getOutdoorNodePosition(destination.nodeId);

      if (!position) return [];

      return [{
        id: destination.featureId,
        name: destination.name,
        category: destination.category,
        nodeId: destination.nodeId,
        latitude: position.latitude,
        longitude: position.longitude,
      }];
    });
}

export function coordinatesForStartLocation(
  location: SimulatorStartLocation
): CurrentCoordinates {
  return {
    latitude: location.latitude,
    longitude: location.longitude,
    accuracy: 5,
  };
}

export function buildSimulationPath(
  start: CurrentCoordinates,
  route: OutdoorRoute
): CurrentCoordinates[] {
  const path = [start];

  for (const nodeId of route.nodeIds.slice(1)) {
    const position = getOutdoorNodePosition(nodeId);
    if (!position) continue;

    const previous = path[path.length - 1];
    if (
      previous.latitude === position.latitude
      && previous.longitude === position.longitude
    ) {
      continue;
    }

    path.push(position);
  }

  return path;
}

export function moveAlongSimulationPath(
  path: CurrentCoordinates[],
  currentIndex: number,
  direction: -1 | 1
): { coordinates: CurrentCoordinates; index: number } | null {
  const index = currentIndex + direction;

  if (index < 0 || index >= path.length) return null;

  return {
    coordinates: path[index],
    index,
  };
}

export function indexForRouteProgress(
  progress: number,
  pathLength: number
): number {
  if (pathLength <= 1 || !Number.isFinite(progress)) return 0;

  const clampedProgress = Math.max(0, Math.min(1, progress));
  return Math.round(clampedProgress * (pathLength - 1));
}
