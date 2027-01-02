import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Colors } from '@/constants/theme';
import type { Point } from '@/lib/map-camera';
import { clockText, type DayStop } from '@/lib/my-schedule';

/** About as wide as "10:00 AM" beside a number gets. */
export const CLASS_WIDTH = 124;
/** The space the marker is centered in, so that its tip stays on the building however wide it is. */
const HOLDER = 220;
const CIRCLE = 32;
const EDGE = 5;
const GAP = 4;
const TIP = 9;

/** The space it covers when its tip is on a point of the screen, centered on x and y. */
export function classBox({ classes }: DayStop, tip: Point, wide: boolean) {
  const line = classes.length * CIRCLE + (classes.length - 1) * GAP;
  const height = (wide ? line : CIRCLE) + 2 * EDGE + TIP;
  return { x: tip.x, y: tip.y - height / 2, width: wide ? CLASS_WIDTH : line + 2 * EDGE, height };
}

type Props = {
  stop: DayStop;
  /** With the time and the room, or else the numbers alone. */
  wide: boolean;
  /** The screen position of each marker's tip, by building. */
  places: SharedValue<Record<number, Point>>;
};

/** The classes in one building on the chosen day: number, time and room. */
export function ClassMarker({ stop: { building, classes }, wide, places }: Props) {
  const place = useAnimatedStyle(() => {
    const at = places.value[building];
    return {
      transform: [{ translateX: (at?.x ?? -1000) - HOLDER / 2 }, { translateY: at?.y ?? -1000 }],
    };
  });
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)} style={styles.box}>
      <Animated.View style={[styles.holder, place]}>
        <View style={styles.marker}>
          <View style={[styles.card, !wide && styles.numbers]}>
            {classes.map(({ id, number, color, time, room }) => (
              <View key={id} style={styles.line}>
                <View style={[styles.circle, { backgroundColor: Colors[color] }]}>
                  <Text maxFontSizeMultiplier={1.1} style={styles.number}>
                    {number}
                  </Text>
                </View>
                {wide && (
                  <View style={styles.words}>
                    <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.time}>
                      {clockText(time.start)}
                    </Text>
                    {room && (
                      <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.room}>
                        Room {room}
                      </Text>
                    )}
                  </View>
                )}
              </View>
            ))}
          </View>
          <View style={styles.tip} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0 },
  // No height of its own, so the marker hangs up from the building.
  holder: { width: HOLDER, height: 0 },
  marker: { position: 'absolute', bottom: 0, alignSelf: 'center', alignItems: 'center' },
  card: {
    padding: EDGE,
    gap: GAP,
    borderRadius: CIRCLE / 2 + EDGE,
    backgroundColor: Colors.white,
    boxShadow: '0 3px 8px rgba(6, 31, 51, 0.35)',
  },
  numbers: { flexDirection: 'row' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 16, fontWeight: '700', color: Colors.white },
  words: { paddingRight: 7, maxWidth: 110 },
  time: { fontSize: 14, lineHeight: 16, fontWeight: '700', color: Colors.text },
  room: { fontSize: 12, lineHeight: 15, color: Colors.textSecondary },
  tip: {
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: TIP,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: Colors.white,
  },
});
