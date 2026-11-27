declare const require: {
  (id: string): { existsSync: (path: string) => boolean };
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
    {
      FLOORS,
      ROOM_HIGHLIGHTS,
      ROOMS_NEEDING_VERIFICATION,
      getFloorPlan,
      getRoomGuidance,
    },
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
  const unconfiguredRoom = getGuidance('b2-room-215d');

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
    !unconfiguredRoom.highlightRegion,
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
    Object.values(ROOM_HIGHLIGHTS).every(({ floorId, roomNumber, name, visibleLabel, region }) =>
      FLOORS.some(floor => floor.id === floorId && floor.plan)
      && Boolean(roomNumber || name || visibleLabel)
      && region.polygon.length >= 3
      && region.polygon.every(point =>
        Number.isFinite(point.x)
        && Number.isFinite(point.y)
        && point.x >= 0
        && point.x <= 1
        && point.y >= 0
        && point.y <= 1
      )
    ),
    'Every catalogued room must reference a floor and have a valid normalized polygon.'
  );
  assert(
    Object.values(ROOM_HIGHLIGHTS).every(({ floorId }) =>
      Boolean(getFloorPlan(
        FLOORS.find(floor => floor.id === floorId)?.buildingId ?? '',
        FLOORS.find(floor => floor.id === floorId)?.floorNumber ?? -1
      ))
    ),
    'Every configured room must refer to an existing floor.'
  );
  assert(
    FLOORS.every(floor =>
      Boolean(floor.plan && require('node:fs').existsSync(floor.plan.assetPath))
    ),
    'Every floor-plan asset reference must point to an existing local file.'
  );
  assert(
    ['b1-room-111', 'b1-room-121', 'b2-room-215', 'b3-room-355'].every(id =>
      ROOM_HIGHLIGHTS[id]?.region.status === 'verified'
    ),
    'All four existing verified room highlights must remain configured.'
  );
  assert(
    ROOMS_NEEDING_VERIFICATION.every(({ floorId }) =>
      FLOORS.some(floor => floor.id === floorId)
    ),
    'Every manual-verification note must refer to an existing floor.'
  );
  assert(
    sampleFacilities.every(facility => {
      const highlight = ROOM_HIGHLIGHTS[facility.id];
      if (!highlight) return true;
      return highlight.floorId === getFloorPlan(
        facility.buildingId,
        facility.floorNumber
      )?.id;
    }),
    'Configured seed destinations must use their actual building and floor.'
  );
  assert(
    getFloorPlan('unknown-building', 0) === null,
    'An unsupported building/floor must report a missing floor plan.'
  );
  assert(
    FLOORS.every(floor => floor.plan?.source),
    'Every configured floor must reference a local static image asset.'
  );

  const floorBreakdown = FLOORS.map(floor => {
    const count = Object.values(ROOM_HIGHLIGHTS)
      .filter(room => room.floorId === floor.id)
      .length;
    return `${floor.buildingId} ${floor.floorLabel}: ${count}`;
  }).join('; ');
  console.log(
    `PASS: ${Object.keys(ROOM_HIGHLIGHTS).length} room polygons; all floors/assets valid; verified highlights preserved; ${floorBreakdown}`
  );
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

void runFloorPlanTests();
