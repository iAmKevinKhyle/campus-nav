import {
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

type AppHeaderProps = {
  title: string;
  back?: boolean;
  onBack: () => void;
  simulatorEnabled: boolean;
  onReturnToGps: () => void;
  containerStyle: StyleProp<ViewStyle>;
  backStyle: StyleProp<TextStyle>;
  titleStyle: StyleProp<TextStyle>;
  simulatorStatusStyle: StyleProp<ViewStyle>;
  simulatorTextStyle: StyleProp<TextStyle>;
  modeActionStyle: StyleProp<TextStyle>;
};

export default function AppHeader({
  title,
  back = true,
  onBack,
  simulatorEnabled,
  onReturnToGps,
  containerStyle,
  backStyle,
  titleStyle,
  simulatorStatusStyle,
  simulatorTextStyle,
  modeActionStyle,
}: AppHeaderProps) {
  return (
    <View style={containerStyle}>
      {back && (
        <TouchableOpacity onPress={onBack}>
          <Text style={backStyle}>‹ Back</Text>
        </TouchableOpacity>
      )}
      <Text style={titleStyle}>{title}</Text>
      {simulatorEnabled && (
        <View style={simulatorStatusStyle}>
          <Text style={simulatorTextStyle}>
            SIMULATOR ON · NOT REAL GPS
          </Text>
          <TouchableOpacity
            onPress={onReturnToGps}
            accessibilityRole="button"
          >
            <Text style={modeActionStyle}>
              Return to real GPS mode
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
