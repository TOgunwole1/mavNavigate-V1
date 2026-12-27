import { Platform, Pressable, Text } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { type ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'report';
  icon?: IconName;
  disabled?: boolean;
};

const LOOKS: Record<NonNullable<Props['kind']>, [back: ColorName, on: ColorName]> = {
  primary: ['blue', 'white'],
  secondary: ['secondaryButton', 'heading'],
  report: ['orange', 'onBright'],
};

export function Button({ label, onPress, kind = 'primary', icon, disabled = false }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [back, color] = LOOKS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors[back] },
        disabled && styles.disabled,
        pressed && Platform.OS !== 'android' && styles.pressed,
      ]}>
      {icon && <Icon name={icon} color={color} />}
      <Text style={[styles.label, { color: colors[color] }]}>{label}</Text>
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
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  label: { fontSize: 17, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
}));
