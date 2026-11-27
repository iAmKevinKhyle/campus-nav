import { useMemo, useState } from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { LayoutChangeEvent } from 'react-native';

type RouteProgressSliderProps = {
  value: number;
  disabled?: boolean;
  onValueChange: (value: number) => void;
  onSlidingComplete: (value: number) => void;
};

function clampProgress(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export default function RouteProgressSlider({
  value,
  disabled = false,
  onValueChange,
  onSlidingComplete,
}: RouteProgressSliderProps) {
  const [trackWidth, setTrackWidth] = useState(0);

  const panResponder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onMoveShouldSetPanResponder: () => !disabled,
      onPanResponderGrant: event => {
        if (trackWidth === 0) return;
        const progress = clampProgress(
          event.nativeEvent.locationX / trackWidth
        );
        onValueChange(progress);
      },
      onPanResponderMove: event => {
        if (trackWidth === 0) return;
        const progress = clampProgress(
          event.nativeEvent.locationX / trackWidth
        );
        onValueChange(progress);
      },
      onPanResponderRelease: event => {
        if (trackWidth === 0) return;
        const progress = clampProgress(
          event.nativeEvent.locationX / trackWidth
        );
        onValueChange(progress);
        onSlidingComplete(progress);
      },
      onPanResponderTerminationRequest: () => false,
    }),
    [disabled, trackWidth, onValueChange, onSlidingComplete]
  );

  const handleLayout = (event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  };
  const currentValue = clampProgress(value);

  return (
    <View style={styles.container}>
      <View
        {...panResponder.panHandlers}
        onLayout={handleLayout}
        style={[styles.touchTarget, disabled && styles.disabled]}
        accessibilityRole="adjustable"
        accessibilityLabel="Route progress"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round(currentValue * 100),
        }}
        accessibilityActions={[
          { name: 'increment', label: 'Increase route progress' },
          { name: 'decrement', label: 'Decrease route progress' },
        ]}
        onAccessibilityAction={event => {
          const change = event.nativeEvent.actionName === 'increment'
            ? 0.05
            : -0.05;
          const progress = clampProgress(currentValue + change);
          onValueChange(progress);
          onSlidingComplete(progress);
        }}
      >
        <View pointerEvents="none" style={styles.track}>
          <View
            pointerEvents="none"
            style={[
              styles.progress,
              { width: `${currentValue * 100}%` },
            ]}
          />
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            { left: `${currentValue * 100}%` },
          ]}
        />
      </View>
      <Text style={styles.valueLabel}>
        {Math.round(currentValue * 100)}%
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  touchTarget: {
    height: 34,
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
    overflow: 'hidden',
  },
  progress: {
    height: '100%',
    backgroundColor: '#2563EB',
  },
  thumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#2563EB',
    elevation: 2,
  },
  valueLabel: {
    color: '#475569',
    fontSize: 11,
    textAlign: 'right',
  },
});
