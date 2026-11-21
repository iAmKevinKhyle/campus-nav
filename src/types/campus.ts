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
