import { Facility } from '../types/campus';

// Fictional starter data. Replace after surveying CvSU Silang Campus.
export const sampleFacilities: Facility[] = [
  {
    id: 'facility-library',
    name: 'Library',
    category: 'Library',
    buildingId: 'building-3',
    buildingName: 'Building 3',
    floorNumber: 2,
    floorLabel: '2nd Floor',
    roomLabel: 'Library entrance',
    destinationNodeId: 'library-door-01',
  },
  {
    id: 'facility-registrar',
    name: 'Registrar Office',
    category: 'Office',
    buildingId: 'admin-building',
    buildingName: 'Administration Building',
    floorNumber: 1,
    floorLabel: '1st Floor',
    roomLabel: 'Office entrance',
    destinationNodeId: 'registrar-door-01',
  },
  {
    id: 'facility-lab',
    name: 'Computer Laboratory',
    category: 'Laboratory',
    buildingId: 'building-3',
    buildingName: 'Building 3',
    floorNumber: 2,
    floorLabel: '2nd Floor',
    roomLabel: 'Room 203',
    destinationNodeId: 'computer-lab-door-01',
  },
];
