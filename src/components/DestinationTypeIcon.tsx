import Svg, { Circle, Path, Rect } from 'react-native-svg';

type DestinationTypeIconProps = {
  type: 'indoor' | 'outdoor';
};

export default function DestinationTypeIcon({
  type,
}: DestinationTypeIconProps) {
  if (type === 'indoor') {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M5 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18"
          stroke="#4EDCF4"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M9 7h1M13 7h1M9 11h1M13 11h1M9 15h1M13 15h1"
          stroke="#4EDCF4"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
        <Rect
          x={10}
          y={18}
          width={3}
          height={3}
          rx={0.5}
          stroke="#4EDCF4"
          strokeWidth={1.4}
        />
      </Svg>
    );
  }

  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"
        stroke="#4EDCF4"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle
        cx={12}
        cy={10}
        r={2.5}
        stroke="#4EDCF4"
        strokeWidth={1.7}
      />
    </Svg>
  );
}
