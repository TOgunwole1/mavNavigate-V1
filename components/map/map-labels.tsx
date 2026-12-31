import { memo } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Colors } from '@/constants/theme';
import { labelText } from '@/lib/map-labels';

export const LABEL_WIDTH = 140;
const LINE_HEIGHT = 15;

/** A close guess at a label's size, for keeping labels apart. */
export function labelSize(name: string) {
  const length = labelText(name).length * 6.8;
  return {
    width: Math.min(length, LABEL_WIDTH),
    height: Math.ceil(length / LABEL_WIDTH) * LINE_HEIGHT,
  };
}

type Props = {
  id: number;
  name: string;
  places: SharedValue<number[]>;
  night: boolean;
  /** Paler, while other buildings matter more. */
  faded?: boolean;
};

/** One building's name, upright whichever way the map turns. `places` holds x and y by building ID. */
export const MapLabel = memo(function MapLabel({ id, name, places, night, faded = false }: Props) {
  const { height } = labelSize(name);
  const place = useAnimatedStyle(() => {
    const all = places.value;
    return {
      transform: [
        { translateX: (all[id * 2] ?? -1000) - LABEL_WIDTH / 2 },
        { translateY: (all[id * 2 + 1] ?? -1000) - height / 2 },
      ],
    };
  });
  return (
    <Animated.View entering={FadeIn.duration(150)} style={styles.box}>
      <Animated.View style={place}>
        <Text maxFontSizeMultiplier={1.3} style={[styles.text, night && styles.night, faded && styles.faded]}>
          {labelText(name)}
        </Text>
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0, width: LABEL_WIDTH },
  text: {
    fontSize: 12,
    lineHeight: LINE_HEIGHT,
    fontWeight: '700',
    textAlign: 'center',
    color: Colors.text,
    textShadowColor: Colors.white,
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 0 },
  },
  faded: { opacity: 0.55 },
  night: { color: Colors.surface, textShadowColor: Colors.text },
});
