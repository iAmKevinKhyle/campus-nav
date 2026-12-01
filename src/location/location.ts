
import * as Location from 'expo-location';

export type CurrentCoordinates = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
};

async function ensureForegroundLocationAccess(): Promise<void> {
  const permission = await Location.requestForegroundPermissionsAsync();

  if (permission.status !== 'granted') {
    throw new Error(
      permission.canAskAgain
        ? 'Location permission is needed to show your position on the campus map.'
        : 'Location permission is blocked. Enable it for CampusNav in Android Settings.'
    );
  }

  const servicesEnabled = await Location.hasServicesEnabledAsync();

  if (!servicesEnabled) {
    throw new Error('Please enable Location Services on your phone.');
  }
}

function toCurrentCoordinates(position: Location.LocationObject): CurrentCoordinates {
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
  };
}

export async function getCurrentCoordinates(): Promise<CurrentCoordinates> {
  await ensureForegroundLocationAccess();

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });

  return toCurrentCoordinates(position);
}

export async function watchCurrentCoordinates(
  onLocation: (coordinates: CurrentCoordinates) => void
): Promise<{ remove: () => void }> {
  await ensureForegroundLocationAccess();

  return Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 3000,
      distanceInterval: 3,
    },
    position => onLocation(toCurrentCoordinates(position))
  );
}
