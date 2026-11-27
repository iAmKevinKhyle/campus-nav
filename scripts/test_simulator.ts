import { calculateOutdoorRoute } from '../src/navigation/outdoorRouting';
import {
  buildSimulationPath,
  coordinatesForStartLocation,
  listSimulatorStartLocations,
  moveAlongSimulationPath,
} from '../src/simulator/simulator';
import { createNavigationLocationProvider } from '../src/location/navigationLocationResolver';

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function runSimulatorTests() {
  const starts = listSimulatorStartLocations();
  const gate = starts.find(location => location.id === 'campus-gate');
  const buildingEntrance = starts.find(
    location => location.id === 'entrance-building-1-b'
  );

  assert(
    starts[0]?.id === 'campus-gate',
    'Campus Gate must be the initial simulator location.'
  );
  assert(gate !== undefined, 'Campus Gate must be available as a simulator start.');
  assert(
    buildingEntrance !== undefined,
    'A mapped building entrance must be selectable.'
  );
  assert(
    !starts.some(location => /guard house|backstage center|kubo 5/i.test(location.name)),
    'Forbidden or unmapped locations must not appear as simulator starts.'
  );

  const gatePosition = coordinatesForStartLocation(gate);
  const otherStartPosition = coordinatesForStartLocation(buildingEntrance);
  assert(
    calculateOutdoorRoute(otherStartPosition, 'cvsu-circle').distanceMeters > 0,
    'A second mapped start must be usable for outdoor navigation.'
  );
  assert(
    coordinatesForStartLocation(gate).latitude === gatePosition.latitude,
    'Resetting to the selected starting location must restore its coordinates.'
  );
  const route = calculateOutdoorRoute(gatePosition, 'entrance-building-1-b');
  assert(
    Number.isFinite(route.distanceMeters) && route.distanceMeters > 0,
    'Campus Gate to Building 1 must produce a valid route.'
  );

  const path = buildSimulationPath(gatePosition, route);
  assert(path.length > 1, 'A route must expose graph-node movement steps.');

  const next = moveAlongSimulationPath(path, 0, 1);
  assert(next !== null, 'The simulator must move forward to the next graph node.');
  assert(
    moveAlongSimulationPath(path, next.index, -1)?.index === 0,
    'The simulator must move backward to the previous route position.'
  );
  assert(
    calculateOutdoorRoute(next.coordinates, 'entrance-building-1-b')
      .distanceMeters < route.distanceMeters,
    'Moving along the route must reduce the remaining distance.'
  );

  const gpsPosition = {
    latitude: 14.2,
    longitude: 120.9,
    accuracy: 3,
  };
  let gpsReads = 0;
  const getGpsReadCount = () => gpsReads;
  const developmentProvider = createNavigationLocationProvider(
    true,
    async () => {
      gpsReads += 1;
      return gpsPosition;
    }
  );
  const simulatorResult = await developmentProvider(true, gatePosition);
  assert(
    simulatorResult.source === 'simulator'
      && simulatorResult.coordinates === gatePosition
      && getGpsReadCount() === 0,
    'Development simulator mode must use simulated coordinates only.'
  );

  const gpsResult = await developmentProvider(false, gatePosition);
  assert(
    gpsResult.source === 'gps'
      && gpsResult.coordinates === gpsPosition
      && getGpsReadCount() === 1,
    'Simulator mode off must use real GPS coordinates.'
  );

  const productionProvider = createNavigationLocationProvider(
    false,
    async () => gpsPosition
  );
  const productionResult = await productionProvider(true, gatePosition);
  assert(
    productionResult.source === 'gps'
      && productionResult.coordinates === gpsPosition,
    'Production must ignore simulator mode and always use real GPS.'
  );

  let missingStartRejected = false;
  try {
    await developmentProvider(true, null);
  } catch {
    missingStartRejected = true;
  }
  assert(missingStartRejected, 'Simulator mode must require a selected start.');

  console.log('PASS: simulator mode, graph starts, route movement, and GPS guard');
}

void runSimulatorTests();
