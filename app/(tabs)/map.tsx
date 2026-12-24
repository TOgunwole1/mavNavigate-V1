import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import type { Object3D } from 'three';

import { CampusMap, forgetCampusModel } from '@/components/map/campus-map';
import { ModelCheck, type LoadResult } from '@/components/map/model-check';
import { MessageScreen } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { countTextures, readBuildings } from '@/lib/campus-model';

export default function MapScreen() {
  const [startedAt] = useState(() => Date.now());
  const [result, setResult] = useState<LoadResult | null>(null);
  const frames = useRef(0);

  const onReady = useCallback(
    (scene: Object3D) =>
      setResult({
        ms: Date.now() - startedAt,
        buildings: readBuildings(scene).length,
        ...countTextures(scene),
      }),
    [startedAt]
  );
  const onFrame = useCallback(() => {
    frames.current += 1;
  }, []);

  return (
    <View style={styles.screen}>
      <CampusMap
        onReady={__DEV__ ? onReady : undefined}
        onFrame={__DEV__ ? onFrame : undefined}
      />
      {__DEV__ && <ModelCheck result={result} frames={frames} />}
    </View>
  );
}

/** Expo Router shows this when the screen throws, such as when the model can't be read. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <MessageScreen title="Map" icon="map" heading="The map didn’t load">
      <Button
        label="Try again"
        onPress={() => {
          forgetCampusModel();
          void retry();
        }}
      />
    </MessageScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.mapBackground },
});
