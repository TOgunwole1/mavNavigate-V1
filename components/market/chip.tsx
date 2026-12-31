import { Platform, Pressable, Text } from 'react-native';

import { makeStyles } from '@/hooks/useColors';

const android = Platform.OS === 'android';

type Props = { label: string; on: boolean; onPress: () => void };

/** A category or a condition to narrow the items by. */
export function Chip({ label, on, onPress }: Props) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, on && styles.on]}>
      <Text style={[styles.text, on && styles.textOn]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  chip: {
    minHeight: android ? 48 : 44,
    paddingHorizontal: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: android ? 14 : 22,
    backgroundColor: android ? colors.tint : colors.card,
  },
  on: { borderRadius: 24, backgroundColor: colors.chosen },
  text: { fontSize: 15, fontWeight: '600', color: colors.heading },
  textOn: { color: colors.white },
}));
