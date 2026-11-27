import type { ImageSourcePropType } from 'react-native';
import type { Facility } from '../types/campus';

export type Building = {
  id: string;
  name: string;
};

export type FloorPlanAsset = {
  id: string;
  source: ImageSourcePropType;
  width: number;
  height: number;
  assetPath: string;
};

export type Floor = {
  id: string;
  buildingId: string;
  floorNumber: number;
  floorLabel: string;
  plan: FloorPlanAsset | null;
};

export type RoomHighlightRegion = {
  polygon: { x: number; y: number }[];
  status: 'verified' | 'needs-verification';
};

export type Room = {
  id: string;
  roomNumber: string;
  name: string;
  buildingId: string;
  floorNumber: number;
  floorLabel: string;
  floorPlanAsset: FloorPlanAsset | null;
  highlightRegion: RoomHighlightRegion | null;
};

export const BUILDINGS: Building[] = [
  { id: 'building-1', name: 'Building 1' },
  { id: 'building-2', name: 'Building 2' },
  { id: 'building-3', name: 'Building 3' },
  { id: 'hostel', name: 'CvSU Hostel' },
];

const FLOOR_PLAN_ASSETS: Record<string, FloorPlanAsset> = {
  'building-1-floor-0': {
    id: 'building-1-floor-0',
    source: require('../../assets/floor-plans/building-1/building-1-floor-1.png'),
    width: 1448,
    height: 1086,
    assetPath: 'assets/floor-plans/building-1/building-1-floor-1.png',
  },
  'building-1-floor-2': {
    id: 'building-1-floor-2',
    source: require('../../assets/floor-plans/building-1/building-1-floor-2.jpeg'),
    width: 1468,
    height: 720,
    assetPath: 'assets/floor-plans/building-1/building-1-floor-2.jpeg',
  },
  'building-2-floor-0': {
    id: 'building-2-floor-0',
    source: require('../../assets/floor-plans/building-2/building-2-floor-1.jpeg'),
    width: 1376,
    height: 768,
    assetPath: 'assets/floor-plans/building-2/building-2-floor-1.jpeg',
  },
  'building-2-floor-2': {
    id: 'building-2-floor-2',
    source: require('../../assets/floor-plans/building-2/building-2-floor-2.jpeg'),
    width: 1376,
    height: 768,
    assetPath: 'assets/floor-plans/building-2/building-2-floor-2.jpeg',
  },
  'building-3-floor-0': {
    id: 'building-3-floor-0',
    source: require('../../assets/floor-plans/building-3/building-3-floor-1.jpeg'),
    width: 1376,
    height: 768,
    assetPath: 'assets/floor-plans/building-3/building-3-floor-1.jpeg',
  },
  'building-3-floor-2': {
    id: 'building-3-floor-2',
    source: require('../../assets/floor-plans/building-3/building-3-floor-2.jpeg'),
    width: 1376,
    height: 768,
    assetPath: 'assets/floor-plans/building-3/building-3-floor-2.jpeg',
  },
  'building-3-floor-3': {
    id: 'building-3-floor-3',
    source: require('../../assets/floor-plans/building-3/building-3-floor-3.jpeg'),
    width: 1200,
    height: 896,
    assetPath: 'assets/floor-plans/building-3/building-3-floor-3.jpeg',
  },
  'building-3-floor-4': {
    id: 'building-3-floor-4',
    source: require('../../assets/floor-plans/building-3/building-3-floor-4.jpeg'),
    width: 1200,
    height: 896,
    assetPath: 'assets/floor-plans/building-3/building-3-floor-4.jpeg',
  },
  'building-3-floor-5': {
    id: 'building-3-floor-5',
    source: require('../../assets/floor-plans/building-3/building-3-floor-5.jpeg'),
    width: 1195,
    height: 896,
    assetPath: 'assets/floor-plans/building-3/building-3-floor-5.jpeg',
  },
  'hostel-floor-0': {
    id: 'hostel-floor-0',
    source: require('../../assets/floor-plans/cvsu-hostel/hostel-floor-1.jpeg'),
    width: 1376,
    height: 768,
    assetPath: 'assets/floor-plans/cvsu-hostel/hostel-floor-1.jpeg',
  },
  'hostel-floor-2': {
    id: 'hostel-floor-2',
    source: require('../../assets/floor-plans/cvsu-hostel/hostel-floor-2.jpeg'),
    width: 1376,
    height: 768,
    assetPath: 'assets/floor-plans/cvsu-hostel/hostel-floor-2.jpeg',
  },
};

export const FLOORS: Floor[] = [
  { id: 'building-1-floor-0', buildingId: 'building-1', floorNumber: 0, floorLabel: 'Ground Floor', plan: FLOOR_PLAN_ASSETS['building-1-floor-0'] },
  { id: 'building-1-floor-2', buildingId: 'building-1', floorNumber: 2, floorLabel: 'Second Floor', plan: FLOOR_PLAN_ASSETS['building-1-floor-2'] },
  { id: 'building-2-floor-0', buildingId: 'building-2', floorNumber: 0, floorLabel: 'Ground Floor', plan: FLOOR_PLAN_ASSETS['building-2-floor-0'] },
  { id: 'building-2-floor-2', buildingId: 'building-2', floorNumber: 2, floorLabel: 'Second Floor', plan: FLOOR_PLAN_ASSETS['building-2-floor-2'] },
  { id: 'building-3-floor-0', buildingId: 'building-3', floorNumber: 0, floorLabel: 'Ground Floor', plan: FLOOR_PLAN_ASSETS['building-3-floor-0'] },
  { id: 'building-3-floor-2', buildingId: 'building-3', floorNumber: 2, floorLabel: 'Second Floor', plan: FLOOR_PLAN_ASSETS['building-3-floor-2'] },
  { id: 'building-3-floor-3', buildingId: 'building-3', floorNumber: 3, floorLabel: 'Third Floor', plan: FLOOR_PLAN_ASSETS['building-3-floor-3'] },
  { id: 'building-3-floor-4', buildingId: 'building-3', floorNumber: 4, floorLabel: 'Fourth Floor', plan: FLOOR_PLAN_ASSETS['building-3-floor-4'] },
  { id: 'building-3-floor-5', buildingId: 'building-3', floorNumber: 5, floorLabel: 'Fifth Floor', plan: FLOOR_PLAN_ASSETS['building-3-floor-5'] },
  { id: 'hostel-floor-0', buildingId: 'hostel', floorNumber: 0, floorLabel: 'Ground Floor', plan: FLOOR_PLAN_ASSETS['hostel-floor-0'] },
  { id: 'hostel-floor-2', buildingId: 'hostel', floorNumber: 2, floorLabel: 'Second Floor', plan: FLOOR_PLAN_ASSETS['hostel-floor-2'] },
];

const ROOM_HIGHLIGHTS: Record<string, RoomHighlightRegion> = {
  'b1-room-111': {
    status: 'verified',
    polygon: [
      { x: 0.062, y: 0.218 },
      { x: 0.234, y: 0.218 },
      { x: 0.234, y: 0.492 },
      { x: 0.062, y: 0.492 },
    ],
  },
  'b1-room-121': {
    status: 'verified',
    polygon: [
      { x: 0.096, y: 0.132 },
      { x: 0.263, y: 0.132 },
      { x: 0.263, y: 0.584 },
      { x: 0.096, y: 0.584 },
    ],
  },
  'b2-room-215': {
    status: 'verified',
    polygon: [
      { x: 0.775, y: 0.188 },
      { x: 0.856, y: 0.188 },
      { x: 0.856, y: 0.555 },
      { x: 0.775, y: 0.555 },
    ],
  },
  'b3-room-355': {
    status: 'verified',
    polygon: [
      { x: 0.402, y: 0.337 },
      { x: 0.484, y: 0.337 },
      { x: 0.484, y: 0.619 },
      { x: 0.402, y: 0.619 },
    ],
  },
};

export function getFloorPlan(
  buildingId: string,
  floorNumber: number
): Floor | null {
  return FLOORS.find(
    floor =>
      floor.buildingId === buildingId
      && floor.floorNumber === floorNumber
  ) ?? null;
}

export function getRoomGuidance(facility: Facility): Room {
  const floor = getFloorPlan(facility.buildingId, facility.floorNumber);

  return {
    id: facility.id,
    roomNumber: facility.roomLabel,
    name: facility.name,
    buildingId: facility.buildingId,
    floorNumber: facility.floorNumber,
    floorLabel: floor?.floorLabel ?? facility.floorLabel,
    floorPlanAsset: floor?.plan ?? null,
    highlightRegion: floor?.plan
      ? ROOM_HIGHLIGHTS[facility.id] ?? null
      : null,
  };
}
