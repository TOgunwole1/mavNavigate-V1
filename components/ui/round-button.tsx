import { Pressable } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { makeStyles, useColors } from '@/hooks/useColors';

type Props = { icon: IconName; label: string; onPress: () => void; plain?: boolean };

export function RoundButton({ icon, label, onPress, plain = false }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: colors.soft, borderless: true }}
      style={({ pressed }) => [styles.button, !plain && styles.filled, pressed && styles.pressed]}>
      <Icon name={icon} size={22} color="text" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  button: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  filled: { backgroundColor: colors.card },
  pressed: { opacity: 0.7 },
}));
