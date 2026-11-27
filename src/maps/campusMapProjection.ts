import { wgs84ToOutdoorMapCoordinate } from '../navigation/outdoorRouting';
import type { OutdoorMapCoordinate } from '../navigation/outdoorRouting';

type GeoJsonPoint = {
  type: 'Point';
  coordinates: [number, number];
};

type GeoJsonLineString = {
  type: 'LineString';
  coordinates: [number, number][];
};

type GeoJsonPolygon = {
  type: 'Polygon';
  coordinates: [number, number][][];
};

export type GeoJsonFeatureCollection = {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    geometry: GeoJsonPoint | GeoJsonLineString | GeoJsonPolygon;
    properties: {
      id: string;
      name: string;
      category: string;
      path_type?: string;
      accessible?: boolean;
      building_id?: string;
    };
  }[];
};

export type ProjectedCampusFeature = {
  id: string;
  name: string;
  category: string;
  pathType?: string;
  accessible?: boolean;
  buildingId?: string;
  geometry:
    | { type: 'Point'; coordinates: OutdoorMapCoordinate }
    | { type: 'LineString'; coordinates: OutdoorMapCoordinate[] }
    | { type: 'Polygon'; coordinates: OutdoorMapCoordinate[][] };
};

export type CampusMapBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

export function projectCampusMapFeatureCollection(
  featureCollection: GeoJsonFeatureCollection
): {
  features: ProjectedCampusFeature[];
  bounds: CampusMapBounds;
} {
  const features = featureCollection.features
    .filter(feature =>
      feature.properties.id !== 'guard-house'
      && feature.properties.id !== 'back-stage'
      && (
        feature.properties.category === 'building'
        || feature.properties.category === 'pathway'
        || feature.properties.category === 'landmark'
        || feature.properties.category === 'entrance'
      )
    )
    .map(feature => {
      const { geometry, properties } = feature;

      const projectedGeometry: ProjectedCampusFeature['geometry'] =
        geometry.type === 'Point'
          ? {
            type: 'Point',
            coordinates: wgs84ToOutdoorMapCoordinate(geometry.coordinates),
          }
          : geometry.type === 'LineString'
            ? {
              type: 'LineString',
              coordinates: geometry.coordinates.map(
                wgs84ToOutdoorMapCoordinate
              ),
            }
            : {
              type: 'Polygon',
              coordinates: geometry.coordinates.map(ring =>
                ring.map(wgs84ToOutdoorMapCoordinate)
              ),
            };

      return {
        id: properties.id,
        name: properties.name,
        category: properties.category,
        pathType: properties.path_type,
        accessible: properties.accessible,
        buildingId: properties.building_id,
        geometry: projectedGeometry,
      };
    });

  const featureCoordinates = features.flatMap(feature => {
    if (feature.geometry.type === 'Point') {
      return [feature.geometry.coordinates];
    }
    if (feature.geometry.type === 'LineString') {
      return feature.geometry.coordinates;
    }
    return feature.geometry.coordinates.flat();
  });

  if (featureCoordinates.length === 0) {
    throw new Error('The local campus map contains no renderable features.');
  }

  const coordinateXs = featureCoordinates.map(coordinate => coordinate[0]);
  const coordinateYs = featureCoordinates.map(coordinate => coordinate[1]);
  const mapPaddingMeters = 30;

  return {
    features,
    bounds: {
      minX: Math.min(...coordinateXs) - mapPaddingMeters,
      maxX: Math.max(...coordinateXs) + mapPaddingMeters,
      minY: Math.min(...coordinateYs) - mapPaddingMeters,
      maxY: Math.max(...coordinateYs) + mapPaddingMeters,
    },
  };
}

export function toCampusMapViewportPoint(
  coordinate: OutdoorMapCoordinate,
  bounds: CampusMapBounds
): OutdoorMapCoordinate {
  return [
    coordinate[0] - bounds.minX,
    bounds.maxY - coordinate[1],
  ];
}
