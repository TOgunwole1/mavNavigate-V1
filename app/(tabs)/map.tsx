import { getForegroundPermissionsAsync } from 'expo-location';
import { useFocusEffect, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Object3D } from 'three';

import { CampusMap, forgetCampusModel } from '@/components/map/campus-map';
import { MapControls } from '@/components/map/map-controls';
import { ModelCheck, type LoadResult } from '@/components/map/model-check';
import { MessageScreen } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { countTextures, readBuildings } from '@/lib/campus-model';
import { selectBuilding, useSelection } from '@/lib/map-selection';
import { hideMyPosition, showMyPosition, useMyPosition } from '@/lib/my-position';

export default function MapScreen() {
  const router = useRouter();
  const selection = useSelection();

  // Closing the building's sheet, by button or by swipe, brings the map back into focus.
  useFocusEffect(useCallback(() => selectBuilding(null), []));

  const onPick = (id: number | null) => {
    if (id === null) {
      if (selection) router.dismissTo('/map');
      return;
    }
    selectBuilding({ id, center: false });
    // With the sheet already open, it follows the selection by itself.
    if (!selection) router.navigate('/building');
  };

  const [flat, setFlat] = useState(false);

  // Sheets over the map keep the position going. Another tab pauses it.
  const [root, tab] = useSegments();
  const position = useMyPosition(root !== '(tabs)' || tab === 'map');
  const onCampus = position.status === 'on' && position.metersAway === 0 ? position : null;

  const onMyPosition = async () => {
    const allowed = await getForegroundPermissionsAsync().catch(() => null);
    if (allowed?.granted) showMyPosition();
    else router.navigate('/location');
  };

  const [startedAt] = useState(() => Date.now());
  const [result, setResult] = useState<LoadResult | null>(null);
  const frames = useRef(0);
  const onReady = useCallback(
    (scene: Object3D) =>
      // Coming back to this tab says the model is ready again. Only the first time was a load.
      setResult(
        (first) =>
          first ?? {
            ms: Date.now() - startedAt,
            buildings: readBuildings(scene).length,
            ...countTextures(scene),
          }
      ),
    [startedAt]
  );
  const onFrame = useCallback(() => {
    frames.current += 1;
  }, []);

  return (
    <View style={styles.screen}>
      <CampusMap
        flat={flat}
        selection={selection}
        here={onCampus?.ground ?? null}
        centerHere={onCampus?.center ?? false}
        onPick={onPick}
        onReady={__DEV__ ? onReady : undefined}
        onFrame={__DEV__ ? onFrame : undefined}
      />
      <MapControls
        flat={flat}
        onFlat={setFlat}
        position={position}
        onMyPosition={() => void onMyPosition()}
        onHidePosition={hideMyPosition}
      />
      {__DEV__ && <ModelCheck result={result} frames={frames} />}
    </View>
  );
}

/** Expo Router shows this when the screen throws, such as when the model can't be read. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const router = useRouter();
  return (
    <MessageScreen
      title="Map"
      icon="map"
      heading="The map didn’t load"
      body="You can still search for a building.">
      <Button
        label="Try again"
        onPress={() => {
          forgetCampusModel();
          void retry();
        }}
      />
      <Button label="Search buildings" kind="secondary" onPress={() => router.navigate('/search')} />
    </MessageScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.mapBackground },
});
