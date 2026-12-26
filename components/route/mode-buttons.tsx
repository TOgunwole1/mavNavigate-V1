import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { makeStyles, useColors } from '@/hooks/useColors';
import type { TravelMode } from '@/lib/routes';

export const MODES: Record<TravelMode, { label: string; icon: IconName }> = {
  walk: { label: 'Walk', icon: 'walk' },
  ride: { label: 'Ride', icon: 'ride' },
  drive: { label: 'Drive', icon: 'car' },
};
const ORDER: TravelMode[] = ['walk', 'ride', 'drive'];

const android = Platform.OS === 'android';
const GAP = 9;
// Jumps to the end when the phone asks for less motion.
const TIMING = { duration: 260, easing: Easing.bezier(0.2, 0.8, 0.2, 1) };

type Props = {
  /** Null until the student picks one. */
  selected: TravelMode | null;
  onPress: (mode: TravelMode) => void;
};

/** Walk, ride or drive. The picked one shows only its icon. */
export function ModeButtons({ selected, onPress }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {ORDER.map((mode, index) => (
        <ModeButton
          key={mode}
          mode={mode}
          index={index}
          chosen={mode === selected}
          onPress={() => onPress(mode)}
        />
      ))}
    </View>
  );
}

type ButtonProps = { mode: TravelMode; index: number; chosen: boolean; onPress: () => void };

function ModeButton({ mode, index, chosen, onPress }: ButtonProps) {
  const colors = useColors();
  const styles = useStyles();
  const { label, icon } = MODES[mode];
  /** From 0, with its word, to 1, picked. */
  const picked = useSharedValue(chosen ? 1 : 0);
  const wordWidth = useSharedValue(0);

  useEffect(() => {
    picked.set(withTiming(chosen ? 1 : 0, TIMING));
  }, [chosen, picked]);

  // Only moves and fades, so nothing is laid out again while it runs.
  const blue = useAnimatedStyle(() => ({ opacity: picked.get() }));
  const plain = useAnimatedStyle(() => ({ opacity: 1 - picked.get() }));
  const toCenter = useAnimatedStyle(() => ({
    transform: [
      { translateX: (picked.get() * (wordWidth.get() + GAP)) / 2 },
      { scale: 1 + picked.get() * 0.17 },
    ],
  }));
  const withIcon = useAnimatedStyle(() => ({
    transform: [{ translateX: (picked.get() * (wordWidth.get() + GAP)) / 2 }],
  }));
  // The word slides behind the icon, and its box cuts it off there.
  const fold = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - picked.get() * 1.5),
    transform: [{ translateX: -picked.get() * wordWidth.get() }],
  }));

  return (
    // The frame has the shape: on Android a ripple ignores corners that change while it runs.
    <View
      style={[
        styles.frame,
        android && !chosen && index === 1 && styles.inner,
        android && !chosen && index === 0 && styles.start,
        android && !chosen && index === 2 && styles.end,
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: chosen }}
        onPress={onPress}
        android_ripple={{ color: colors.soft }}
        style={({ pressed }) => [styles.button, pressed && !android && styles.pressed]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.blue, blue]} />
        <Animated.View style={toCenter}>
          <Animated.View style={plain}>
            <Icon name={icon} size={24} color="heading" filled />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, blue]}>
            <Icon name={icon} size={24} color="white" filled />
          </Animated.View>
        </Animated.View>
        <Animated.View
          onLayout={({ nativeEvent }) => wordWidth.set(nativeEvent.layout.width)}
          style={[styles.word, withIcon]}>
          <Animated.Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[styles.label, fold]}>
            {label}
          </Animated.Text>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', gap: android ? 3 : 8 },
  frame: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: android ? 30 : 22,
    backgroundColor: colors.secondaryButton,
  },
  button: {
    flex: 1,
    minHeight: 62,
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: GAP,
  },
  blue: { backgroundColor: colors.blue },
  inner: { borderRadius: 12 },
  start: { borderTopRightRadius: 12, borderBottomRightRadius: 12 },
  end: { borderTopLeftRadius: 12, borderBottomLeftRadius: 12 },
  pressed: { opacity: 0.7 },
  word: { flexShrink: 1, overflow: 'hidden' },
  label: { fontSize: 17, fontWeight: '700', color: colors.heading },
}));
