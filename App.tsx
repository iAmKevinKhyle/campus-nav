import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initializeDatabase, listFacilities } from './src/db/database';
import { Facility } from './src/types/campus';

type Screen = 'home' | 'details' | 'outdoor' | 'floor' | 'indoor' | 'arrived';

const COLORS = {
  navy: '#14213D', blue: '#2563EB', pale: '#EFF6FF', bg: '#F5F7FB',
  text: '#172033', muted: '#64748B', border: '#E2E8F0', green: '#15803D',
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
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Facility | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [floorConfirmed, setFloorConfirmed] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await initializeDatabase();
        setFacilities(await listFacilities());
      } catch (error) {
        console.warn('Database initialization failed', error);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return facilities;
    return facilities.filter(x =>
      `${x.name} ${x.category} ${x.buildingName} ${x.floorLabel}`.toLowerCase().includes(q)
    );
  }, [facilities, query]);

  const startNavigation = () => {
    setFloorConfirmed(false);
    setScreen('outdoor');
  };

  if (!ready) {
    return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color={COLORS.blue} /><Text style={styles.muted}>Preparing offline campus data…</Text></SafeAreaView>;
  }

  const Header = ({ title, back = true }: { title: string; back?: boolean }) => (
    <View style={styles.header}>
      {back && <TouchableOpacity onPress={() => setScreen(screen === 'details' ? 'home' : screen === 'outdoor' ? 'details' : screen === 'floor' ? 'outdoor' : screen === 'indoor' ? 'floor' : 'home')}><Text style={styles.back}>‹ Back</Text></TouchableOpacity>}
      <Text style={styles.headerTitle}>{title}</Text>
    </View>
  );

  const Button = ({ label, onPress, secondary = false }: { label: string; onPress: () => void; secondary?: boolean }) => (
    <TouchableOpacity onPress={onPress} style={[styles.button, secondary && styles.secondaryButton]}>
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      {screen === 'home' && <>
        <View style={styles.homeTop}>
          <Text style={styles.brand}>CampusNav <Text style={{ color: COLORS.blue }}>AR</Text></Text>
          <Text style={styles.subtitle}>Offline campus navigation</Text>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.mapCard}>
            <Text style={styles.mapTitle}>CvSU Silang Campus</Text>
            <Text style={styles.mapHint}>Campus map preview · sample layout</Text>
            <View style={styles.mapCanvas}>
              <View style={[styles.road, { top: '48%' }]} />
              <View style={[styles.road, { left: '48%', width: 10, height: '100%' }]} />
              <View style={[styles.building, { top: '12%', left: '9%' }]}><Text style={styles.buildingText}>Gate</Text></View>
              <View style={[styles.building, { top: '14%', right: '10%' }]}><Text style={styles.buildingText}>Bldg. 3</Text></View>
              <View style={[styles.building, { bottom: '12%', left: '12%' }]}><Text style={styles.buildingText}>Admin</Text></View>
              <View style={[styles.building, { bottom: '12%', right: '9%' }]}><Text style={styles.buildingText}>Labs</Text></View>
              <View style={styles.userDot}><View style={styles.userDotInner} /></View>
            </View>
            <Text style={styles.mapFootnote}>Illustrative only. Accurate campus geometry and offline map tiles will be added after the campus survey.</Text>
          </View>

          <Text style={styles.sectionTitle}>Where do you want to go?</Text>
          <TextInput value={query} onChangeText={setQuery} placeholder="Search library, room, office…" placeholderTextColor="#94A3B8" style={styles.search} />
          {filtered.map(item => (
            <TouchableOpacity key={item.id} style={styles.result} onPress={() => { setSelected(item); setScreen('details'); }}>
              <View style={styles.resultIcon}><Text style={styles.resultIconText}>{item.category === 'Library' ? 'L' : 'B'}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.resultName}>{item.name}</Text>
                <Text style={styles.resultMeta}>{item.buildingName} · {item.floorLabel}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          ))}
          {filtered.length === 0 && <Text style={styles.muted}>No matching destinations in the local campus directory.</Text>}
        </ScrollView>
      </>}

      {screen === 'details' && selected && <>
        <Header title="Destination details" />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.detailIcon}><Text style={styles.detailIconText}>⌖</Text></View>
          <Text style={styles.destinationTitle}>{selected.name}</Text>
          <Text style={styles.subtitle}>{selected.category}</Text>
          <View style={styles.infoCard}>
            <Info label="Building" value={selected.buildingName} />
            <Info label="Destination floor" value={selected.floorLabel} />
            <Info label="Destination" value={selected.roomLabel} />
          </View>
          <Button label="Navigate to this destination" onPress={startNavigation} />
        </ScrollView>
      </>}

      {screen === 'outdoor' && selected && <>
        <Header title="Outdoor route" />
        <ScrollView contentContainerStyle={styles.content}>
          <RouteMap />
          <Text style={styles.destinationTitle}>Walk to {selected.buildingName}</Text>
          <Text style={styles.body}>Follow the campus path from your current location to the building entrance. This is a sample route until campus paths are surveyed.</Text>
          <View style={styles.infoCard}>
            <Info label="Next destination" value={`${selected.buildingName} entrance`} />
            <Info label="After arrival" value={`Proceed to ${selected.floorLabel}`} />
          </View>
          <Button label="I've reached the building" onPress={() => setScreen('floor')} />
        </ScrollView>
      </>}

      {screen === 'floor' && selected && <>
        <Header title="Floor confirmation" />
        <View style={styles.content}>
          <View style={styles.floorIcon}><Text style={styles.floorIconText}>⇧</Text></View>
          <Text style={styles.destinationTitle}>Go to {selected.floorLabel}</Text>
          <Text style={styles.body}>Take the stairs or elevator to the destination floor in {selected.buildingName}.</Text>
          <View style={styles.infoCard}>
            <Text style={styles.infoLabel}>Confirm your current floor</Text>
            <Text style={styles.floorBig}>{selected.floorLabel}</Text>
            <Text style={styles.body}>Are you now on this floor?</Text>
          </View>
          <Button label={`Yes, I'm on ${selected.floorLabel}`} onPress={() => { setFloorConfirmed(true); setScreen('indoor'); }} />
          <Button label="Not yet — stay on this step" secondary onPress={() => setFloorConfirmed(false)} />
        </View>
      </>}

      {screen === 'indoor' && selected && <>
        <Header title="Indoor route" />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.floorPlan}>
            <Text style={styles.mapTitle}>{selected.buildingName} · {selected.floorLabel}</Text>
            <View style={styles.corridor}><Text style={styles.corridorText}>CORRIDOR</Text></View>
            <View style={styles.roomRow}>
              <View style={styles.room}><Text style={styles.roomText}>Room 201</Text></View>
              <View style={[styles.room, styles.targetRoom]}><Text style={[styles.roomText, { color: COLORS.blue }]}>{selected.name}</Text></View>
              <View style={styles.room}><Text style={styles.roomText}>Room 203</Text></View>
            </View>
            <View style={styles.routeLine}><Text style={styles.routeLineText}>STAIRS ──────── ➜ DESTINATION</Text></View>
          </View>
          <Text style={styles.destinationTitle}>Follow the indoor route</Text>
          <Text style={styles.body}>Follow the highlighted corridor route to the destination entrance. This sample layout will be replaced with the surveyed floor plan and calculated route.</Text>
          <Button label="I've reached the destination" onPress={() => setScreen('arrived')} />
        </ScrollView>
      </>}

      {screen === 'arrived' && selected && <>
        <Header title="Destination reached" back={false} />
        <View style={[styles.content, { alignItems: 'center', justifyContent: 'center', flex: 1 }]}>
          <Text style={styles.successMark}>✓</Text>
          <Text style={styles.destinationTitle}>You've arrived!</Text>
          <Text style={styles.body}>{selected.name} · {selected.buildingName} · {selected.floorLabel}</Text>
          <Button label="Back to campus map" onPress={() => { setSelected(null); setQuery(''); setScreen('home'); }} />
        </View>
      </>}
    </SafeAreaView>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>;
}

function RouteMap() {
  return <View style={styles.routeMap}>
    <View style={styles.routeRoadHorizontal} />
    <View style={styles.routeRoadVertical} />
    <View style={styles.routeStart}><Text style={styles.routePinText}>YOU</Text></View>
    <View style={styles.routeEnd}><Text style={styles.routePinText}>BLDG</Text></View>
    <View style={styles.routePath} />
  </View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: COLORS.bg },
  homeTop: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 12 },
  brand: { fontSize: 29, fontWeight: '800', color: COLORS.navy },
  subtitle: { color: COLORS.muted, fontSize: 14, marginTop: 4 },
  content: { padding: 20, paddingBottom: 36, gap: 16 },
  mapCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 14, borderWidth: 1, borderColor: COLORS.border },
  mapTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  mapHint: { color: COLORS.muted, fontSize: 12, marginTop: 3 },
  mapCanvas: { height: 210, backgroundColor: '#E9F2E8', borderRadius: 14, marginTop: 12, overflow: 'hidden', position: 'relative' },
  road: { position: 'absolute', left: 0, width: '100%', height: 9, backgroundColor: '#FFFFFF' },
  building: { position: 'absolute', backgroundColor: '#CBD5E1', borderWidth: 1, borderColor: '#94A3B8', padding: 10, borderRadius: 7 },
  buildingText: { color: COLORS.text, fontSize: 11, fontWeight: '700' },
  userDot: { position: 'absolute', left: '43%', top: '43%', width: 24, height: 24, borderRadius: 12, backgroundColor: '#2563EB33', alignItems: 'center', justifyContent: 'center' },
  userDotInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.blue, borderWidth: 2, borderColor: '#FFFFFF' },
  mapFootnote: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 9 },
  sectionTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 4 },
  search: { backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 15, paddingVertical: 13, color: COLORS.text, fontSize: 15 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: COLORS.border, padding: 13 },
  resultIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.pale, alignItems: 'center', justifyContent: 'center' },
  resultIconText: { color: COLORS.blue, fontWeight: '800', fontSize: 18 },
  resultName: { color: COLORS.text, fontWeight: '700', fontSize: 15 },
  resultMeta: { color: COLORS.muted, fontSize: 12, marginTop: 3 },
  chevron: { color: COLORS.muted, fontSize: 26 },
  muted: { color: COLORS.muted, fontSize: 13 },
  header: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: '#FFFFFF' },
  back: { color: COLORS.blue, fontWeight: '700', marginBottom: 8 },
  headerTitle: { color: COLORS.text, fontWeight: '800', fontSize: 20 },
  detailIcon: { width: 68, height: 68, borderRadius: 20, backgroundColor: COLORS.pale, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  detailIconText: { color: COLORS.blue, fontSize: 38 },
  destinationTitle: { color: COLORS.text, fontWeight: '800', fontSize: 23, textAlign: 'center', marginTop: 4 },
  infoCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 12, marginVertical: 6 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 14 },
  infoLabel: { color: COLORS.muted, fontSize: 13 },
  infoValue: { color: COLORS.text, fontWeight: '700', fontSize: 13, flexShrink: 1, textAlign: 'right' },
  button: { backgroundColor: COLORS.blue, paddingVertical: 15, paddingHorizontal: 18, borderRadius: 13, alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  secondaryButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: COLORS.border },
  secondaryButtonText: { color: COLORS.text },
  body: { color: COLORS.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  routeMap: { height: 230, backgroundColor: '#EAF1E9', borderRadius: 18, overflow: 'hidden', position: 'relative', borderWidth: 1, borderColor: COLORS.border },
  routeRoadHorizontal: { position: 'absolute', top: '50%', height: 24, width: '100%', backgroundColor: '#FFFFFF' },
  routeRoadVertical: { position: 'absolute', left: '48%', width: 24, height: '100%', backgroundColor: '#FFFFFF' },
  routeStart: { position: 'absolute', left: '15%', top: '65%', backgroundColor: COLORS.green, padding: 8, borderRadius: 9 },
  routeEnd: { position: 'absolute', right: '13%', top: '18%', backgroundColor: COLORS.blue, padding: 8, borderRadius: 9 },
  routePinText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  routePath: { position: 'absolute', width: '4%', height: '42%', left: '48%', top: '24%', borderLeftWidth: 4, borderColor: COLORS.blue, borderStyle: 'dashed' },
  floorIcon: { width: 72, height: 72, borderRadius: 22, backgroundColor: COLORS.pale, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 24 },
  floorIconText: { color: COLORS.blue, fontSize: 40, fontWeight: '700' },
  floorBig: { color: COLORS.blue, fontWeight: '900', fontSize: 28, textAlign: 'center', marginVertical: 8 },
  floorPlan: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 15, borderWidth: 1, borderColor: COLORS.border },
  corridor: { marginTop: 16, height: 58, backgroundColor: '#DBEAFE', borderTopWidth: 2, borderBottomWidth: 2, borderColor: '#93C5FD', alignItems: 'center', justifyContent: 'center' },
  corridorText: { color: COLORS.blue, fontSize: 11, fontWeight: '900', letterSpacing: 2 },
  roomRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  room: { flex: 1, height: 70, borderWidth: 1, borderColor: COLORS.border, borderRadius: 7, justifyContent: 'center', alignItems: 'center', padding: 4 },
  targetRoom: { backgroundColor: COLORS.pale, borderColor: COLORS.blue, borderWidth: 2 },
  roomText: { color: COLORS.text, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  routeLine: { marginTop: 16, padding: 12, backgroundColor: '#F1F5F9', borderRadius: 8, alignItems: 'center' },
  routeLineText: { color: COLORS.blue, fontSize: 11, fontWeight: '800' },
  successMark: { fontSize: 54, color: COLORS.green, fontWeight: '900' },
});
