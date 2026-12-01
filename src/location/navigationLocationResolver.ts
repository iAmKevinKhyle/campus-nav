import type { CurrentCoordinates } from './location';

export type NavigationLocationSource = 'simulator' | 'gps';

export type NavigationCoordinates = {
  coordinates: CurrentCoordinates;
  source: NavigationLocationSource;
};

export type CampusMapLocationState = {
  visible: true;
  currentPosition: CurrentCoordinates | null;
  locationSource: NavigationLocationSource | null;
};

export function resolveCampusMapLocation(
  isDevelopmentBuild: boolean,
  simulatorEnabled: boolean,
  gpsCoordinates: CurrentCoordinates | null,
  simulatedCoordinates: CurrentCoordinates | null
): CampusMapLocationState {
  if (isDevelopmentBuild && simulatorEnabled) {
    return {
      visible: true,
      currentPosition: simulatedCoordinates,
      locationSource: 'simulator',
    };
  }

  return {
    visible: true,
    currentPosition: gpsCoordinates,
    locationSource: gpsCoordinates ? 'gps' : null,
  };
}

export function createNavigationLocationProvider(
  isDevelopmentBuild: boolean,
  getRealCoordinates: () => Promise<CurrentCoordinates>
) {
  return async function getNavigationCoordinates(
    simulatorEnabled: boolean,
    simulatedCoordinates: CurrentCoordinates | null
  ): Promise<NavigationCoordinates> {
    // Simulated coordinates are never passed to navigation in production.
    if (isDevelopmentBuild && simulatorEnabled) {
      if (!simulatedCoordinates) {
        throw new Error('Select a simulated starting location first.');
      }

      return {
        coordinates: simulatedCoordinates,
        source: 'simulator',
      };
    }

    return {
      coordinates: await getRealCoordinates(),
      source: 'gps',
    };
  };
}
