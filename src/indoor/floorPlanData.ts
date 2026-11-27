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

type ConfiguredRoomHighlight = {
  floorId: string;
  roomNumber: string;
  name: string;
  visibleLabel?: string;
  region: RoomHighlightRegion;
};

const box = (
  left: number,
  top: number,
  right: number,
  bottom: number
): RoomHighlightRegion => ({
  status: 'verified',
  polygon: [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ],
});

const irregular = (
  points: { x: number; y: number }[]
): RoomHighlightRegion => ({
  status: 'verified',
  polygon: points,
});

// Coordinates are normalized to each original image's width and height.
export const ROOM_HIGHLIGHTS: Record<string, ConfiguredRoomHighlight> = {
  'b1-room-111': {
    floorId: 'building-1-floor-0',
    roomNumber: '111',
    name: 'TED Office',
    region: {
      status: 'verified',
      polygon: [
        { x: 0.062, y: 0.218 },
        { x: 0.234, y: 0.218 },
        { x: 0.234, y: 0.492 },
        { x: 0.062, y: 0.492 },
      ],
    },
  },
  'b1-room-112a': {
    floorId: 'building-1-floor-0',
    roomNumber: '112A',
    name: '',
    region: irregular([
      { x: 0.236, y: 0.214 },
      { x: 0.420, y: 0.214 },
      { x: 0.420, y: 0.381 },
      { x: 0.325, y: 0.381 },
      { x: 0.325, y: 0.493 },
      { x: 0.236, y: 0.493 },
    ]),
  },
  'b1-room-112b': {
    floorId: 'building-1-floor-0',
    roomNumber: '112B',
    name: '',
    region: box(0.325, 0.381, 0.420, 0.493),
  },
  'b1-room-113': {
    floorId: 'building-1-floor-0',
    roomNumber: '113',
    name: '',
    region: box(0.420, 0.214, 0.588, 0.493),
  },
  'b1-room-114': {
    floorId: 'building-1-floor-0',
    roomNumber: '114',
    name: '',
    region: box(0.588, 0.214, 0.767, 0.493),
  },
  'b1-room-115': {
    floorId: 'building-1-floor-0',
    roomNumber: '115',
    name: '',
    region: box(0.767, 0.214, 0.943, 0.493),
  },
  'b1-female-cr': {
    floorId: 'building-1-floor-0',
    roomNumber: '',
    name: 'Female CR',
    region: box(0.180, 0.539, 0.312, 0.714),
  },
  'b1-male-cr': {
    floorId: 'building-1-floor-0',
    roomNumber: '',
    name: 'Male CR',
    region: box(0.689, 0.539, 0.820, 0.714),
  },
  'b1-room-121': {
    floorId: 'building-1-floor-2',
    roomNumber: '121',
    name: '',
    region: {
      status: 'verified',
      polygon: [
        { x: 0.096, y: 0.132 },
        { x: 0.263, y: 0.132 },
        { x: 0.263, y: 0.584 },
        { x: 0.096, y: 0.584 },
      ],
    },
  },
  'b1-room-122': {
    floorId: 'building-1-floor-2',
    roomNumber: '122',
    name: '',
    region: box(0.264, 0.124, 0.433, 0.586),
  },
  'b1-room-123': {
    floorId: 'building-1-floor-2',
    roomNumber: '123',
    name: '',
    region: box(0.435, 0.124, 0.601, 0.586),
  },
  'b1-room-124': {
    floorId: 'building-1-floor-2',
    roomNumber: '124',
    name: '',
    region: box(0.602, 0.124, 0.773, 0.586),
  },
  'b1-room-125': {
    floorId: 'building-1-floor-2',
    roomNumber: '125',
    name: '',
    region: box(0.774, 0.124, 0.944, 0.586),
  },
  'b2-room-211a': {
    floorId: 'building-2-floor-0',
    roomNumber: '211A',
    name: 'Supply Office',
    region: box(0.081, 0.182, 0.175, 0.557),
  },
  'b2-room-211b': {
    floorId: 'building-2-floor-0',
    roomNumber: '211B',
    name: '',
    region: box(0.176, 0.182, 0.262, 0.557),
  },
  'b2-room-212': {
    floorId: 'building-2-floor-0',
    roomNumber: '212',
    name: '',
    region: box(0.262, 0.182, 0.430, 0.557),
  },
  'b2-room-214-left': {
    floorId: 'building-2-floor-0',
    roomNumber: '214',
    name: '',
    region: box(0.430, 0.182, 0.602, 0.557),
  },
  'b2-room-214-right': {
    floorId: 'building-2-floor-0',
    roomNumber: '214',
    name: '',
    region: box(0.602, 0.182, 0.775, 0.557),
  },
  'b2-room-215': {
    floorId: 'building-2-floor-0',
    roomNumber: '215',
    name: 'Clinic',
    region: {
      status: 'verified',
      polygon: [
        { x: 0.775, y: 0.188 },
        { x: 0.856, y: 0.188 },
        { x: 0.856, y: 0.555 },
        { x: 0.775, y: 0.555 },
      ],
    },
  },
  'b2-room-215c': {
    floorId: 'building-2-floor-0',
    roomNumber: '215C',
    name: 'Job Placements & Gender and Development Office',
    region: box(0.855, 0.182, 0.941, 0.362),
  },
  'b2-room-215b': {
    floorId: 'building-2-floor-0',
    roomNumber: '215B',
    name: 'Maintenance Room',
    region: box(0.855, 0.362, 0.941, 0.557),
  },
  'b2-female-cr': {
    floorId: 'building-2-floor-0',
    roomNumber: '',
    name: 'Female CR',
    region: box(0.204, 0.630, 0.312, 0.829),
  },
  'b2-male-cr': {
    floorId: 'building-2-floor-0',
    roomNumber: '',
    name: 'Male CR',
    region: box(0.715, 0.630, 0.822, 0.829),
  },
  'b2-room-221a': {
    floorId: 'building-2-floor-2',
    roomNumber: '221A',
    name: '',
    region: box(0.067, 0.171, 0.152, 0.559),
  },
  'b2-room-221b': {
    floorId: 'building-2-floor-2',
    roomNumber: '221B',
    name: '',
    region: box(0.152, 0.171, 0.240, 0.559),
  },
  'b2-room-222': {
    floorId: 'building-2-floor-2',
    roomNumber: '222',
    name: '',
    region: box(0.240, 0.171, 0.413, 0.559),
  },
  'b2-room-223': {
    floorId: 'building-2-floor-2',
    roomNumber: '223',
    name: '',
    region: box(0.413, 0.171, 0.581, 0.559),
  },
  'b2-room-224': {
    floorId: 'building-2-floor-2',
    roomNumber: '224',
    name: '',
    region: box(0.581, 0.171, 0.755, 0.559),
  },
  'b2-room-225': {
    floorId: 'building-2-floor-2',
    roomNumber: '225',
    name: '',
    region: box(0.755, 0.171, 0.935, 0.559),
  },
  'b3-admin-office': {
    floorId: 'building-3-floor-0',
    roomNumber: '',
    name: 'Admin',
    region: box(0.100, 0.272, 0.164, 0.624),
  },
  'b3-room-311b': {
    floorId: 'building-3-floor-0',
    roomNumber: '311B',
    name: 'Admin',
    region: box(0.164, 0.272, 0.263, 0.624),
  },
  'b3-room-312a': {
    floorId: 'building-3-floor-0',
    roomNumber: '312A',
    name: 'Admin',
    region: box(0.263, 0.272, 0.341, 0.624),
  },
  'b3-room-312b': {
    floorId: 'building-3-floor-0',
    roomNumber: '312B',
    name: 'OSAS',
    region: box(0.341, 0.272, 0.423, 0.624),
  },
  'b3-room-313': {
    floorId: 'building-3-floor-0',
    roomNumber: '313',
    name: 'AVR1',
    region: box(0.423, 0.272, 0.580, 0.624),
  },
  'b3-room-314': {
    floorId: 'building-3-floor-0',
    roomNumber: '314',
    name: 'AVR2',
    region: box(0.580, 0.272, 0.747, 0.624),
  },
  'b3-room-315': {
    floorId: 'building-3-floor-0',
    roomNumber: '315',
    name: 'HRM',
    region: box(0.747, 0.272, 0.923, 0.624),
  },
  'b3-female-cr': {
    floorId: 'building-3-floor-0',
    roomNumber: '',
    name: 'Female CR',
    region: box(0.201, 0.686, 0.312, 0.865),
  },
  'b3-male-cr': {
    floorId: 'building-3-floor-0',
    roomNumber: '',
    name: 'Male CR',
    region: box(0.694, 0.686, 0.806, 0.865),
  },
  'b3-server-room': {
    floorId: 'building-3-floor-2',
    roomNumber: '',
    name: 'Server Room',
    region: box(0.106, 0.356, 0.207, 0.396),
  },
  'b3-room-321': {
    floorId: 'building-3-floor-2',
    roomNumber: '321',
    name: 'DIT Office',
    region: box(0.106, 0.396, 0.260, 0.620),
  },
  'b3-room-322a': {
    floorId: 'building-3-floor-2',
    roomNumber: '322a',
    name: '',
    region: box(0.261, 0.356, 0.340, 0.620),
  },
  'b3-room-322b': {
    floorId: 'building-3-floor-2',
    roomNumber: '322b',
    name: '',
    region: box(0.341, 0.356, 0.421, 0.620),
  },
  'b3-room-323a': {
    floorId: 'building-3-floor-2',
    roomNumber: '323a',
    name: '',
    region: box(0.422, 0.356, 0.501, 0.620),
  },
  'b3-room-323b': {
    floorId: 'building-3-floor-2',
    roomNumber: '323b',
    name: '',
    region: box(0.502, 0.356, 0.579, 0.620),
  },
  'b3-room-324a': {
    floorId: 'building-3-floor-2',
    roomNumber: '324a',
    name: '',
    region: box(0.580, 0.356, 0.665, 0.620),
  },
  'b3-room-324b': {
    floorId: 'building-3-floor-2',
    roomNumber: '324b',
    name: 'Library',
    region: box(0.666, 0.356, 0.748, 0.620),
  },
  'b3-library': {
    floorId: 'building-3-floor-2',
    roomNumber: '325',
    name: 'Library',
    region: box(0.749, 0.356, 0.917, 0.620),
  },
  'b3-das-office': {
    floorId: 'building-3-floor-3',
    roomNumber: '',
    name: 'DAS Office',
    region: box(0.049, 0.288, 0.228, 0.583),
  },
  'b3-room-332a': {
    floorId: 'building-3-floor-3',
    roomNumber: '332a',
    name: '',
    region: box(0.228, 0.288, 0.318, 0.521),
  },
  'b3-room-332b': {
    floorId: 'building-3-floor-3',
    roomNumber: '332b',
    name: '',
    region: box(0.318, 0.288, 0.413, 0.521),
  },
  'b3-room-333a': {
    floorId: 'building-3-floor-3',
    roomNumber: '333a',
    name: '',
    region: box(0.413, 0.288, 0.503, 0.579),
  },
  'b3-room-334b-west': {
    floorId: 'building-3-floor-3',
    roomNumber: '334b',
    name: '',
    region: box(0.503, 0.288, 0.593, 0.579),
  },
  'b3-room-334a': {
    floorId: 'building-3-floor-3',
    roomNumber: '334a',
    name: '',
    region: box(0.593, 0.288, 0.691, 0.579),
  },
  'b3-room-334b-east': {
    floorId: 'building-3-floor-3',
    roomNumber: '334b',
    name: '',
    region: box(0.691, 0.288, 0.782, 0.579),
  },
  'b3-room-335': {
    floorId: 'building-3-floor-3',
    roomNumber: '335',
    name: '',
    region: box(0.784, 0.386, 0.873, 0.578),
  },
  'b3-male-cr-floor-3': {
    floorId: 'building-3-floor-3',
    roomNumber: '',
    name: 'Male CR',
    region: box(0.873, 0.302, 0.967, 0.385),
  },
  'b3-female-cr-floor-3': {
    floorId: 'building-3-floor-3',
    roomNumber: '',
    name: 'FM CR',
    region: box(0.873, 0.429, 0.937, 0.579),
  },
  'b3-room-341a': {
    floorId: 'building-3-floor-4',
    roomNumber: '341a',
    name: '',
    region: box(0.072, 0.301, 0.162, 0.580),
  },
  'b3-room-341b': {
    floorId: 'building-3-floor-4',
    roomNumber: '341b',
    name: '',
    region: box(0.163, 0.301, 0.249, 0.580),
  },
  'b3-room-342a': {
    floorId: 'building-3-floor-4',
    roomNumber: '342a',
    name: '',
    region: box(0.250, 0.301, 0.331, 0.580),
  },
  'b3-room-342b': {
    floorId: 'building-3-floor-4',
    roomNumber: '342b',
    name: '',
    region: box(0.332, 0.301, 0.417, 0.580),
  },
  'b3-room-343a': {
    floorId: 'building-3-floor-4',
    roomNumber: '343a',
    name: '',
    region: box(0.418, 0.301, 0.503, 0.580),
  },
  'b3-room-343b': {
    floorId: 'building-3-floor-4',
    roomNumber: '343b',
    name: '',
    region: box(0.503, 0.301, 0.588, 0.580),
  },
  'b3-dom-office': {
    floorId: 'building-3-floor-4',
    roomNumber: '',
    name: 'DOM office',
    region: box(0.588, 0.301, 0.759, 0.580),
  },
  'b3-csg': {
    floorId: 'building-3-floor-4',
    roomNumber: '',
    name: 'CSG',
    region: box(0.759, 0.301, 0.848, 0.580),
  },
  'b3-male-cr-floor-4': {
    floorId: 'building-3-floor-4',
    roomNumber: '',
    name: 'Male CR',
    region: box(0.848, 0.301, 0.936, 0.405),
  },
  'b3-female-cr-floor-4': {
    floorId: 'building-3-floor-4',
    roomNumber: '',
    name: 'FM CR',
    region: box(0.848, 0.408, 0.936, 0.580),
  },
  'b3-room-351': {
    floorId: 'building-3-floor-5',
    roomNumber: '351',
    name: '',
    region: box(0.062, 0.336, 0.147, 0.622),
  },
  'b3-room-352': {
    floorId: 'building-3-floor-5',
    roomNumber: '352',
    name: '',
    region: box(0.147, 0.336, 0.232, 0.622),
  },
  'b3-room-353': {
    floorId: 'building-3-floor-5',
    roomNumber: '353',
    name: '',
    region: box(0.232, 0.336, 0.320, 0.622),
  },
  'b3-room-354': {
    floorId: 'building-3-floor-5',
    roomNumber: '354',
    name: '',
    region: box(0.320, 0.336, 0.410, 0.622),
  },
  'b3-room-355': {
    floorId: 'building-3-floor-5',
    roomNumber: '355',
    name: '',
    region: {
      status: 'verified',
      polygon: [
        { x: 0.402, y: 0.337 },
        { x: 0.484, y: 0.337 },
        { x: 0.484, y: 0.619 },
        { x: 0.402, y: 0.619 },
      ],
    },
  },
  'b3-room-356': {
    floorId: 'building-3-floor-5',
    roomNumber: '356',
    name: '',
    region: box(0.500, 0.336, 0.591, 0.622),
  },
  'b3-room-357': {
    floorId: 'building-3-floor-5',
    roomNumber: '357',
    name: '',
    region: box(0.591, 0.336, 0.681, 0.622),
  },
  'b3-room-358': {
    floorId: 'building-3-floor-5',
    roomNumber: '358',
    name: '',
    region: box(0.681, 0.336, 0.771, 0.622),
  },
  'b3-room-359': {
    floorId: 'building-3-floor-5',
    roomNumber: '359',
    name: '',
    region: box(0.771, 0.336, 0.854, 0.622),
  },
  'hostel-function-room': {
    floorId: 'hostel-floor-0',
    roomNumber: '',
    name: 'Function Room',
    region: box(0.235, 0.073, 0.449, 0.667),
  },
  'hostel-laundry': {
    floorId: 'hostel-floor-0',
    roomNumber: '',
    name: 'Laundry / Stock Room',
    region: box(0.567, 0.073, 0.782, 0.241),
  },
  'hostel-food-beverage': {
    floorId: 'hostel-floor-0',
    roomNumber: '',
    name: 'Food and Beverage Room',
    region: box(0.567, 0.249, 0.782, 0.491),
  },
  'hostel-kitchen': {
    floorId: 'hostel-floor-0',
    roomNumber: '',
    name: 'Kitchen',
    region: box(0.567, 0.499, 0.782, 0.760),
  },
  'hostel-female-cr': {
    floorId: 'hostel-floor-0',
    roomNumber: '',
    name: 'Female CR',
    region: box(0.581, 0.760, 0.782, 0.836),
  },
  'hostel-male-cr': {
    floorId: 'hostel-floor-0',
    roomNumber: '',
    name: 'Male CR',
    region: box(0.602, 0.836, 0.782, 0.919),
  },
  'hostel-lobby': {
    floorId: 'hostel-floor-0',
    roomNumber: '',
    name: 'Hostel Lobby',
    region: box(0.352, 0.753, 0.602, 0.919),
  },
  'hostel-floor-2-room-left-1': {
    floorId: 'hostel-floor-2',
    roomNumber: '',
    name: '',
    visibleLabel: 'Room',
    region: box(0.313, 0.094, 0.458, 0.260),
  },
  'hostel-floor-2-room-left-2': {
    floorId: 'hostel-floor-2',
    roomNumber: '',
    name: '',
    visibleLabel: 'Room',
    region: box(0.313, 0.263, 0.458, 0.426),
  },
  'hostel-floor-2-room-left-3': {
    floorId: 'hostel-floor-2',
    roomNumber: '',
    name: '',
    visibleLabel: 'Room',
    region: box(0.313, 0.430, 0.458, 0.594),
  },
  'hostel-floor-2-room-left-4': {
    floorId: 'hostel-floor-2',
    roomNumber: '',
    name: '',
    visibleLabel: 'Room',
    region: box(0.313, 0.600, 0.458, 0.764),
  },
  'hostel-floor-2-room-right-1': {
    floorId: 'hostel-floor-2',
    roomNumber: '',
    name: '',
    visibleLabel: 'Room',
    region: box(0.565, 0.094, 0.710, 0.260),
  },
  'hostel-floor-2-room-right-2': {
    floorId: 'hostel-floor-2',
    roomNumber: '',
    name: '',
    visibleLabel: 'Room',
    region: box(0.565, 0.263, 0.710, 0.426),
  },
  'hostel-floor-2-room-right-3': {
    floorId: 'hostel-floor-2',
    roomNumber: '',
    name: '',
    visibleLabel: 'Room',
    region: box(0.565, 0.430, 0.710, 0.594),
  },
  'hostel-floor-2-room-right-4': {
    floorId: 'hostel-floor-2',
    roomNumber: '',
    name: '',
    visibleLabel: 'Room',
    region: box(0.565, 0.600, 0.710, 0.764),
  },
  'hostel-floor-2-room-1': {
    floorId: 'hostel-floor-2',
    roomNumber: 'Room 1',
    name: '',
    region: box(0.565, 0.766, 0.710, 0.926),
  },
};

export const ROOMS_NEEDING_VERIFICATION = [
  {
    floorId: 'building-2-floor-0',
    note: 'The unlabeled enclosure beside Rooms 215B and 215C has no legible room identity.',
  },
  {
    floorId: 'building-3-floor-5',
    note: 'The unlabeled service/restroom partitions to the right of Room 359 are not highlighted.',
  },
  {
    floorId: 'building-2-floor-0',
    note: 'The seeded Room 215D destination has no matching label or distinct room boundary on this plan.',
  },
  {
    floorId: 'building-3-floor-2',
    note: 'The seeded Store Room destination has no matching label or distinct room boundary on this plan.',
  },
];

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
      ? ROOM_HIGHLIGHTS[facility.id]?.region ?? null
      : null,
  };
}
