
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';

import {
  initializeDatabase,
  listBuildingFloors,
  listFacilities,
  listCampusPlaces,
} from './src/db/database';

import type {
  BuildingFloor,
  Facility,
  CampusPlace,
} from './src/types/campus';
import { getCurrentCoordinates } from './src/location/location';
import type { CurrentCoordinates } from './src/location/location';
import { getNavigationCoordinates } from './src/location/navigationLocationProvider';
import type { NavigationLocationSource } from './src/location/navigationLocationResolver';
import {
  calculateOutdoorRoute,
  listMappedOutdoorDestinations,
} from './src/navigation/outdoorRouting';
import type { OutdoorRoute } from './src/navigation/outdoorRouting';
import { DEVELOPMENT_SIMULATOR_AVAILABLE } from './src/config/development';
import {
  buildSimulationPath,
  coordinatesForStartLocation,
  listSimulatorStartLocations,
  indexForRouteProgress,
  moveAlongSimulationPath,
} from './src/simulator/simulator';
import type { SimulatorStartLocation } from './src/simulator/simulator';
import CampusMapView from './src/components/CampusMapView';
import RouteProgressSlider from './src/components/RouteProgressSlider';

type Destination =
  | { type: 'indoor'; data: Facility }
  | { type: 'outdoor'; data: CampusPlace };

type Screen =
  | 'home'
  | 'details'
  | 'outdoor'
  | 'floor'
  | 'indoor'
  | 'arrived';

const COLORS = {
  navy: '#14213D',
  blue: '#2563EB',
  pale: '#EFF6FF',
  bg: '#F5F7FB',
  text: '#172033',
  muted: '#64748B',
  border: '#E2E8F0',
  green: '#15803D',
};

const SIMULATOR_START_LOCATIONS = DEVELOPMENT_SIMULATOR_AVAILABLE
  ? listSimulatorStartLocations()
  : [];
const DEFAULT_SIMULATOR_START = SIMULATOR_START_LOCATIONS[0] ?? null;
const MAPPED_DESTINATION_IDS = new Set(
  listMappedOutdoorDestinations().map(destination => destination.featureId)
);

const OUTDOOR_CANDIDATES: Record<string, string[]> = {
  'campus-gate': ['campus-gate'],
  'cvsu-silang-circle': ['cvsu-circle'],
  'building-1': [
    'entrance-building-1-a',
    'entrance-building-1-b',
    'entrance-building-1-c',
  ],
  'building-2': [
    'entrance-building-2-a',
    'entrance-building-2-b',
    'entrance-building-2-c',
  ],
  'building-3': [
    'entrance-building-3-a',
    'entrance-building-3-b',
    'entrance-building-3-c',
  ],
  canteen: ['entrance-canteen-open'],
  hostel: ['entrance-hostel'],
  gymnasium: [
    'entrance-gym-a',
    'entrance-gym-b',
    'entrance-gym-c',
  ],
  stage: ['stage'],
  backstage: [
    'entrance-backstage-a',
    'entrance-backstage-b',
  ],
  'kubo-1': ['kubo-1'],
  'kubo-2': ['kubo-2'],
  'kubo-3': ['kubo-3'],
  'kubo-4': ['kubo-4'],
};

const BUILDING_CANDIDATES: Record<string, string[]> = {
  'building-1': OUTDOOR_CANDIDATES['building-1'],
  'building-2': OUTDOOR_CANDIDATES['building-2'],
  'building-3': OUTDOOR_CANDIDATES['building-3'],
  hostel: OUTDOOR_CANDIDATES.hostel,
  gymnasium: OUTDOOR_CANDIDATES.gymnasium,
};

function calculateBestOutdoorRoute(
  location: CurrentCoordinates,
  destination: Destination
): OutdoorRoute {
  const candidateIds = (
    destination.type === 'indoor'
      ? BUILDING_CANDIDATES[destination.data.buildingId]
      : OUTDOOR_CANDIDATES[destination.data.id]
  )?.filter(id => MAPPED_DESTINATION_IDS.has(id));

  if (!candidateIds?.length) {
    throw new Error(
      'This destination does not have a verified outdoor route yet.'
    );
  }

  const routes: OutdoorRoute[] = [];
  let lastRouteError: Error | null = null;

  for (const id of candidateIds) {
    try {
      routes.push(calculateOutdoorRoute(location, id));
    } catch (error) {
      lastRouteError = error instanceof Error
        ? error
        : new Error('Unable to calculate this route.');
    }
  }

  if (routes.length === 0) {
    throw new Error(
      lastRouteError?.message ?? 'No valid route exists to this destination.'
    );
  }

  routes.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return routes[0];
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const [ready, setReady] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [campusPlaces, setCampusPlaces] = useState<CampusPlace[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Destination | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [gpsLocation, setGpsLocation] = useState<CurrentCoordinates | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [outdoorRoute, setOutdoorRoute] = useState<OutdoorRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [simulatorEnabled, setSimulatorEnabled] = useState(false);
  const [selectedSimulatorStart, setSelectedSimulatorStart] =
    useState<SimulatorStartLocation | null>(DEFAULT_SIMULATOR_START);
  const [simulatedPosition, setSimulatedPosition] =
    useState<CurrentCoordinates | null>(
      DEFAULT_SIMULATOR_START
        ? coordinatesForStartLocation(DEFAULT_SIMULATOR_START)
        : null
    );
  const [routeLocationSource, setRouteLocationSource] =
    useState<NavigationLocationSource | null>(null);
  const [simulationPath, setSimulationPath] =
    useState<CurrentCoordinates[]>([]);
  const [simulationPathIndex, setSimulationPathIndex] = useState(0);
  const [availableFloors, setAvailableFloors] = useState<BuildingFloor[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<BuildingFloor | null>(null);
  const [floorLoading, setFloorLoading] = useState(false);
  const [floorError, setFloorError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        await initializeDatabase();

        const facilityData = await listFacilities();
        const campusData = await listCampusPlaces();

        setFacilities(facilityData);
        setCampusPlaces(campusData);
      } catch (error) {
        console.warn('Database initialization failed:', error);
      } finally {
        setReady(true);
      }
    }

    loadData();
  }, []);

  const floorBuildingId = selected?.type === 'indoor'
    ? selected.data.buildingId
    : null;
  const destinationFloorNumber = selected?.type === 'indoor'
    ? selected.data.floorNumber
    : null;

  useEffect(() => {
    if (screen !== 'floor' || !floorBuildingId) return;

    let cancelled = false;

    listBuildingFloors(floorBuildingId)
      .then(floors => {
        if (cancelled) return;

        setAvailableFloors(floors);
        setSelectedFloor(
          floors.find(floor => floor.floorNumber === destinationFloorNumber)
          ?? floors[0]
          ?? null
        );
      })
      .catch(error => {
        if (cancelled) return;
        setFloorError(
          error instanceof Error
            ? error.message
            : 'Unable to load the building floors.'
        );
      })
      .finally(() => {
        if (!cancelled) setFloorLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [screen, floorBuildingId, destinationFloorNumber]);

  const destinations = useMemo<Destination[]>(() => {
    const indoor: Destination[] = facilities.map(data => ({
      type: 'indoor',
      data,
    }));

    const outdoor: Destination[] = campusPlaces.map(data => ({
      type: 'outdoor',
      data,
    }));

    return [...indoor, ...outdoor];
  }, [facilities, campusPlaces]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) return destinations;

    return destinations.filter(item => {
      if (item.type === 'indoor') {
        const f = item.data;

        return (
          `${f.name} ${f.category} ${f.buildingName} ${f.floorLabel} ${f.roomLabel}`
            .toLowerCase()
            .includes(q)
        );
      }

      const p = item.data;

      return (
        `${p.name} ${p.category} ${p.description ?? ''}`
          .toLowerCase()
          .includes(q)
      );
    });
  }, [destinations, query]);

  const testGPS = async () => {
    try {
      setGpsLoading(true);
      setGpsError(null);
      setGpsLocation(null);

      const location = await getCurrentCoordinates();

      setGpsLocation(location);
    } catch (error) {
      setGpsError(
        error instanceof Error
          ? error.message
          : 'Unable to retrieve your location.'
      );
    } finally {
      setGpsLoading(false);
    }
  };

  const selectDestination = (item: Destination) => {
    setSelected(item);
    setOutdoorRoute(null);
    setRouteError(null);
    setRouteLocationSource(null);
    setSimulationPath([]);
    setSimulationPathIndex(0);
    setScreen('details');
  };

  const clearCalculatedRoute = () => {
    setOutdoorRoute(null);
    setRouteLocationSource(null);
    setSimulationPath([]);
    setSimulationPathIndex(0);
    setRouteError(null);
  };

  const changeSimulatorMode = (enabled: boolean) => {
    if (!DEVELOPMENT_SIMULATOR_AVAILABLE) return;

    setSimulatorEnabled(enabled);
    clearCalculatedRoute();

    if (screen !== 'home' && screen !== 'details') {
      setScreen(selected ? 'details' : 'home');
    }
  };

  const selectSimulatorStart = (location: SimulatorStartLocation) => {
    setSelectedSimulatorStart(location);
    setSimulatedPosition(coordinatesForStartLocation(location));
    clearCalculatedRoute();

    if (screen !== 'home' && screen !== 'details') {
      setScreen(selected ? 'details' : 'home');
    }
  };

  const resetSimulatorPosition = () => {
    if (!selectedSimulatorStart) return;

    setSimulatedPosition(
      coordinatesForStartLocation(selectedSimulatorStart)
    );
    clearCalculatedRoute();

    if (screen !== 'home' && screen !== 'details') {
      setScreen(selected ? 'details' : 'home');
    }
  };

  const startNavigation = async () => {
    if (!selected) return;

    setRouteLoading(true);
    setRouteError(null);
    setOutdoorRoute(null);
    setSimulationPath([]);
    setSimulationPathIndex(0);

    try {
      const { coordinates, source } = await getNavigationCoordinates(
        simulatorEnabled,
        simulatedPosition
      );
      if (source === 'gps') setGpsLocation(coordinates);

      const route = calculateBestOutdoorRoute(coordinates, selected);
      setOutdoorRoute(route);
      setRouteLocationSource(source);
      if (source === 'simulator') {
        setSimulationPath(buildSimulationPath(coordinates, route));
        setSimulationPathIndex(0);
      }
      setScreen('outdoor');
    } catch (error) {
      setRouteLocationSource(null);
      setRouteError(
        error instanceof Error
          ? error.message
          : 'Unable to calculate the outdoor route.'
      );
    } finally {
      setRouteLoading(false);
    }
  };

  const moveSimulatorToIndex = useCallback(async (index: number) => {
    if (
      !simulatorEnabled
      || !selected
      || simulationPath.length === 0
      || index < 0
      || index >= simulationPath.length
    ) {
      return;
    }

    const nextPosition = simulationPath[index];

    setSimulatedPosition(nextPosition);
    setSimulationPathIndex(index);
    setRouteLoading(true);
    setRouteError(null);

    try {
      setOutdoorRoute(
        calculateBestOutdoorRoute(nextPosition, selected)
      );
    } catch (error) {
      setOutdoorRoute(null);
      setRouteError(
        error instanceof Error
          ? error.message
          : 'Unable to update the remaining outdoor route.'
      );
    } finally {
      setRouteLoading(false);
    }
  }, [simulatorEnabled, selected, simulationPath]);

  const moveSimulator = (direction: -1 | 1) => {
    const next = moveAlongSimulationPath(
      simulationPath,
      simulationPathIndex,
      direction
    );
    if (next) void moveSimulatorToIndex(next.index);
  };

  const previewSimulatorProgress = useCallback((progress: number) => {
    if (!simulatorEnabled || simulationPath.length === 0) return;

    const index = indexForRouteProgress(progress, simulationPath.length);
    setSimulatedPosition(simulationPath[index]);
    setSimulationPathIndex(index);
  }, [simulatorEnabled, simulationPath]);

  const commitSimulatorProgress = useCallback((progress: number) => {
    const index = indexForRouteProgress(progress, simulationPath.length);
    void moveSimulatorToIndex(index);
  }, [moveSimulatorToIndex, simulationPath.length]);

  const destinationName = () => {
    if (!selected) return '';

    return selected.data.name;
  };

  const goBack = () => {
    if (screen === 'details') {
      setScreen('home');
    } else if (screen === 'outdoor') {
      setScreen('details');
    } else if (screen === 'floor') {
      setScreen('outdoor');
    } else if (screen === 'indoor') {
      setFloorLoading(true);
      setFloorError(null);
      setScreen('floor');
    } else {
      setScreen('home');
    }
  };

  const openFloorSelection = () => {
    setAvailableFloors([]);
    setSelectedFloor(null);
    setFloorLoading(true);
    setFloorError(null);
    setScreen('floor');
  };

  if (!ready) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.muted}>
          Preparing offline campus data…
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />

      {screen === 'home' && (
        <>
          <View style={styles.homeTop}>
            <Text style={styles.brand}>
              CampusNav <Text style={{ color: COLORS.blue }}>AR</Text>
            </Text>
            <Text style={styles.subtitle}>
              Offline campus navigation
            </Text>
          </View>

          <View style={{ marginVertical: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 8 }}>
              GPS Location Test
            </Text>

            <Button
              label={gpsLoading ? 'Getting Location...' : 'Test My GPS'}
              onPress={testGPS}
              disabled={gpsLoading}
            />

            {gpsLocation && (
              <View style={{ marginTop: 12 }}>
                <Text>Latitude: {gpsLocation.latitude}</Text>
                <Text>Longitude: {gpsLocation.longitude}</Text>
                <Text>
                  Accuracy: {gpsLocation.accuracy !== null
                    ? `${gpsLocation.accuracy.toFixed(1)} meters`
                    : 'Unavailable'}
                </Text>
              </View>
            )}

            {gpsError && (
              <Text style={{ color: 'red', marginTop: 12 }}>
                {gpsError}
              </Text>
            )}
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            {DEVELOPMENT_SIMULATOR_AVAILABLE && (
              <View style={styles.devCard}>
                <Text style={styles.mapTitle}>Development Tools</Text>

                <View style={styles.simulatorToggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.resultName}>
                      Development Simulator Mode
                    </Text>
                    <Text
                      style={[
                        styles.simulatorStatus,
                        simulatorEnabled
                          ? styles.simulatorOn
                          : styles.simulatorOff,
                      ]}
                    >
                      {simulatorEnabled ? 'SIMULATOR ON' : 'REAL GPS MODE'}
                    </Text>
                  </View>
                  <Switch
                    accessibilityLabel="Development Simulator Mode"
                    value={simulatorEnabled}
                    onValueChange={changeSimulatorMode}
                  />
                </View>

                {simulatorEnabled && (
                  <>
                    <Text style={styles.simulatorWarning}>
                      Development only: navigation uses simulated coordinates,
                      not device GPS.
                    </Text>

                    <Text style={styles.infoLabel}>
                      Select a mapped starting location
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.simulatorChoices}
                    >
                      {SIMULATOR_START_LOCATIONS.map(location => (
                        <TouchableOpacity
                          key={location.id}
                          onPress={() => selectSimulatorStart(location)}
                          style={[
                            styles.simulatorChoice,
                            selectedSimulatorStart?.id === location.id
                              && styles.simulatorChoiceSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.simulatorChoiceText,
                              selectedSimulatorStart?.id === location.id
                                && styles.simulatorChoiceTextSelected,
                            ]}
                          >
                            {location.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>

                    {selectedSimulatorStart && simulatedPosition && (
                      <View style={styles.simulatorPosition}>
                        <Info
                          label="Selected starting location"
                          value={selectedSimulatorStart.name}
                        />
                        <Info
                          label="Simulated latitude"
                          value={simulatedPosition.latitude.toFixed(7)}
                        />
                        <Info
                          label="Simulated longitude"
                          value={simulatedPosition.longitude.toFixed(7)}
                        />
                        <Info
                          label="Simulated accuracy"
                          value={`${simulatedPosition.accuracy?.toFixed(1) ?? '5.0'} meters`}
                        />
                      </View>
                    )}

                    <CampusMapView
                      route={null}
                      currentPosition={simulatedPosition}
                      destinationName={undefined}
                      locationSource="simulator"
                    />

                    <Button
                      label="Reset simulated position"
                      onPress={resetSimulatorPosition}
                      secondary
                      disabled={!selectedSimulatorStart}
                    />
                    <Button
                      label="Return to real GPS mode"
                      onPress={() => changeSimulatorMode(false)}
                      secondary
                    />
                  </>
                )}
              </View>
            )}

            <View style={styles.mapCard}>
              <Text style={styles.mapTitle}>
                CvSU Silang Campus
              </Text>
              <Text style={styles.mapHint}>
                Campus map preview · survey data
              </Text>

              <View style={styles.mapCanvas}>
                <View style={[styles.road, { top: '48%' }]} />
                <View
                  style={[
                    styles.road,
                    {
                      left: '48%',
                      width: 10,
                      height: '100%',
                    },
                  ]}
                />

                <View
                  style={[
                    styles.building,
                    { top: '12%', left: '9%' },
                  ]}
                >
                  <Text style={styles.buildingText}>Gate</Text>
                </View>

                <View
                  style={[
                    styles.building,
                    { top: '14%', right: '10%' },
                  ]}
                >
                  <Text style={styles.buildingText}>Bldg. 3</Text>
                </View>

                <View
                  style={[
                    styles.building,
                    { bottom: '12%', left: '12%' },
                  ]}
                >
                  <Text style={styles.buildingText}>Bldg. 1</Text>
                </View>

                <View
                  style={[
                    styles.building,
                    { bottom: '12%', right: '9%' },
                  ]}
                >
                  <Text style={styles.buildingText}>Bldg. 2</Text>
                </View>

                <View style={styles.userDot}>
                  <View style={styles.userDotInner} />
                </View>
              </View>

              <Text style={styles.mapFootnote}>
                Illustrative only. Accurate map positions and
                offline map data will be added after manual pin
                placement.
              </Text>
            </View>

            <Text style={styles.sectionTitle}>
              Where do you want to go?
            </Text>

            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search library, room, gate, canteen…"
              placeholderTextColor="#94A3B8"
              style={styles.search}
            />

            <Text style={styles.sectionSubtitle}>
              Indoor facilities and rooms
            </Text>

            {filtered
              .filter(item => item.type === 'indoor')
              .map(item => {
                if (item.type !== 'indoor') return null;

                return (
                  <TouchableOpacity
                    key={`indoor-${item.data.id}`}
                    style={styles.result}
                    onPress={() => selectDestination(item)}
                  >
                    <View style={styles.resultIcon}>
                      <Text style={styles.resultIconText}>I</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultName}>
                        {item.data.name}
                      </Text>
                      <Text style={styles.resultMeta}>
                        {item.data.buildingName} · {item.data.floorLabel}
                      </Text>
                      <Text style={styles.resultMeta}>
                        {item.data.roomLabel}
                      </Text>
                    </View>

                    <Text style={styles.chevron}>›</Text>
                  </TouchableOpacity>
                );
              })}

            <Text style={styles.sectionSubtitle}>
              Outdoor campus destinations
            </Text>

            {filtered
              .filter(item => item.type === 'outdoor')
              .map(item => {
                if (item.type !== 'outdoor') return null;

                return (
                  <TouchableOpacity
                    key={`outdoor-${item.data.id}`}
                    style={styles.result}
                    onPress={() => selectDestination(item)}
                  >
                    <View style={styles.resultIcon}>
                      <Text style={styles.resultIconText}>O</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultName}>
                        {item.data.name}
                      </Text>
                      <Text style={styles.resultMeta}>
                        {item.data.category}
                      </Text>
                      {item.data.description && (
                        <Text style={styles.resultMeta}>
                          {item.data.description}
                        </Text>
                      )}
                    </View>

                    <Text style={styles.chevron}>›</Text>
                  </TouchableOpacity>
                );
              })}

            {filtered.length === 0 && (
              <Text style={styles.muted}>
                No matching destinations in the local campus directory.
              </Text>
            )}
          </ScrollView>
        </>
      )}

      {screen === 'details' && selected && (
        <>
          <Header
            title="Destination details"
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
          />

          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.detailIcon}>
              <Text style={styles.detailIconText}>⌖</Text>
            </View>

            <Text style={styles.destinationTitle}>
              {destinationName()}
            </Text>

            {selected.type === 'indoor' ? (
              <>
                <Text style={styles.subtitle}>
                  {selected.data.category}
                </Text>

                <View style={styles.infoCard}>
                  <Info
                    label="Building"
                    value={selected.data.buildingName}
                  />
                  <Info
                    label="Destination floor"
                    value={selected.data.floorLabel}
                  />
                  <Info
                    label="Room / Location"
                    value={selected.data.roomLabel}
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={styles.subtitle}>
                  {selected.data.category}
                </Text>

                <View style={styles.infoCard}>
                  <Info
                    label="Destination type"
                    value="Outdoor campus location"
                  />
                  {selected.data.description && (
                    <Info
                      label="Description"
                      value={selected.data.description}
                    />
                  )}
                </View>
              </>
            )}

            {routeError && (
              <Text style={{ color: 'red' }}>
                {routeError}
              </Text>
            )}

            <Button
              label={
                routeLoading
                  ? 'Calculating route...'
                  : 'Navigate to this destination'
              }
              onPress={startNavigation}
              disabled={routeLoading}
            />
          </ScrollView>
        </>
      )}

      {screen === 'outdoor' && selected && (
        <>
          <Header
            title="Outdoor route"
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
          />

          <ScrollView contentContainerStyle={styles.content}>
            {DEVELOPMENT_SIMULATOR_AVAILABLE && (
              <CampusMapView
                route={outdoorRoute}
                currentPosition={
                  routeLocationSource === 'simulator'
                    ? simulatedPosition
                    : gpsLocation
                }
                destinationName={destinationName()}
                locationSource={routeLocationSource}
              />
            )}

            <View style={styles.infoCard}>
              <Text style={styles.mapTitle}>
                Outdoor route calculated
              </Text>

              {outdoorRoute ? (
                <>
                  <Info
                    label="Starting location source"
                    value={
                      routeLocationSource === 'simulator'
                        ? 'SIMULATED LOCATION'
                        : 'REAL GPS'
                    }
                  />
                  <Info
                    label="Route destination"
                    value={outdoorRoute.destinationName}
                  />

                  <Info
                    label="Walking distance"
                    value={`${outdoorRoute.distanceMeters.toFixed(1)} meters`}
                  />

                  <Info
                    label={
                      routeLocationSource === 'simulator'
                        ? 'Simulated position to pathway'
                        : 'GPS to pathway'
                    }
                    value={`${outdoorRoute.startSnapDistanceMeters.toFixed(2)} meters`}
                  />

                  <Info
                    label="Route segments"
                    value={String(outdoorRoute.edgeIds.length)}
                  />

                  <Info
                    label="Route coordinates"
                    value={String(outdoorRoute.coordinates.length)}
                  />
                </>
              ) : (
                <Text style={styles.body}>
                  No calculated route is available.
                </Text>
              )}
            </View>

            {routeError && (
              <Text style={styles.errorText}>{routeError}</Text>
            )}

            <Text style={styles.destinationTitle}>
              Walk to {destinationName()}
            </Text>

            <Text style={styles.body}>
              The route was calculated using {
                routeLocationSource === 'simulator'
                  ? 'the clearly labeled simulated position'
                  : 'your current GPS position'
                } and the campus&apos;s locally stored pedestrian network.
              Follow the mapped walkways toward the destination.
            </Text>

            {routeLocationSource === 'simulator' && simulatorEnabled && (
              <View style={styles.devCard}>
                <Text style={styles.simulatorStatus}>
                  SIMULATOR ON · NOT REAL GPS
                </Text>
                {simulatedPosition && (
                  <>
                    <Info
                      label="Selected starting location"
                      value={selectedSimulatorStart?.name ?? 'Unknown'}
                    />
                    <Info
                      label="Simulated latitude"
                      value={simulatedPosition.latitude.toFixed(7)}
                    />
                    <Info
                      label="Simulated longitude"
                      value={simulatedPosition.longitude.toFixed(7)}
                    />
                    <Info
                      label="Simulated accuracy"
                      value={`${simulatedPosition.accuracy?.toFixed(1) ?? '5.0'} meters`}
                    />
                    <Info
                      label="Remaining route distance"
                      value={
                        outdoorRoute
                          ? `${outdoorRoute.distanceMeters.toFixed(1)} meters`
                          : 'Unavailable'
                      }
                    />
                  </>
                )}
                <Text style={styles.infoLabel}>Move along calculated route</Text>
                <RouteProgressSlider
                  value={
                    simulationPath.length > 1
                      ? simulationPathIndex / (simulationPath.length - 1)
                      : 0
                  }
                  disabled={routeLoading || simulationPath.length < 2}
                  onValueChange={previewSimulatorProgress}
                  onSlidingComplete={commitSimulatorProgress}
                />
                <View style={styles.simulatorMovementRow}>
                  <View style={styles.simulatorMovementButton}>
                    <Button
                      label="Previous graph node"
                      onPress={() => moveSimulator(-1)}
                      secondary
                      disabled={
                        routeLoading || simulationPathIndex <= 0
                      }
                    />
                  </View>
                  <View style={styles.simulatorMovementButton}>
                    <Button
                      label="Next graph node"
                      onPress={() => moveSimulator(1)}
                      disabled={
                        routeLoading
                        || simulationPathIndex >= simulationPath.length - 1
                      }
                    />
                  </View>
                </View>
                <Button
                  label="Reset simulated position"
                  onPress={resetSimulatorPosition}
                  secondary
                  disabled={routeLoading}
                />
                <Button
                  label="Return to real GPS mode"
                  onPress={() => changeSimulatorMode(false)}
                  secondary
                />
              </View>
            )}

            {selected.type === 'indoor' ? (
              <>
                <View style={styles.infoCard}>
                  <Info
                    label="Building entrance"
                    value={`${selected.data.buildingName} entrance`}
                  />
                  <Info
                    label="Next step"
                    value={`Proceed to ${selected.data.floorLabel}`}
                  />
                </View>

                <Button
                  label="I've reached the building"
                  onPress={openFloorSelection}
                />
              </>
            ) : (
              <>
                <View style={styles.infoCard}>
                  <Info
                    label="Destination"
                    value={selected.data.name}
                  />
                  <Info
                    label="Destination type"
                    value={selected.data.category}
                  />
                </View>

                <Button
                  label="I've reached the destination"
                  onPress={() => setScreen('arrived')}
                />
              </>
            )}
          </ScrollView>
        </>
      )}

      {screen === 'floor' && selected?.type === 'indoor' && (
        <>
          <Header
            title="Floor selection"
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
          />

          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.destinationTitle}>
              {selected.data.buildingName}
            </Text>
            <Text style={styles.body}>
              Choose a surveyed floor, then confirm it manually. Indoor
              positioning is not available.
            </Text>

            {floorLoading && (
              <ActivityIndicator size="small" color={COLORS.blue} />
            )}
            {floorError && (
              <Text style={styles.errorText}>{floorError}</Text>
            )}
            {!floorLoading && !floorError && availableFloors.length === 0 && (
              <Text style={styles.body}>
                No floor records are available for this building yet.
              </Text>
            )}

            {availableFloors.map(floor => (
              <Button
                key={floor.id}
                label={`${floor.floorLabel}${floor.floorNumber === selected.data.floorNumber ? ' · destination floor' : ''}`}
                onPress={() => setSelectedFloor(floor)}
                secondary={selectedFloor?.id !== floor.id}
              />
            ))}

            {selectedFloor && (
              <View style={styles.infoCard}>
                <Info label="Selected floor" value={selectedFloor.floorLabel} />
                <Info
                  label="Confirmation"
                  value="Manual only — no indoor GPS"
                />
              </View>
            )}

            <Button
              label="Confirm floor and continue"
              onPress={() => setScreen('indoor')}
              disabled={!selectedFloor}
            />
          </ScrollView>
        </>
      )}

      {screen === 'indoor' && selected?.type === 'indoor' && (
        <>
          <Header
            title="Indoor route"
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
          />

          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.destinationTitle}>
              Indoor navigation data unavailable
            </Text>

            <Text style={styles.body}>
              {selected.data.buildingName} · {selectedFloor?.floorLabel ?? selected.data.floorLabel}
            </Text>

            <View style={styles.infoCard}>
              <Info
                label="Floor plan"
                value={
                  selectedFloor?.floorPlanAsset
                    ? 'A floor plan asset is listed, but no indoor map is loaded in this app.'
                    : 'Not surveyed or added yet.'
                }
              />
              <Info
                label="Indoor routing graph"
                value="Indoor route nodes and edges are not available."
              />
              <Info
                label="Position source"
                value="Manual floor confirmation only — no indoor GPS."
              />
            </View>

            <Text style={styles.body}>
              You can continue through the indoor navigation flow for testing,
              but this screen does not show a fictional floor plan or route.
            </Text>

            <Button
              label="I've reached the destination"
              onPress={() => setScreen('arrived')}
            />
          </ScrollView>
        </>
      )}

      {screen === 'arrived' && selected && (
        <>
          <Header
            title="Destination reached"
            back={false}
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
          />

          <View
            style={[
              styles.content,
              {
                alignItems: 'center',
                justifyContent: 'center',
                flex: 1,
              },
            ]}
          >
            <Text style={styles.successMark}>✓</Text>

            <Text style={styles.destinationTitle}>
              You&apos;ve arrived!
            </Text>

            <Text style={styles.body}>
              {selected.type === 'indoor'
                ? `${selected.data.name} · ${selected.data.buildingName} · ${selected.data.floorLabel}`
                : `${selected.data.name} · ${selected.data.category}`}
            </Text>

            <Button
              label="Back to campus map"
              onPress={() => {
                setSelected(null);
                setQuery('');
                setScreen('home');
              }}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

function Header({
  title,
  back = true,
  onBack,
  simulatorEnabled,
  onReturnToGps,
}: {
  title: string;
  back?: boolean;
  onBack: () => void;
  simulatorEnabled: boolean;
  onReturnToGps: () => void;
}) {
  return (
    <View style={styles.header}>
      {back && (
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.back}>‹ Back</Text>
        </TouchableOpacity>
      )}
      <Text style={styles.headerTitle}>{title}</Text>
      {simulatorEnabled && (
        <View style={styles.headerSimulatorStatus}>
          <Text style={[styles.simulatorStatus, styles.simulatorOn]}>
            SIMULATOR ON · NOT REAL GPS
          </Text>
          <TouchableOpacity
            onPress={onReturnToGps}
            accessibilityRole="button"
          >
            <Text style={styles.headerModeAction}>
              Return to real GPS mode
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondaryButton,
        disabled && styles.buttonDisabled,
      ]}
      disabled={disabled}
    >
      <Text
        style={[
          styles.buttonText,
          secondary && styles.secondaryButtonText,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function Info({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function RouteMap() {
  return (
    <View style={styles.routeMap}>
      <View style={styles.routeRoadHorizontal} />
      <View style={styles.routeRoadVertical} />

      <View style={styles.routeStart}>
        <Text style={styles.routePinText}>YOU</Text>
      </View>

      <View style={styles.routeEnd}>
        <Text style={styles.routePinText}>DEST</Text>
      </View>

      <View style={styles.routePath} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: COLORS.bg,
  },
  homeTop: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 12,
  },
  brand: {
    fontSize: 29,
    fontWeight: '800',
    color: COLORS.navy,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 14,
    marginTop: 4,
  },
  content: {
    padding: 20,
    paddingBottom: 36,
    gap: 16,
  },
  devCard: {
    backgroundColor: '#FFF7ED',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FDBA74',
    gap: 12,
  },
  simulatorToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  simulatorStatus: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  simulatorOn: {
    color: '#B45309',
  },
  simulatorOff: {
    color: COLORS.green,
  },
  simulatorWarning: {
    color: '#9A3412',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  simulatorChoices: {
    gap: 8,
    paddingVertical: 2,
  },
  simulatorChoice: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  simulatorChoiceSelected: {
    borderColor: COLORS.blue,
    backgroundColor: COLORS.pale,
  },
  simulatorChoiceText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  simulatorChoiceTextSelected: {
    color: COLORS.blue,
  },
  simulatorPosition: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  simulatorMovementRow: {
    flexDirection: 'row',
    gap: 8,
  },
  simulatorMovementButton: {
    flex: 1,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    lineHeight: 19,
  },
  mapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mapTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  mapHint: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 3,
  },
  mapCanvas: {
    height: 210,
    backgroundColor: '#E9F2E8',
    borderRadius: 14,
    marginTop: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  road: {
    position: 'absolute',
    left: 0,
    width: '100%',
    height: 9,
    backgroundColor: '#FFFFFF',
  },
  building: {
    position: 'absolute',
    backgroundColor: '#CBD5E1',
    borderWidth: 1,
    borderColor: '#94A3B8',
    padding: 10,
    borderRadius: 7,
  },
  buildingText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '700',
  },
  userDot: {
    position: 'absolute',
    left: '43%',
    top: '43%',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#2563EB33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.blue,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  mapFootnote: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 9,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  sectionSubtitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 6,
  },
  search: {
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 15,
    paddingVertical: 13,
    color: COLORS.text,
    fontSize: 15,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
  },
  resultIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultIconText: {
    color: COLORS.blue,
    fontWeight: '800',
    fontSize: 18,
  },
  resultName: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 15,
  },
  resultMeta: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 3,
  },
  chevron: {
    color: COLORS.muted,
    fontSize: 26,
  },
  muted: {
    color: COLORS.muted,
    fontSize: 13,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  back: {
    color: COLORS.blue,
    fontWeight: '700',
    marginBottom: 8,
  },
  headerTitle: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 20,
  },
  headerSimulatorStatus: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerModeAction: {
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: '800',
  },
  detailIcon: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: COLORS.pale,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  detailIconText: {
    color: COLORS.blue,
    fontSize: 38,
  },
  destinationTitle: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 23,
    textAlign: 'center',
    marginTop: 4,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    marginVertical: 6,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 14,
  },
  infoLabel: {
    color: COLORS.muted,
    fontSize: 13,
  },
  infoValue: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 13,
    flexShrink: 1,
    textAlign: 'right',
  },
  button: {
    backgroundColor: COLORS.blue,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  secondaryButtonText: {
    color: COLORS.text,
  },
  body: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  routeMap: {
    height: 230,
    backgroundColor: '#EAF1E9',
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  routeRoadHorizontal: {
    position: 'absolute',
    top: '50%',
    height: 24,
    width: '100%',
    backgroundColor: '#FFFFFF',
  },
  routeRoadVertical: {
    position: 'absolute',
    left: '48%',
    width: 24,
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  routeStart: {
    position: 'absolute',
    left: '15%',
    top: '65%',
    backgroundColor: COLORS.green,
    padding: 8,
    borderRadius: 9,
  },
  routeEnd: {
    position: 'absolute',
    right: '13%',
    top: '18%',
    backgroundColor: COLORS.blue,
    padding: 8,
    borderRadius: 9,
  },
  routePinText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  routePath: {
    position: 'absolute',
    width: '4%',
    height: '42%',
    left: '48%',
    top: '24%',
    borderLeftWidth: 4,
    borderColor: COLORS.blue,
    borderStyle: 'dashed',
  },
  floorIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.pale,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 24,
  },
  floorIconText: {
    color: COLORS.blue,
    fontSize: 40,
    fontWeight: '700',
  },
  floorBig: {
    color: COLORS.blue,
    fontWeight: '900',
    fontSize: 28,
    textAlign: 'center',
    marginVertical: 8,
  },
  floorPlan: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  corridor: {
    marginTop: 16,
    height: 58,
    backgroundColor: '#DBEAFE',
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#93C5FD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corridorText: {
    color: COLORS.blue,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
  },
  roomRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  room: {
    flex: 1,
    height: 70,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
  },
  targetRoom: {
    backgroundColor: COLORS.pale,
    borderColor: COLORS.blue,
    borderWidth: 2,
  },
  roomText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  routeLine: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    alignItems: 'center',
  },
  routeLineText: {
    color: COLORS.blue,
    fontSize: 11,
    fontWeight: '800',
  },
  successMark: {
    fontSize: 54,
    color: COLORS.green,
    fontWeight: '900',
  },
});
