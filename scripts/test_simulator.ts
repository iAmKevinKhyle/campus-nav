import { readFileSync } from 'node:fs';
import {
  calculateOutdoorRoute,
  getOutdoorNodePosition,
  wgs84ToOutdoorMapCoordinate,
} from '../src/navigation/outdoorRouting';
import {
  buildSimulationPath,
  coordinatesForStartLocation,
  indexForRouteProgress,
  listSimulatorStartLocations,
  moveAlongSimulationPath,
} from '../src/simulator/simulator';
import {
  createNavigationLocationProvider,
  resolveCampusMapLocation,
} from '../src/location/navigationLocationResolver';
import {
  projectCampusMapFeatureCollection,
  toCampusMapViewportPoint,
} from '../src/maps/campusMapProjection';
import type { GeoJsonFeatureCollection } from '../src/maps/campusMapProjection';

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function runSimulatorTests() {
  const geoJson = JSON.parse(
    readFileSync('assets/maps/campus-map.geojson', 'utf8')
  ) as GeoJsonFeatureCollection;
  const { features: campusMapFeatures, bounds: campusMapBounds } =
    projectCampusMapFeatureCollection(geoJson);
  const starts = listSimulatorStartLocations();
  const mappedPathways = campusMapFeatures.filter(
    feature => feature.category === 'pathway'
  );
  const mappedBuildings = campusMapFeatures.filter(
    feature => feature.category === 'building'
  );
  assert(mappedPathways.length === 28, 'All 28 GeoJSON pathways must render.');
  assert(mappedBuildings.length === 6, 'All GeoJSON building polygons must render.');
  assert(
    !campusMapFeatures.some(feature =>
      feature.id === 'guard-house'
      || feature.id === 'back-stage'
      || feature.id === 'kubo-5'
    ),
    'Guard House, Backstage center, and non-existent Kubo 5 must be excluded.'
  );

  const geoJsonGate = campusMapFeatures.find(
    feature => feature.id === 'campus-gate'
  );
  const graphGate = getOutdoorNodePosition('out-0002');
  assert(
    geoJsonGate?.geometry.type === 'Point' && graphGate !== null,
    'Campus Gate must exist in the GeoJSON and graph.'
  );
  const geoJsonGateUtm = geoJsonGate.geometry.coordinates;
  const graphGateUtm = wgs84ToOutdoorMapCoordinate([
    graphGate.longitude,
    graphGate.latitude,
  ]);
  assert(
    Math.hypot(
      geoJsonGateUtm[0] - graphGateUtm[0],
      geoJsonGateUtm[1] - graphGateUtm[1]
    ) < 0.1,
    'GeoJSON and graph coordinates must project to the same UTM space.'
  );
  const northWest = toCampusMapViewportPoint([
    campusMapBounds.minX,
    campusMapBounds.maxY,
  ], campusMapBounds);
  const southEast = toCampusMapViewportPoint([
    campusMapBounds.maxX,
    campusMapBounds.minY,
  ], campusMapBounds);
  assert(
    northWest[0] < southEast[0] && northWest[1] < southEast[1],
    'Map viewport coordinates must flip northing into screen-down Y.'
  );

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
    route.destinationFeatureId === 'entrance-building-1-b',
    'The route must retain its mapped GeoJSON destination feature.'
  );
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
    indexForRouteProgress(0, path.length) === 0
      && indexForRouteProgress(1, path.length) === path.length - 1,
    'Route progress must map its endpoints to real graph positions.'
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
  const developmentGpsMap = resolveCampusMapLocation(
    true,
    false,
    gpsPosition,
    gatePosition
  );
  const developmentSimulatorMap = resolveCampusMapLocation(
    true,
    true,
    gpsPosition,
    gatePosition
  );
  const previewMap = resolveCampusMapLocation(
    false,
    false,
    gpsPosition,
    gatePosition
  );
  const updatedGpsPosition = {
    ...gpsPosition,
    longitude: gpsPosition.longitude + 0.00001,
  };
  const updatedPreviewMap = resolveCampusMapLocation(
    false,
    false,
    updatedGpsPosition,
    gatePosition
  );
  const productionMap = resolveCampusMapLocation(
    false,
    true,
    gpsPosition,
    gatePosition
  );
  const waitingForGpsMap = resolveCampusMapLocation(
    false,
    false,
    null,
    gatePosition
  );
  assert(
    developmentGpsMap.visible
      && developmentGpsMap.currentPosition === gpsPosition
      && developmentGpsMap.locationSource === 'gps',
    'Development map must display real GPS when the simulator is off.'
  );
  assert(
    developmentSimulatorMap.visible
      && developmentSimulatorMap.currentPosition === gatePosition
      && developmentSimulatorMap.locationSource === 'simulator',
    'Development map must display simulated position when enabled.'
  );
  assert(
    previewMap.visible
      && previewMap.currentPosition === gpsPosition
      && previewMap.locationSource === 'gps',
    'Preview map must remain visible and use real GPS.'
  );
  assert(
    updatedPreviewMap.currentPosition === updatedGpsPosition,
    'Preview map location state must follow subsequent real GPS updates.'
  );
  assert(
    productionMap.visible
      && productionMap.currentPosition === gpsPosition
      && productionMap.locationSource === 'gps',
    'Production must ignore simulator state and display real GPS.'
  );
  assert(
    waitingForGpsMap.visible
      && waitingForGpsMap.currentPosition === null
      && waitingForGpsMap.locationSource === null,
    'The campus map must remain visible before GPS has a location fix.'
  );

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
