
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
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
  listFacilities,
  listCampusPlaces,
} from './src/db/database';

import {
  Facility,
  CampusPlace,
} from './src/types/campus';
import { getCurrentCoordinates, CurrentCoordinates } from './src/location/location';
import {
  calculateOutdoorRoute,
  OutdoorRoute,
} from './src/navigation/outdoorRouting';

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
    setScreen('details');
  };

  const startNavigation = async () => {
    if (!selected) return;

    setRouteLoading(true);
    setRouteError(null);
    setOutdoorRoute(null);

    try {
      // Get a fresh GPS position for this navigation request.
      const location = await getCurrentCoordinates();
      setGpsLocation(location);

      // Candidate outdoor entrances for each destination.
      const outdoorCandidates: Record<string, string[]> = {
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

        'canteen': ['entrance-canteen-open'],
        'hostel': ['entrance-hostel'],

        'gymnasium': [
          'entrance-gym-a',
          'entrance-gym-b',
          'entrance-gym-c',
        ],

        'stage': ['stage'],

        'backstage': [
          'entrance-backstage-a',
          'entrance-backstage-b',
        ],

        'kubo-1': ['kubo-1'],
        'kubo-2': ['kubo-2'],
        'kubo-3': ['kubo-3'],
        'kubo-4': ['kubo-4'],
      };

      // Indoor destinations use their building's outdoor entrances.
      const buildingCandidates: Record<string, string[]> = {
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
      };

      const candidateIds = selected.type === 'indoor'
        ? buildingCandidates[selected.data.buildingId]
        : outdoorCandidates[selected.data.id];

      if (!candidateIds || candidateIds.length === 0) {
        throw new Error(
          'This destination does not have a verified outdoor route yet.'
        );
      }

      // Calculate routes to all candidate entrances.
      const routes = candidateIds.map(id =>
        calculateOutdoorRoute(location, id)
      );

      // Select the entrance with the shortest walking route.
      routes.sort(
        (a, b) => a.distanceMeters - b.distanceMeters
      );

      setOutdoorRoute(routes[0]);
      setScreen('outdoor');

    } catch (error) {
      setRouteError(
        error instanceof Error
          ? error.message
          : 'Unable to calculate the outdoor route.'
      );
    } finally {
      setRouteLoading(false);
    }
  };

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
      setScreen('floor');
    } else {
      setScreen('home');
    }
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

  const Header = ({
    title,
    back = true,
  }: {
    title: string;
    back?: boolean;
  }) => (
    <View style={styles.header}>
      {back && (
        <TouchableOpacity onPress={goBack}>
          <Text style={styles.back}>‹ Back</Text>
        </TouchableOpacity>
      )}
      <Text style={styles.headerTitle}>{title}</Text>
    </View>
  );

  const Button = ({
    label,
    onPress,
    secondary = false,
    disabled = false
  }: {
    label: string;
    onPress: () => void;
    secondary?: boolean;
    disabled?: boolean;
  }) => (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondaryButton,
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
          <Header title="Destination details" />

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
          <Header title="Outdoor route" />

          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.infoCard}>
              <Text style={styles.mapTitle}>
                Outdoor route calculated
              </Text>

              {outdoorRoute ? (
                <>
                  <Info
                    label="Route destination"
                    value={outdoorRoute.destinationName}
                  />

                  <Info
                    label="Walking distance"
                    value={`${outdoorRoute.distanceMeters.toFixed(1)} meters`}
                  />

                  <Info
                    label="GPS to pathway"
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

            <Text style={styles.destinationTitle}>
              Walk to {destinationName()}
            </Text>

            <Text style={styles.body}>
              The route was calculated using your current GPS position
              and the campus's locally stored pedestrian network.
              Follow the mapped walkways toward the destination.
            </Text>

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
                  onPress={() => setScreen('floor')}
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
          <Header title="Floor confirmation" />

          <View style={styles.content}>
            <View style={styles.floorIcon}>
              <Text style={styles.floorIconText}>⇧</Text>
            </View>

            <Text style={styles.destinationTitle}>
              Go to {selected.data.floorLabel}
            </Text>

            <Text style={styles.body}>
              Take the stairs or elevator to the destination
              floor in {selected.data.buildingName}.
            </Text>

            <View style={styles.infoCard}>
              <Text style={styles.infoLabel}>
                Confirm your current floor
              </Text>
              <Text style={styles.floorBig}>
                {selected.data.floorLabel}
              </Text>
              <Text style={styles.body}>
                Are you now on this floor?
              </Text>
            </View>

            <Button
              label={`Yes, I'm on ${selected.data.floorLabel}`}
              onPress={() => setScreen('indoor')}
            />

            <Button
              label="Not yet — stay on this step"
              secondary
              onPress={() => { }}
            />
          </View>
        </>
      )}

      {screen === 'indoor' && selected?.type === 'indoor' && (
        <>
          <Header title="Indoor route" />

          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.floorPlan}>
              <Text style={styles.mapTitle}>
                {selected.data.buildingName} · {selected.data.floorLabel}
              </Text>

              <View style={styles.corridor}>
                <Text style={styles.corridorText}>CORRIDOR</Text>
              </View>

              <View style={styles.roomRow}>
                <View style={styles.room}>
                  <Text style={styles.roomText}>Room</Text>
                </View>

                <View style={[styles.room, styles.targetRoom]}>
                  <Text
                    style={[
                      styles.roomText,
                      { color: COLORS.blue },
                    ]}
                  >
                    {selected.data.roomLabel}
                  </Text>
                </View>

                <View style={styles.room}>
                  <Text style={styles.roomText}>Room</Text>
                </View>
              </View>

              <View style={styles.routeLine}>
                <Text style={styles.routeLineText}>
                  STAIRS ──────── ➜ DESTINATION
                </Text>
              </View>
            </View>

            <Text style={styles.destinationTitle}>
              Follow the indoor route
            </Text>

            <Text style={styles.body}>
              The actual floor plan and calculated corridor route
              will be added after indoor mapping is completed.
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
          <Header title="Destination reached" back={false} />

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
              You've arrived!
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
