
import * as Location from 'expo-location';

export type CurrentCoordinates = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
};

export async function getCurrentCoordinates(): Promise<CurrentCoordinates> {
  // Request permission to access the phone's location.
  const permission = await Location.requestForegroundPermissionsAsync();

  if (permission.status !== 'granted') {
    throw new Error('Location permission was not granted.');
  }

  // Check whether the phone's location services are enabled.
  const servicesEnabled = await Location.hasServicesEnabledAsync();

  if (!servicesEnabled) {
    throw new Error('Please enable Location Services on your phone.');
  }

  // Get the current position.
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });

  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
  };
}
