import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { Colors } from '@/constants/theme';
import type { Ground } from '@/lib/map-camera';

const STOP = 20;
const BUS = 42;

export type ShuttleDrawing = {
  /** Empty while only the stops are known. */
  line: Ground[];
  stops: Ground[];
  buses: Ground[];
  /** The soonest bus and the stop it's going to. Empty without a bus. */
  next: Ground[];
  color: string;
  /** The color is so light that it needs dark around it and on it. */
  light: boolean;
};

type Props = {
  shuttle: ShuttleDrawing;
  /** The screen's x and y of every stop and then every bus. */
  places: SharedValue<number[]>;
};

/** A shuttle's stops and buses on the map. */
export function ShuttleSpots({ shuttle: { stops, buses, color, light }, places }: Props) {
  const edge = light ? Colors.text : Colors.white;
  return (
    <>
      {stops.map((_, index) => (
        <Spot key={`stop-${index}`} index={index} size={STOP} places={places}>
          <View style={[styles.stop, { borderColor: color, boxShadow: `0 0 0 1.5px ${edge}` }]} />
        </Spot>
      ))}
      {buses.map((_, index) => (
        <Spot key={`bus-${index}`} index={stops.length + index} size={BUS} places={places}>
          <View style={[styles.bus, { backgroundColor: color, borderColor: edge }]}>
            <Icon name="shuttle" size={20} color={light ? 'text' : 'white'} filled />
          </View>
        </Spot>
      ))}
    </>
  );
}

type SpotProps = { index: number; size: number; places: SharedValue<number[]>; children: React.ReactNode };

function Spot({ index, size, places, children }: SpotProps) {
  const place = useAnimatedStyle(() => ({
    transform: [
      { translateX: (places.value[index * 2] ?? -1000) - size / 2 },
      { translateY: (places.value[index * 2 + 1] ?? -1000) - size / 2 },
    ],
  }));
  return <Animated.View style={[styles.spot, place]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', left: 0, top: 0 },
  stop: { width: STOP, height: STOP, borderRadius: STOP / 2, borderWidth: 5, backgroundColor: Colors.white },
  bus: {
    width: BUS,
    height: BUS,
    borderRadius: BUS / 2,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 3px 6px rgba(6, 31, 51, 0.35)',
  },
});
