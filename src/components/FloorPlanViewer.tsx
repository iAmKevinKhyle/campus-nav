import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon, Text as SvgText } from 'react-native-svg';
import type { Room } from '../indoor/floorPlanData';

export default function FloorPlanViewer({ room }: { room: Room }) {
  const plan = room.floorPlanAsset;

  if (!plan) {
    return (
      <View style={styles.messageCard}>
        <Text style={styles.messageTitle}>Floor plan unavailable</Text>
        <Text style={styles.message}>
          No floor-plan image is configured for {room.floorLabel}.
        </Text>
      </View>
    );
  }

  const region = room.highlightRegion;
  const polygonPoints = region
    ? region.polygon.map(point => `${point.x},${point.y}`).join(' ')
    : '';
  const labelPoint = region
    ? region.polygon.reduce(
      (center, point) => ({
        x: center.x + point.x / region.polygon.length,
        y: center.y + point.y / region.polygon.length,
      }),
      { x: 0, y: 0 }
    )
    : null;
  const roomLabel = room.roomNumber || room.name || 'Destination';

  return (
    <View style={styles.container}>
      <View style={styles.imageFrame}>
        <Image
          source={plan.source}
          style={[
            styles.floorPlanImage,
            { aspectRatio: plan.width / plan.height },
          ]}
          resizeMode="contain"
          accessibilityLabel={`${room.buildingId}, ${room.floorLabel} floor plan`}
        />
        {region && labelPoint && (
          <Svg
            pointerEvents="none"
            style={styles.overlay}
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
          >
            <Polygon
              points={polygonPoints}
              fill="#FACC15"
              fillOpacity={0.4}
              stroke="#DC2626"
              strokeWidth={0.004}
              strokeLinejoin="round"
            />
            <SvgText
              x={labelPoint.x}
              y={labelPoint.y}
              fill="#991B1B"
              fontSize={0.027}
              fontWeight="bold"
              textAnchor="middle"
              alignmentBaseline="middle"
              stroke="#FFFFFF"
              strokeWidth={0.003}
              strokeLinejoin="round"
            >
              {roomLabel}
            </SvgText>
          </Svg>
        )}
      </View>

      <View style={styles.legend}>
        {region ? (
          <>
            <View style={styles.legendSwatch} />
            <Text style={styles.legendText}>
              Highlighted destination: {roomLabel}
              {room.name ? ` · ${room.name}` : ''}
            </Text>
          </>
        ) : (
          <Text style={styles.needsConfiguration}>
            Room highlight needs configuration. No area is highlighted until
            its boundaries are verified.
          </Text>
        )}
      </View>
      <Text style={styles.assetCaption}>
        {plan.assetPath}
        {region?.status === 'needs-verification'
          ? ' · Highlight boundary needs verification'
          : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 8,
  },
  imageFrame: {
    width: '100%',
    maxHeight: 420,
    overflow: 'hidden',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  floorPlanImage: {
    width: '100%',
    maxHeight: 420,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF7ED',
    borderRadius: 9,
    padding: 10,
  },
  legendSwatch: {
    width: 18,
    height: 18,
    borderWidth: 2,
    borderColor: '#DC2626',
    backgroundColor: '#FACC1566',
    borderRadius: 3,
  },
  legendText: {
    color: '#7F1D1D',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  needsConfiguration: {
    color: '#92400E',
    fontSize: 13,
    lineHeight: 19,
  },
  assetCaption: {
    color: '#64748B',
    fontSize: 10,
  },
  messageCard: {
    borderRadius: 12,
    backgroundColor: '#FFF7ED',
    padding: 16,
    gap: 6,
  },
  messageTitle: {
    color: '#9A3412',
    fontSize: 15,
    fontWeight: '800',
  },
  message: {
    color: '#7C2D12',
    fontSize: 13,
    lineHeight: 19,
  },
});
