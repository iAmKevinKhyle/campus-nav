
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
  SafeAreaView,
} from 'react-native-safe-area-context';

import {
  initializeDatabase,
  listFacilities,
  listCampusPlaces,
} from '../db/database';

import type {
  Facility,
  CampusPlace,
} from '../types/campus';
import {
  getCurrentCoordinates,
  watchCurrentCoordinates,
} from '../location/location';
import type { CurrentCoordinates } from '../location/location';
import { getNavigationCoordinates } from '../location/navigationLocationProvider';
import { resolveCampusMapLocation } from '../location/navigationLocationResolver';
import type { NavigationLocationSource } from '../location/navigationLocationResolver';
import {
  calculateOutdoorRoute,
  listMappedOutdoorDestinations,
} from '../navigation/outdoorRouting';
import type { OutdoorRoute } from '../navigation/outdoorRouting';
import { DEVELOPMENT_SIMULATOR_AVAILABLE } from '../config/development';
import {
  buildSimulationPath,
  coordinatesForStartLocation,
  listSimulatorStartLocations,
  indexForRouteProgress,
  moveAlongSimulationPath,
} from '../simulator/simulator';
import type { SimulatorStartLocation } from '../simulator/simulator';
import CampusMapView from '../components/CampusMapView';
import RouteProgressSlider from '../components/RouteProgressSlider';
import FloorPlanViewer from '../components/FloorPlanViewer';
import AppButton from '../components/AppButton';
import AppHeader from '../components/AppHeader';
import Info from '../components/InfoRow';
import { getRoomGuidance } from '../indoor/floorPlanData';

type Destination =
  | { type: 'indoor'; data: Facility }
  | { type: 'outdoor'; data: CampusPlace };

type Screen =
  | 'home'
  | 'details'
  | 'outdoor'
  | 'floor'
  | 'arrived';

const COLORS = {
  navy: '#89DCEB',
  blue: '#4EDCF4',
  pale: '#102A3A',
  bg: '#07121E',
  text: '#E6F3FA',
  muted: '#94AABC',
  border: '#1D3445',
  green: '#40D7B3',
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

export default function CampusNavigation() {
  const [ready, setReady] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [campusPlaces, setCampusPlaces] = useState<CampusPlace[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Destination | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [gpsLocation, setGpsLocation] = useState<CurrentCoordinates | null>(null);
  const [gpsLoading, setGpsLoading] = useState(true);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locationRetryCount, setLocationRetryCount] = useState(0);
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

  useEffect(() => {
    if (!ready || simulatorEnabled) return;

    let active = true;
    let subscription: { remove: () => void } | null = null;

    void watchCurrentCoordinates(setGpsLocation)
      .then(nextSubscription => {
        if (!active) {
          nextSubscription.remove();
          return;
        }
        subscription = nextSubscription;
        setGpsLoading(false);
      })
      .catch(error => {
        if (!active) return;
        setGpsError(
          error instanceof Error
            ? error.message
            : 'Unable to retrieve your location.'
        );
        setGpsLoading(false);
      });

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [ready, simulatorEnabled, locationRetryCount]);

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
    setGpsLoading(!enabled);
    if (!enabled) setGpsError(null);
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

    if (selected.type === 'indoor') {
      return selected.data.name || selected.data.roomLabel;
    }

    return selected.data.name;
  };

  const indoorGuidance = selected?.type === 'indoor'
    ? getRoomGuidance(selected.data)
    : null;

  const campusMapLocation = resolveCampusMapLocation(
    DEVELOPMENT_SIMULATOR_AVAILABLE,
    simulatorEnabled,
    gpsLocation,
    simulatedPosition
  );

  const retryLocationTracking = () => {
    setGpsLocation(null);
    setGpsError(null);
    setGpsLoading(true);
    setLocationRetryCount(count => count + 1);
  };

  const chooseAnotherDestination = () => {
    setSelected(null);
    clearCalculatedRoute();
    setScreen('home');
  };

  const goBack = () => {
    if (screen === 'details') {
      setScreen('home');
    } else if (screen === 'outdoor') {
      setScreen('details');
    } else if (screen === 'floor') {
      setScreen('outdoor');
    } else {
      setScreen('home');
    }
  };

  const openFloorPlanGuidance = () => {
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
      <StatusBar style="light" />

      {screen === 'home' && (
        <>
          <View style={styles.homeTop}>
            <Text style={styles.brand}>
              CampusNav
            </Text>
            <Text style={styles.subtitle}>
              Campus Guide
            </Text>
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

                    <AppButton
                      label="Reset simulated position"
                      onPress={resetSimulatorPosition}
                      secondary
                      disabled={!selectedSimulatorStart}
                    />
                    <AppButton
                      label="Return to real GPS mode"
                      onPress={() => changeSimulatorMode(false)}
                      secondary
                    />
                  </>
                )}
              </View>
            )}

            {campusMapLocation.visible && (
              <>
                <CampusMapView
                  route={null}
                  currentPosition={campusMapLocation.currentPosition}
                  destinationName={undefined}
                  locationSource={campusMapLocation.locationSource}
                />
                <View style={styles.locationStatus}>
                  <Text style={styles.locationStatusText}>
                    {simulatorEnabled && DEVELOPMENT_SIMULATOR_AVAILABLE
                      ? 'Showing simulated position.'
                      : gpsError
                        ? gpsError
                        : gpsLocation?.accuracy !== null
                          && gpsLocation?.accuracy !== undefined
                          && gpsLocation.accuracy > 35
                          ? `GPS accuracy is low (±${gpsLocation.accuracy.toFixed(0)} m). Wait for a stronger signal before routing.`
                          : gpsLocation
                            ? `Real GPS location updating · accuracy ±${gpsLocation.accuracy?.toFixed(0) ?? 'unknown'} m`
                            : gpsLoading
                              ? 'Getting your real GPS location…'
                              : 'Waiting for a real GPS location.'}
                  </Text>
                  {!simulatorEnabled && gpsError && (
                    <AppButton
                      label="Retry location"
                      onPress={retryLocationTracking}
                      secondary
                    />
                  )}
                </View>
              </>
            )}

            <Text style={styles.sectionTitle}>
              Where do you want to go?
            </Text>

            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search library, room, gate, canteen…"
              placeholderTextColor="#7895A8"
              style={styles.search}
            />

            <Text style={styles.sectionSubtitle}>
              Indoor facilities and rooms
            </Text>

            {filtered
              .filter(item => item.type === 'indoor')
              .sort((a, b) =>
                (a?.data?.name ?? '').localeCompare(b?.data?.name ?? '', undefined, {
                  sensitivity: 'base',
                })
              )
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
                        {item.data.name || item.data.roomLabel}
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
              .sort((a, b) =>
                (a?.data?.name ?? '').localeCompare(b?.data?.name ?? '', undefined, {
                  sensitivity: 'base',
                })
              )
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
          <AppHeader
            title="Destination details"
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
            containerStyle={styles.header}
            backStyle={styles.back}
            titleStyle={styles.headerTitle}
            simulatorStatusStyle={styles.headerSimulatorStatus}
            simulatorTextStyle={[styles.simulatorStatus, styles.simulatorOn]}
            modeActionStyle={styles.headerModeAction}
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
              <Text style={styles.errorText}>
                {routeError}
              </Text>
            )}

            <AppButton
              label={
                routeLoading
                  ? 'Calculating route...'
                  : 'Navigate to this destination'
              }
              onPress={startNavigation}
              disabled={routeLoading}
              buttonStyle={styles.button}
              secondaryButtonStyle={styles.secondaryButton}
              disabledButtonStyle={styles.buttonDisabled}
              textStyle={styles.buttonText}
              secondaryTextStyle={styles.secondaryButtonText}
            />
          </ScrollView>
        </>
      )}

      {screen === 'outdoor' && selected && (
        <>
          <AppHeader
            title="Outdoor route"
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
            containerStyle={styles.header}
            backStyle={styles.back}
            titleStyle={styles.headerTitle}
            simulatorStatusStyle={styles.headerSimulatorStatus}
            simulatorTextStyle={[styles.simulatorStatus, styles.simulatorOn]}
            modeActionStyle={styles.headerModeAction}
          />

          <ScrollView contentContainerStyle={styles.content}>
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

            <AppButton
              label="Choose another destination"
              onPress={chooseAnotherDestination}
              secondary
            />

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
                    <AppButton
                      label="Previous graph node"
                      onPress={() => moveSimulator(-1)}
                      secondary
                      disabled={
                        routeLoading || simulationPathIndex <= 0
                      }
                      buttonStyle={styles.button}
                      secondaryButtonStyle={styles.secondaryButton}
                      disabledButtonStyle={styles.buttonDisabled}
                      textStyle={styles.buttonText}
                      secondaryTextStyle={styles.secondaryButtonText}
                    />
                  </View>
                  <View style={styles.simulatorMovementButton}>
                    <AppButton
                      label="Next graph node"
                      onPress={() => moveSimulator(1)}
                      disabled={
                        routeLoading
                        || simulationPathIndex >= simulationPath.length - 1
                      }
                      buttonStyle={styles.button}
                      secondaryButtonStyle={styles.secondaryButton}
                      disabledButtonStyle={styles.buttonDisabled}
                      textStyle={styles.buttonText}
                      secondaryTextStyle={styles.secondaryButtonText}
                    />
                  </View>
                </View>
                <AppButton
                  label="Reset simulated position"
                  onPress={resetSimulatorPosition}
                  secondary
                  disabled={routeLoading}
                  buttonStyle={styles.button}
                  secondaryButtonStyle={styles.secondaryButton}
                  disabledButtonStyle={styles.buttonDisabled}
                  textStyle={styles.buttonText}
                  secondaryTextStyle={styles.secondaryButtonText}
                />
                <AppButton
                  label="Return to real GPS mode"
                  onPress={() => changeSimulatorMode(false)}
                  secondary
                  buttonStyle={styles.button}
                  secondaryButtonStyle={styles.secondaryButton}
                  disabledButtonStyle={styles.buttonDisabled}
                  textStyle={styles.buttonText}
                  secondaryTextStyle={styles.secondaryButtonText}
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

                <AppButton
                  label="I've entered the building"
                  onPress={openFloorPlanGuidance}
                  buttonStyle={styles.button}
                  secondaryButtonStyle={styles.secondaryButton}
                  disabledButtonStyle={styles.buttonDisabled}
                  textStyle={styles.buttonText}
                  secondaryTextStyle={styles.secondaryButtonText}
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

                <AppButton
                  label="I've reached the destination"
                  onPress={() => setScreen('arrived')}
                  buttonStyle={styles.button}
                  secondaryButtonStyle={styles.secondaryButton}
                  disabledButtonStyle={styles.buttonDisabled}
                  textStyle={styles.buttonText}
                  secondaryTextStyle={styles.secondaryButtonText}
                />
              </>
            )}
          </ScrollView>
        </>
      )}

      {screen === 'floor' && selected?.type === 'indoor' && (
        <>
          <AppHeader
            title="Indoor floor-plan guidance"
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
            containerStyle={styles.header}
            backStyle={styles.back}
            titleStyle={styles.headerTitle}
            simulatorStatusStyle={styles.headerSimulatorStatus}
            simulatorTextStyle={[styles.simulatorStatus, styles.simulatorOn]}
            modeActionStyle={styles.headerModeAction}
          />

          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.destinationTitle}>
              {selected.data.buildingName}
            </Text>
            <Text style={styles.body}>
              Your destination is {selected.data.roomLabel}
              {selected.data.name ? ` (${selected.data.name})` : ''} on the{' '}
              {indoorGuidance?.floorLabel}. Please proceed to that floor and{' '}
              {indoorGuidance?.highlightRegion
                ? 'locate the highlighted room.'
                : 'locate the room; its highlight still needs configuration.'}
            </Text>

            <View style={styles.infoCard}>
              <Info
                label="Destination room"
                value={selected.data.roomLabel}
              />
              {selected.data.name ? (
                <Info label="Room name" value={selected.data.name} />
              ) : null}
              <Info
                label="Floor"
                value={indoorGuidance?.floorLabel ?? selected.data.floorLabel}
              />
              <Info
                label="Positioning"
                value="Static floor plan · no indoor GPS or routing"
              />
            </View>

            {indoorGuidance && <FloorPlanViewer room={indoorGuidance} />}

            <AppButton
              label="I've reached the destination"
              onPress={() => setScreen('arrived')}
              buttonStyle={styles.button}
              secondaryButtonStyle={styles.secondaryButton}
              disabledButtonStyle={styles.buttonDisabled}
              textStyle={styles.buttonText}
              secondaryTextStyle={styles.secondaryButtonText}
            />
          </ScrollView>
        </>
      )}

      {screen === 'arrived' && selected && (
        <>
          <AppHeader
            title="Destination reached"
            back={false}
            onBack={goBack}
            simulatorEnabled={DEVELOPMENT_SIMULATOR_AVAILABLE && simulatorEnabled}
            onReturnToGps={() => changeSimulatorMode(false)}
            containerStyle={styles.header}
            backStyle={styles.back}
            titleStyle={styles.headerTitle}
            simulatorStatusStyle={styles.headerSimulatorStatus}
            simulatorTextStyle={[styles.simulatorStatus, styles.simulatorOn]}
            modeActionStyle={styles.headerModeAction}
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

            <AppButton
              label="Back to campus map"
              onPress={() => {
                setSelected(null);
                setQuery('');
                setScreen('home');
              }}
              buttonStyle={styles.button}
              secondaryButtonStyle={styles.secondaryButton}
              disabledButtonStyle={styles.buttonDisabled}
              textStyle={styles.buttonText}
              secondaryTextStyle={styles.secondaryButtonText}
            />
          </View>
        </>
      )}
    </SafeAreaView>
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
    backgroundColor: '#111D2B',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#765630',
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
    color: '#FFC477',
  },
  simulatorOff: {
    color: COLORS.green,
  },
  simulatorWarning: {
    color: '#E7BD8E',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  locationStatus: {
    backgroundColor: '#0E2232',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  locationStatusText: {
    color: '#B5D9E8',
    fontSize: 13,
    lineHeight: 19,
  },
  simulatorChoices: {
    gap: 8,
    paddingVertical: 2,
  },
  simulatorChoice: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#0D1C2A',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  simulatorChoiceSelected: {
    borderColor: COLORS.blue,
    backgroundColor: '#123746',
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
    backgroundColor: '#0A1927',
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
    color: '#FDA4AF',
    fontSize: 13,
    lineHeight: 19,
  },
  mapCard: {
    backgroundColor: '#0D1B2A',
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
    backgroundColor: '#0C1C28',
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
    backgroundColor: '#1D3445',
  },
  building: {
    position: 'absolute',
    backgroundColor: '#183247',
    borderWidth: 1,
    borderColor: '#31556B',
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
    backgroundColor: '#4EDCF433',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.blue,
    borderWidth: 2,
    borderColor: '#E6F3FA',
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
    backgroundColor: '#0D1B2A',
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
    backgroundColor: '#0D1B2A',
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
    backgroundColor: '#0B1927',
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
    backgroundColor: '#0D1B2A',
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
    color: '#06202A',
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: '#0D1B2A',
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
    backgroundColor: '#0B1B28',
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
    backgroundColor: '#1D3445',
  },
  routeRoadVertical: {
    position: 'absolute',
    left: '48%',
    width: 24,
    height: '100%',
    backgroundColor: '#1D3445',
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
    color: '#071624',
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
    backgroundColor: '#0D1B2A',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  corridor: {
    marginTop: 16,
    height: 58,
    backgroundColor: '#123247',
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#285B73',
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
    backgroundColor: '#112437',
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
