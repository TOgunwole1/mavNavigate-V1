import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import POINTER from '@/assets/images/mavnavigate-pointer.svg';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';

const WIDTH = 88;
const HEIGHT = 104;
/** One way up or down, and one pulse. */
const BEAT = 1600;
/** Android's tab bar comes first and makes the map shorter. This hides that. */
const HOLD = Platform.OS === 'android' ? 350 : 0;
/** Circles seen from the side. */
const FLAT = 0.37;

type Props = {
  night: boolean;
  /** The map is drawn: the pointer lifts away. Take this off the screen a moment later. */
  leaving?: boolean;
  /** The map didn't load. */
  onRetry?: () => void;
};

/** Covers the map until its first frame. It moves without JavaScript, which is busy reading the model. */
export function MapLoading({ night, leaving = false, onRetry }: Props) {
  const failed = onRetry !== undefined;
  const still = useReducedMotion() || failed;
  const up = useSharedValue(0);
  const gone = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    up.set(withRepeat(withTiming(1, { duration: BEAT, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [still, up]);
  useEffect(() => {
    if (leaving) gone.set(withDelay(HOLD, withTiming(1, { duration: 450, easing: Easing.out(Easing.quad) })));
  }, [gone, leaving]);

  const cover = useAnimatedStyle(() => ({ opacity: 1 - gone.get() }));
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -46 * gone.get() }] }));
  const float = useAnimatedStyle(() => ({ transform: [{ translateY: 4 - 14 * up.get() }] }));
  const shade = useAnimatedStyle(() => ({ transform: [{ scale: 1.1 - 0.4 * up.get() }, { scaleY: FLAT }] }));

  return (
    <Animated.View
      pointerEvents={failed ? 'box-none' : leaving ? 'none' : 'auto'}
      style={[styles.cover, night && styles.night, cover]}>
      <Animated.View style={[styles.middle, lift]}>
        <View style={styles.mark}>
          {!still && <Ring night={night} delay={0} />}
          {!still && <Ring night={night} delay={BEAT / 2} />}
          <Animated.View style={[styles.shade, night && styles.nightShade, shade]} />
          <Animated.View style={float}>
            <Image source={POINTER} style={styles.pointer} contentFit="contain" />
          </Animated.View>
        </View>
        <Text
          accessibilityRole={failed ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
          style={[styles.text, night && styles.nightText]}>
          {failed ? 'The map didn’t load' : 'Loading map'}
        </Text>
        {failed && <Button label="Try again" onPress={onRetry} />}
      </Animated.View>
    </Animated.View>
  );
}

function Ring({ night, delay }: { night: boolean; delay: number }) {
  const out = useSharedValue(0);
  useEffect(() => {
    out.set(
      withDelay(delay, withRepeat(withTiming(1, { duration: BEAT, easing: Easing.out(Easing.quad) }), -1))
    );
  }, [delay, out]);
  const grow = useAnimatedStyle(() => ({
    // Nothing shows before its first pulse.
    opacity: out.get() === 0 ? 0 : 0.38 * (1 - out.get()),
    transform: [{ scale: 0.25 + 0.9 * out.get() }, { scaleY: FLAT }],
  }));
  return <Animated.View style={[styles.ring, night && styles.nightRing, grow]} />;
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.mapBackground,
  },
  night: { backgroundColor: Colors.nightMap },
  middle: { alignItems: 'center', gap: 22, marginTop: -70 },
  mark: { width: 140, alignItems: 'center' },
  pointer: { width: WIDTH, height: HEIGHT },
  ring: {
    position: 'absolute',
    top: HEIGHT + 6 - 60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.blue,
  },
  nightRing: { backgroundColor: Colors.blueOnDark },
  shade: {
    position: 'absolute',
    top: HEIGHT + 6 - 17,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.text,
    opacity: 0.28,
  },
  nightShade: { backgroundColor: 'black', opacity: 0.5 },
  text: { marginTop: 12, fontSize: 19, fontWeight: '600', color: Colors.text },
  nightText: { color: Colors.surface },
});
