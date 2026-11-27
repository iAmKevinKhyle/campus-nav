import campusMapJson from '../../assets/maps/campus-map.geojson';
import {
  projectCampusMapFeatureCollection,
} from './campusMapProjection';
import type { GeoJsonFeatureCollection } from './campusMapProjection';

const projectedCampusMap = projectCampusMapFeatureCollection(
  campusMapJson as unknown as GeoJsonFeatureCollection
);

export const CAMPUS_MAP_FEATURES = projectedCampusMap.features;
export const CAMPUS_MAP_BOUNDS = projectedCampusMap.bounds;

export { toCampusMapViewportPoint } from './campusMapProjection';
export type { ProjectedCampusFeature } from './campusMapProjection';
