declare const require: {
  extensions: Record<
    string,
    (module: { exports: unknown }, filename: string) => void
  >;
};

const mockLocalImage = (module: { exports: unknown }) => {
  module.exports = 1;
};
require.extensions['.png'] = mockLocalImage;
require.extensions['.jpeg'] = mockLocalImage;

async function runFloorPlanTests() {
  const [
    { sampleFacilities },
    { FLOORS, getFloorPlan, getRoomGuidance },
  ] = await Promise.all([
    import('../src/data/seed'),
    import('../src/indoor/floorPlanData'),
  ]);
  const facilityById = new Map(
    sampleFacilities.map(facility => [facility.id, facility])
  );
  const getGuidance = (id: string) => {
    const facility = facilityById.get(id);
    if (!facility) throw new Error(`Missing test facility ${id}`);
    return getRoomGuidance(facility);
  };

  const room111 = getGuidance('b1-room-111');
  const room121 = getGuidance('b1-room-121');
  const room215 = getGuidance('b2-room-215');
  const room355 = getGuidance('b3-room-355');
  const missingPlanFacility = facilityById.get('b1-room-111');
  if (!missingPlanFacility) throw new Error('Missing Building 1 Room 111 test data.');
  const missingPlan = getRoomGuidance({
    ...missingPlanFacility,
    buildingId: 'unmapped-building',
  });

  assert(
    Boolean(room111.floorLabel === 'Ground Floor'
      && room111.floorPlanAsset?.assetPath.endsWith('building-1-floor-1.png')
      && room111.highlightRegion?.status === 'verified'),
    'Building 1 Room 111 must resolve to its ground plan and highlight.'
  );
  assert(
    Boolean(room121.floorLabel === 'Second Floor'
      && room121.floorPlanAsset?.assetPath.endsWith('building-1-floor-2.jpeg')
      && room121.highlightRegion?.status === 'verified'),
    'Building 1 Room 121 must resolve to its second-floor plan and highlight.'
  );
  assert(
    Boolean(room215.floorPlanAsset?.assetPath.endsWith('building-2-floor-1.jpeg')
      && room215.highlightRegion?.status === 'verified'),
    'A Building 2 room destination must resolve to its matching floor plan.'
  );
  assert(
    Boolean(room355.floorLabel === 'Fifth Floor'
      && room355.floorPlanAsset?.assetPath.endsWith('building-3-floor-5.jpeg')
      && room355.highlightRegion?.status === 'verified'),
    'Building 3 Room 355 must resolve to its fifth-floor plan and highlight.'
  );
  assert(
    !getGuidance('b1-room-112b').highlightRegion,
    'Rooms without configured boundaries must not receive a highlight.'
  );
  assert(
    missingPlan.floorPlanAsset === null
      && missingPlan.highlightRegion === null,
    'A missing floor-plan image must not display a room highlight.'
  );
  assert(
    [room111, room121, room215, room355].every(room =>
      room.highlightRegion !== null
      && room.highlightRegion.polygon.length >= 3
      && room.highlightRegion.polygon.every(point =>
        point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1
      )
    ),
    'Configured highlight polygons must use valid normalized coordinates.'
  );
  assert(
    getFloorPlan('unknown-building', 0) === null,
    'An unsupported building/floor must report a missing floor plan.'
  );
  assert(
    FLOORS.every(floor => floor.plan?.source),
    'Every configured floor must reference a local static image asset.'
  );

  console.log(
    'PASS: Building 1 Rooms 111/121, Building 2 Room 215, Building 3 Room 355, and missing-data behavior'
  );
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

void runFloorPlanTests();
