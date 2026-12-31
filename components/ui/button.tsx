import { Platform, Pressable, Text } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { type ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'report' | 'danger' | 'softDanger' | 'onSoft';
  /** For the end of a row. */
  small?: boolean;
  /** What a screen reader says, when the label alone isn't clear. */
  spoken?: string;
  icon?: IconName;
  disabled?: boolean;
};

const LOOKS: Record<NonNullable<Props['kind']>, [back: ColorName, on: ColorName]> = {
  primary: ['blue', 'white'],
  secondary: ['secondaryButton', 'heading'],
  report: ['orange', 'onBright'],
  danger: ['danger', 'white'],
  softDanger: ['dangerButton', 'errorText'],
  /** On a pale color, which stays the same at night. */
  onSoft: ['onBright', 'white'],
};

export function Button({ label, onPress, kind = 'primary', icon, disabled = false, small = false, spoken }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [back, color] = LOOKS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={({ pressed }) => [
        styles.button,
        small && styles.small,
        { backgroundColor: colors[back] },
        disabled && styles.disabled,
        pressed && Platform.OS !== 'android' && styles.pressed,
      ]}>
      {icon && <Icon name={icon} color={color} />}
      <Text style={[styles.label, small && styles.smallLabel, { color: colors[color] }]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  button: {
    minHeight: Platform.select({ android: 56, default: 54 }),
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 28,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  small: { minHeight: 44, paddingVertical: 8 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  label: { fontSize: 17, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  smallLabel: { fontSize: 15 },
}));
