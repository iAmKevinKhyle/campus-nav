import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  G,
  Path,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

import type { CurrentCoordinates } from '../location/location';
import type { NavigationLocationSource } from '../location/navigationLocationResolver';
import {
  CAMPUS_MAP_BOUNDS,
  CAMPUS_MAP_FEATURES,
} from '../maps/campusMapData';
import { toCampusMapViewportPoint as toViewportPoint } from '../maps/campusMapProjection';
import { wgs84ToOutdoorMapCoordinate } from '../navigation/outdoorRouting';
import type { OutdoorMapCoordinate, OutdoorRoute } from '../navigation/outdoorRouting';

type CampusMapViewProps = {
  route: OutdoorRoute | null;
  currentPosition: CurrentCoordinates | null;
  destinationName?: string;
  locationSource: NavigationLocationSource | null;
};

const viewBoxWidth = CAMPUS_MAP_BOUNDS.maxX - CAMPUS_MAP_BOUNDS.minX;
const viewBoxHeight = CAMPUS_MAP_BOUNDS.maxY - CAMPUS_MAP_BOUNDS.minY;

function toCampusMapViewportPoint(
  coordinate: OutdoorMapCoordinate
): OutdoorMapCoordinate {
  return toViewportPoint(coordinate, CAMPUS_MAP_BOUNDS);
}

function mapPoint(coordinate: OutdoorMapCoordinate): string {
  const [x, y] = toCampusMapViewportPoint(coordinate);
  return `${x},${y}`;
}

function polygonPath(rings: OutdoorMapCoordinate[][]): string {
  return rings
    .map(ring => {
      const points = ring.map(toCampusMapViewportPoint);
      if (points.length === 0) return '';

      const [first, ...rest] = points;
      return `M ${first[0]} ${first[1]} ${
        rest.map(point => `L ${point[0]} ${point[1]}`).join(' ')
      } Z`;
    })
    .join(' ');
}

function pointLabelVisible(
  featureId: string,
  category: string,
  buildingId: string | undefined,
  destinationFeatureId: string | undefined
): boolean {
  return category === 'landmark'
    || featureId === 'campus-gate'
    || buildingId === 'back-stage'
    || featureId === destinationFeatureId;
}

export default function CampusMapView({
  route,
  currentPosition,
  destinationName,
  locationSource,
}: CampusMapViewProps) {
  const currentMapPosition = currentPosition
    ? wgs84ToOutdoorMapCoordinate([
      currentPosition.longitude,
      currentPosition.latitude,
    ])
    : null;

  const routeCoordinates = route?.coordinates ?? [];
  const routePoints = routeCoordinates.map(mapPoint).join(' ');
  const routeStart = routeCoordinates[0]
    ? toCampusMapViewportPoint(routeCoordinates[0])
    : null;
  const routeEnd = routeCoordinates.length > 0
    ? toCampusMapViewportPoint(routeCoordinates[routeCoordinates.length - 1])
    : null;
  const sourceLabel = locationSource === 'simulator'
    ? 'SIMULATOR'
    : locationSource === 'gps'
      ? 'REAL GPS'
      : 'NO LOCATION';

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleColumn}>
          <Text style={styles.title}>CvSU Silang Campus</Text>
          <Text style={styles.subtitle}>Mapped campus features · UTM Zone 51N</Text>
        </View>
        <Text
          style={[
            styles.sourceBadge,
            locationSource === 'simulator'
              ? styles.simulatorBadge
              : styles.gpsBadge,
          ]}
        >
          {sourceLabel}
        </Text>
      </View>

      {destinationName && (
        <Text style={styles.destination}>
          Destination: {destinationName}
        </Text>
      )}

      <Svg
        width="100%"
        height={270}
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        preserveAspectRatio="xMidYMid meet"
        accessibilityLabel="Vector map of CvSU Silang Campus"
      >
        <Rect
          x={0}
          y={0}
          width={viewBoxWidth}
          height={viewBoxHeight}
          fill="#F0F6ED"
        />

        {CAMPUS_MAP_FEATURES
          .filter(feature =>
            feature.category === 'building'
            && feature.geometry.type === 'Polygon'
          )
          .map(feature => {
            if (feature.geometry.type !== 'Polygon') return null;

            const labelPoint = feature.geometry.coordinates[0]
              ?.slice(0, -1)
              .reduce(
                (sum, point) => [sum[0] + point[0], sum[1] + point[1]],
                [0, 0] as OutdoorMapCoordinate
              );
            const labelCount =
              (feature.geometry.coordinates[0]?.length ?? 1) - 1;
            const labelPosition = labelPoint && labelCount > 0
              ? toCampusMapViewportPoint([
                labelPoint[0] / labelCount,
                labelPoint[1] / labelCount,
              ])
              : null;

            return (
              <G key={feature.id}>
                <Path
                  d={polygonPath(feature.geometry.coordinates)}
                  fill="#CFD9E1"
                  fillOpacity={0.88}
                  fillRule="evenodd"
                  stroke="#64748B"
                  strokeWidth={0.9}
                />
                {labelPosition && (
                  <SvgText
                    x={labelPosition[0]}
                    y={labelPosition[1]}
                    fill="#233044"
                    fontSize={4.5}
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    {feature.name}
                  </SvgText>
                )}
              </G>
            );
          })}

        {CAMPUS_MAP_FEATURES
          .filter(feature =>
            feature.category === 'pathway'
            && feature.geometry.type === 'LineString'
          )
          .map(feature => {
            if (feature.geometry.type !== 'LineString') return null;

            const points = feature.geometry.coordinates
              .map(mapPoint)
              .join(' ');
            const isDirtPath = feature.pathType?.includes('dirt') ?? false;

            return (
              <Polyline
                key={feature.id}
                points={points}
                fill="none"
                stroke={isDirtPath ? '#A8793E' : '#829A8B'}
                strokeWidth={isDirtPath ? 1.8 : 2}
                strokeDasharray={isDirtPath ? '2.5 1.7' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

        {CAMPUS_MAP_FEATURES
          .filter(feature =>
            (feature.category === 'landmark' || feature.category === 'entrance')
            && feature.geometry.type === 'Point'
          )
          .map(feature => {
            if (feature.geometry.type !== 'Point') return null;

            const [x, y] = toCampusMapViewportPoint(
              feature.geometry.coordinates
            );
            const isEntrance = feature.category === 'entrance';
            const isRouteDestination =
              route?.destinationFeatureId === feature.id;
            const showLabel = pointLabelVisible(
              feature.id,
              feature.category,
              feature.buildingId,
              route?.destinationFeatureId
            );

            return (
              <G key={feature.id}>
                {isEntrance ? (
                  <Rect
                    x={x - 2}
                    y={y - 2}
                    width={4}
                    height={4}
                    rx={0.5}
                    fill={isRouteDestination ? '#C026D3' : '#E99B27'}
                    stroke="#FFFFFF"
                    strokeWidth={0.8}
                  />
                ) : (
                  <Circle
                    cx={x}
                    cy={y}
                    r={isRouteDestination ? 3.1 : 2.2}
                    fill={isRouteDestination ? '#C026D3' : '#2563A6'}
                    stroke="#FFFFFF"
                    strokeWidth={0.8}
                  />
                )}
                {showLabel && (
                  <SvgText
                    x={x + 3}
                    y={y - 2}
                    fill="#263238"
                    fontSize={4.1}
                    fontWeight="600"
                  >
                    {feature.name}
                  </SvgText>
                )}
              </G>
            );
          })}

        {routePoints.length > 0 && (
          <>
            <Polyline
              points={routePoints}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Polyline
              points={routePoints}
              fill="none"
              stroke="#E4472E"
              strokeWidth={2.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {routeStart && (
          <G>
            <Circle
              cx={routeStart[0]}
              cy={routeStart[1]}
              r={3.1}
              fill="#16834A"
              stroke="#FFFFFF"
              strokeWidth={1}
            />
            <SvgText
              x={routeStart[0]}
              y={routeStart[1] + 1.5}
              fill="#FFFFFF"
              fontSize={3.4}
              fontWeight="800"
              textAnchor="middle"
            >
              S
            </SvgText>
          </G>
        )}

        {routeEnd && (
          <G>
            <Circle
              cx={routeEnd[0]}
              cy={routeEnd[1]}
              r={3.1}
              fill="#C026D3"
              stroke="#FFFFFF"
              strokeWidth={1}
            />
            <SvgText
              x={routeEnd[0]}
              y={routeEnd[1] + 1.5}
              fill="#FFFFFF"
              fontSize={3.4}
              fontWeight="800"
              textAnchor="middle"
            >
              D
            </SvgText>
          </G>
        )}

        {currentMapPosition && (
          <G>
            <Circle
              cx={toCampusMapViewportPoint(currentMapPosition)[0]}
              cy={toCampusMapViewportPoint(currentMapPosition)[1]}
              r={4.4}
              fill="#2563EB"
              fillOpacity={0.22}
              stroke="#2563EB"
              strokeWidth={1.3}
            />
            <Circle
              cx={toCampusMapViewportPoint(currentMapPosition)[0]}
              cy={toCampusMapViewportPoint(currentMapPosition)[1]}
              r={1.8}
              fill="#2563EB"
              stroke="#FFFFFF"
              strokeWidth={0.7}
            />
          </G>
        )}
      </Svg>

      {route && (
        <View style={styles.routeSummary}>
          <Text style={styles.routeName}>
            {route.destinationName}
          </Text>
          <Text style={styles.routeDistance}>
            {route.distanceMeters.toFixed(1)} m remaining
          </Text>
        </View>
      )}

      <View style={styles.legend}>
        <LegendItem kind="building" label="Building" />
        <LegendItem kind="path" label="Pathway" />
        <LegendItem kind="entrance" label="Entrance" />
        <LegendItem kind="landmark" label="Landmark" />
        <LegendItem kind="route" label="Route" />
        <LegendItem kind="position" label="Current position" />
      </View>
    </View>
  );
}

function LegendItem({
  kind,
  label,
}: {
  kind: 'building' | 'path' | 'entrance' | 'landmark' | 'route' | 'position';
  label: string;
}) {
  const swatchStyle = {
    building: styles.legend_building,
    path: styles.legend_path,
    entrance: styles.legend_entrance,
    landmark: styles.legend_landmark,
    route: styles.legend_route,
    position: styles.legend_position,
  }[kind];

  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendSwatch, swatchStyle]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D9E2E8',
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleColumn: {
    flex: 1,
  },
  title: {
    color: '#172033',
    fontSize: 15,
    fontWeight: '800',
  },
  subtitle: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 2,
  },
  sourceBadge: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    overflow: 'hidden',
    fontSize: 10,
    fontWeight: '900',
  },
  simulatorBadge: {
    color: '#9A3412',
    backgroundColor: '#FFEDD5',
  },
  gpsBadge: {
    color: '#166534',
    backgroundColor: '#DCFCE7',
  },
  destination: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  routeSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  routeName: {
    flex: 1,
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  routeDistance: {
    color: '#C2410C',
    fontSize: 12,
    fontWeight: '800',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legend_building: {
    backgroundColor: '#CFD9E1',
    borderWidth: 1,
    borderColor: '#64748B',
  },
  legend_path: {
    width: 14,
    height: 3,
    backgroundColor: '#829A8B',
  },
  legend_entrance: {
    backgroundColor: '#E99B27',
  },
  legend_landmark: {
    backgroundColor: '#2563A6',
    borderRadius: 5,
  },
  legend_route: {
    width: 14,
    height: 3,
    backgroundColor: '#E4472E',
  },
  legend_position: {
    borderRadius: 5,
    backgroundColor: '#2563EB',
  },
  legendLabel: {
    color: '#475569',
    fontSize: 10,
  },
});
