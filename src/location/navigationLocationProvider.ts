import { getCurrentCoordinates } from './location';
import { DEVELOPMENT_SIMULATOR_AVAILABLE } from '../config/development';
import { createNavigationLocationProvider } from './navigationLocationResolver';
export type { NavigationLocationSource } from './navigationLocationResolver';

export const getNavigationCoordinates =
  createNavigationLocationProvider(
    DEVELOPMENT_SIMULATOR_AVAILABLE,
    getCurrentCoordinates
  );
