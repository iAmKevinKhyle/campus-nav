
export type Facility = {
  id: string;
  name: string;
  category: string;
  buildingId: string;
  buildingName: string;
  floorNumber: number;
  floorLabel: string;
  roomLabel: string;
  destinationNodeId: string;
};

export type CampusPlace = {
  id: string;
  name: string;
  category: string;
  description?: string;
  destinationNodeId: string;
};

export type BuildingFloor = {
  id: string;
  buildingId: string;
  floorNumber: number;
  floorLabel: string;
  floorPlanAsset: string | null;
};

export type OutdoorNode = {
  id: string;
  label: string;
  kind: 'gate' | 'junction' | 'building-entrance' | 'landmark';
  latitude: number | null;
  longitude: number | null;
};

export type OutdoorEdge = {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  distanceMeters: number;
  pathType: 'sidewalk' | 'pathway' | 'dirt-pathway' | 'road' | 'dirt-road';
};

export type IndoorNode = {
  id: string;
  buildingId: string;
  floorNumber: number;
  kind: 'entrance' | 'corridor' | 'junction' | 'stairs' | 'elevator' | 'room-door';
  label: string;
  x: number;
  y: number;
};

export type IndoorEdge = {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  distanceMeters: number;
  accessible: boolean;
};
