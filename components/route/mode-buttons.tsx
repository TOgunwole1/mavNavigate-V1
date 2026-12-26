import { Platform, Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { makeStyles, useColors } from '@/hooks/useColors';
import type { TravelMode } from '@/lib/routes';

const MODES: { mode: TravelMode; label: string; icon: IconName }[] = [
  { mode: 'walk', label: 'Walk', icon: 'walk' },
  { mode: 'ride', label: 'Ride', icon: 'ride' },
  { mode: 'drive', label: 'Drive', icon: 'car' },
];

const android = Platform.OS === 'android';

type Props = {
  selected: TravelMode;
  /** Times that are known. A route is one request, so each way of travel is asked for when tapped. */
  times?: Partial<Record<TravelMode, string>>;
  onPress: (mode: TravelMode) => void;
};

export function ModeButtons({ selected, times = {}, onPress }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {MODES.map(({ mode, label, icon }, index) => {
        const chosen = mode === selected;
        const color = chosen ? 'white' : 'heading';
        const time = times[mode];
        return (
          <Pressable
            key={mode}
            accessibilityRole="button"
            accessibilityLabel={time ? `${label}, ${time}` : label}
            accessibilityState={{ selected: chosen }}
            onPress={() => onPress(mode)}
            android_ripple={{ color: colors.soft }}
            style={({ pressed }) => [
              styles.button,
              android && !chosen && index === 1 && styles.inner,
              android && !chosen && index === 0 && styles.start,
              android && !chosen && index === 2 && styles.end,
              { backgroundColor: chosen ? colors.blue : colors.secondaryButton },
              pressed && !android && styles.pressed,
            ]}>
            <Icon name={icon} size={24} color={color} filled />
            <View>
              <Text
                maxFontSizeMultiplier={1.3}
                style={[time ? styles.small : styles.time, { color: colors[color] }]}>
                {label}
              </Text>
              {time && (
                <Text maxFontSizeMultiplier={1.3} style={[styles.time, { color: colors[color] }]}>
                  {time}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', gap: android ? 3 : 8 },
  button: {
    flex: 1,
    minHeight: 62,
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    overflow: 'hidden',
    borderRadius: android ? 30 : 22,
  },
  inner: { borderRadius: 12 },
  start: { borderTopRightRadius: 12, borderBottomRightRadius: 12 },
  end: { borderTopLeftRadius: 12, borderBottomLeftRadius: 12 },
  pressed: { opacity: 0.7 },
  small: { fontSize: 13, fontWeight: '600' },
  time: { fontSize: 17, fontWeight: '700' },
}));
