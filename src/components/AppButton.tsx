import {
  StyleSheet,
  Text,
  TouchableOpacity,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

type AppButtonProps = {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  buttonStyle?: StyleProp<ViewStyle>;
  secondaryButtonStyle?: StyleProp<ViewStyle>;
  disabledButtonStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  secondaryTextStyle?: StyleProp<TextStyle>;
};

export default function AppButton({
  label,
  onPress,
  secondary = false,
  disabled = false,
  buttonStyle,
  secondaryButtonStyle,
  disabledButtonStyle,
  textStyle,
  secondaryTextStyle,
}: AppButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        buttonStyle ?? styles.button,
        secondary && (secondaryButtonStyle ?? styles.secondaryButton),
        disabled && (disabledButtonStyle ?? styles.buttonDisabled),
      ]}
      disabled={disabled}
    >
      <Text
        style={[
          textStyle ?? styles.buttonText,
          secondary && (secondaryTextStyle ?? styles.secondaryButtonText),
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#4EDCF4',
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonText: {
    color: '#06202A',
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: '#0D1B2A',
    borderWidth: 1,
    borderColor: '#1D3445',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  secondaryButtonText: {
    color: '#E6F3FA',
  },
});
