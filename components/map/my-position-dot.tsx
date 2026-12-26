import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { Colors } from '@/constants/theme';

const SIZE = 76;

type Props = { place: SharedValue<number[]>; going?: boolean };

/** Where the student is. `place` is its x and y on the screen, and the way the arrow points. */
export function MyPositionDot({ place, going = false }: Props) {
  const moved = useAnimatedStyle(() => {
    const [x = -1000, y = -1000] = place.value;
    return { transform: [{ translateX: x - SIZE / 2 }, { translateY: y - SIZE / 2 }] };
  });
  const turned = useAnimatedStyle(() => ({
    // The icon itself points northeast.
    transform: [{ rotate: `${(place.value[2] ?? 0) - Math.PI / 4}rad` }],
  }));
  if (going) {
    return (
      <Animated.View style={[styles.box, styles.onScreen, moved]}>
        <Animated.View style={[styles.arrow, turned]}>
          <Icon name="myPosition" size={32} color="blue" filled />
        </Animated.View>
      </Animated.View>
    );
  }
  return (
    <Animated.View style={[styles.box, styles.halo, styles.onScreen, moved]}>
      <View style={styles.dot} />
    </Animated.View>
  );
}

/** The same dot and arrow for the street map, which places them itself. The arrow points up. */
export const PositionDot = () => (
  <View style={[styles.box, styles.halo]}>
    <View style={styles.dot} />
  </View>
);

export const PositionArrow = () => (
  <View style={styles.box}>
    <View style={[styles.arrow, { transform: [{ rotate: '-45deg' }] }]}>
      <Icon name="myPosition" size={32} color="blue" filled />
    </View>
  </View>
);

const styles = StyleSheet.create({
  onScreen: { position: 'absolute', left: 0, top: 0 },
  box: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: { borderRadius: SIZE / 2, backgroundColor: Colors.positionHalo },
  arrow: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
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
