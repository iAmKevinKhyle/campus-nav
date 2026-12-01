import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

type InfoRowProps = {
  label: string;
  value: string;
  rowStyle?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  valueStyle?: StyleProp<TextStyle>;
};

export default function InfoRow({
  label,
  value,
  rowStyle,
  labelStyle,
  valueStyle,
}: InfoRowProps) {
  return (
    <View style={rowStyle ?? styles.row}>
      <Text style={labelStyle ?? styles.label}>{label}</Text>
      <Text style={valueStyle ?? styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 14,
  },
  label: {
    color: '#94AABC',
    fontSize: 13,
  },
  value: {
    color: '#E6F3FA',
    fontWeight: '700',
    fontSize: 13,
    flexShrink: 1,
    textAlign: 'right',
  },
});
