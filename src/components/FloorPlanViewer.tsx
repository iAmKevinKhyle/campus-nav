import {
  Image,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import Svg, { Polygon, Text as SvgText } from 'react-native-svg';
import type { Room } from '../indoor/floorPlanData';
import { useState } from 'react';

export default function FloorPlanViewer({ room }: { room: Room }) {
  const [availableWidth, setAvailableWidth] = useState(0);
  const { height: windowHeight } = useWindowDimensions();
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
  const maxImageHeight = Math.min(windowHeight * 0.45, 420);
  const imageScale = availableWidth > 0
    ? Math.min(
      Math.max(availableWidth - 2, 0) / plan.width,
      maxImageHeight / plan.height
    )
    : 0;
  const imageWidth = plan.width * imageScale;
  const imageHeight = plan.height * imageScale;

  const handleContainerLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setAvailableWidth(current => current === width ? current : width);
  };

  return (
    <View style={styles.container} onLayout={handleContainerLayout}>
      <View
        style={[
          styles.imageFrame,
          { width: imageWidth, height: imageHeight },
        ]}
      >
        <Image
          source={plan.source}
          style={styles.floorPlanImage}
          resizeMode="stretch"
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
              fill="#4EDCF4"
              fillOpacity={0.36}
              stroke="#40D7B3"
              strokeWidth={0.004}
              strokeLinejoin="round"
            />
            <SvgText
              x={labelPoint.x}
              y={labelPoint.y}
              fill="#06202A"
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
    alignItems: 'center',
  },
  imageFrame: {
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#31556B',
    backgroundColor: '#0A1B2A',
  },
  floorPlanImage: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#102A3A',
    borderRadius: 9,
    padding: 10,
  },
  legendSwatch: {
    width: 18,
    height: 18,
    borderWidth: 2,
    borderColor: '#40D7B3',
    backgroundColor: '#4EDCF466',
    borderRadius: 3,
  },
  legendText: {
    color: '#C8F6FC',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  needsConfiguration: {
    color: '#FFC477',
    fontSize: 13,
    lineHeight: 19,
  },
  assetCaption: {
    color: '#8FAABC',
    fontSize: 10,
  },
  messageCard: {
    borderRadius: 12,
    backgroundColor: '#102A3A',
    padding: 16,
    gap: 6,
  },
  messageTitle: {
    color: '#FFC477',
    fontSize: 15,
    fontWeight: '800',
  },
  message: {
    color: '#C6DCE8',
    fontSize: 13,
    lineHeight: 19,
  },
});
