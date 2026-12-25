import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import POINTER from '@/assets/images/mavnavigate-pointer.svg';
import type { Point } from '@/lib/map-camera';

const WIDTH = 64;
const HEIGHT = (WIDTH * 104) / 88;
/** The tip is slightly above the bottom of the picture. */
const TIP = (HEIGHT * 102) / 104;

/** The space it covers when it stands on a point of the screen, centered on x and y. */
export const pointerBox = ({ x, y }: Point) => ({ x, y: y - TIP / 2, width: WIDTH, height: HEIGHT });

/** Stands on the chosen building's roof. Mount it with a new `key` for each building. */
export function MapPointer({ id, places }: { id: number; places: SharedValue<number[]> }) {
  const size = useSharedValue(0);
  useEffect(() => {
    // Reanimated skips the bounce when the phone asks for reduced motion.
    size.set(withTiming(1, { duration: 450, easing: Easing.out(Easing.back(1.8)) }));
  }, [size]);

  const place = useAnimatedStyle(() => {
    const all = places.value;
    return {
      transform: [
        { translateX: (all[id * 2] ?? -1000) - WIDTH / 2 },
        { translateY: (all[id * 2 + 1] ?? -1000) - TIP },
        { scale: size.value },
      ],
    };
  });
  return (
    <Animated.View style={[styles.pointer, place]}>
      <Image source={POINTER} style={styles.image} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pointer: { position: 'absolute', left: 0, top: 0, transformOrigin: '50% 98%' },
  image: { width: WIDTH, height: HEIGHT },
});
