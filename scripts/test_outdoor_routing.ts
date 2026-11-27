import {
  calculateOutdoorRoute,
  listMappedOutdoorDestinations,
} from '../src/navigation/outdoorRouting';

// Use a known point from the campus graph: Campus Gate.
// This is a test coordinate, not the phone's live GPS.
const gate = {
  latitude: 14.2409216,
  longitude: 120.9787127,
  accuracy: 5,
};

console.log('=== OUTDOOR ROUTING TEST ===');
console.log('Available destinations:', listMappedOutdoorDestinations().length);

const destinations = [
  'entrance-building-1-b',
  'entrance-building-2-b',
  'entrance-building-3-b',
  'entrance-gym-a',
  'entrance-hostel',
  'entrance-canteen-open',
  'cvsu-circle',
];

for (const destinationId of destinations) {
  try {
    const route = calculateOutdoorRoute(gate, destinationId);

    console.log(`\nPASS: ${route.destinationName}`);
    console.log(`Distance: ${route.distanceMeters.toFixed(2)} m`);
    console.log(
      `GPS snap distance: ${route.startSnapDistanceMeters.toFixed(2)} m`
    );
    console.log(`Edges: ${route.edgeIds.length}`);
    console.log(`Coordinates: ${route.coordinates.length}`);
  } catch (error) {
    console.error(
      `FAIL: ${destinationId}`,
      error instanceof Error ? error.message : error
    );
  }
}
