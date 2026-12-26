import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { flipNight } from '@/hooks/useNight';

export type LoadResult = { ms: number; buildings: number };

/** Development builds only: says whether the model loaded properly and how often the map draws. Tap for day or night. */
export function ModelCheck({
  result,
  frames,
}: {
  result: LoadResult | null;
  frames: { current: number };
}) {
  const insets = useSafeAreaInsets();
  const [fps, setFps] = useState(0);
  const last = useRef(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setFps(frames.current - last.current);
      last.current = frames.current;
    }, 1000);
    return () => clearInterval(timer);
  }, [frames]);

  return (
    <Pressable onPress={flipNight} style={[styles.box, { top: insets.top + (Platform.OS === 'android' ? 138 : 64) }]}>
      <Text style={styles.text}>
        {result
          ? `Loaded in ${(result.ms / 1000).toFixed(1)} s · ${result.buildings} buildings · ${fps} frames/s · tap: day/night`
          : 'Loading the model…'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    left: 12,
    right: 12,
    padding: 8,
    borderRadius: 12,
    backgroundColor: Colors.white,
  },
  text: { fontSize: 13, color: Colors.text, textAlign: 'center' },
});
