import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Colors } from '@/constants/theme';

const SIZE = 76;

/** Where the student is. `place` is its x and y on the screen. */
export function MyPositionDot({ place }: { place: SharedValue<number[]> }) {
  const moved = useAnimatedStyle(() => {
    const [x = -1000, y = -1000] = place.value;
    return { transform: [{ translateX: x - SIZE / 2 }, { translateY: y - SIZE / 2 }] };
  });
  return (
    <Animated.View style={[styles.halo, moved]}>
      <View style={styles.dot} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  halo: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.positionHalo,
  },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 4,
    borderColor: Colors.white,
    backgroundColor: Colors.blue,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
  },
});
