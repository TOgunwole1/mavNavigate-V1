import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { Colors, type ColorName } from '@/constants/theme';
import { BUILDINGS } from '@/lib/buildings';
import { toGround } from '@/lib/campus-coordinates';
import type { Point } from '@/lib/map-camera';
import type { Marker } from '@/lib/reports';

export const MARKER_WIDTH = 44;
const WIDTH = MARKER_WIDTH;
const HEIGHT = 52;

const LOOKS: Record<Marker['type'], { icon: IconName; circle: ColorName; on: ColorName }> = {
  closure: { icon: 'closedPath', circle: 'orange', on: 'text' },
  study: { icon: 'studySpot', circle: 'studySpot', on: 'white' },
  parking: { icon: 'car', circle: 'blue', on: 'white' },
};

/** Where a marker's tip stands in the model: on its building's roof, or on the ground. */
export function markerPlace({ latitude, longitude, building }: Marker) {
  const roof = BUILDINGS.find(({ name }) => name === building)?.label_point[1] ?? 0;
  return { ...toGround({ latitude, longitude }), y: roof };
}

/** The space it covers when its tip is on a point of the screen, centered on x and y. */
export const markerBox = ({ x, y }: Point) => ({ x, y: y - HEIGHT / 2, width: WIDTH, height: HEIGHT });

type Props = { marker: Marker; places: SharedValue<Record<number, Point>> };

/** One marker on the map. `places` holds the screen position of each marker's tip by its ID. */
export function MapMarker({ marker: { id, type }, places }: Props) {
  const place = useAnimatedStyle(() => {
    const at = places.value[id];
    return {
      transform: [
        { translateX: (at?.x ?? -1000) - WIDTH / 2 },
        { translateY: (at?.y ?? -1000) - HEIGHT },
      ],
    };
  });
  const { icon, circle, on } = LOOKS[type];
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)} style={styles.box}>
      <Animated.View style={[styles.marker, place]}>
        <View style={styles.tip} />
        <View style={styles.edge}>
          <View style={[styles.circle, { backgroundColor: Colors[circle] }]}>
            <Icon name={icon} size={21} color={on} filled />
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0 },
  marker: { width: WIDTH, height: HEIGHT, alignItems: 'center' },
  edge: {
    width: WIDTH,
    height: WIDTH,
    borderRadius: WIDTH / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
    boxShadow: '0 3px 6px rgba(6, 31, 51, 0.35)',
  },
  circle: { width: 37, height: 37, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  tip: {
    position: 'absolute',
    top: 42,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: Colors.white,
  },
});
