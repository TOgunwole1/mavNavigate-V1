import { getForegroundPermissionsAsync } from 'expo-location';
import { useFocusEffect, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Object3D } from 'three';

import { CampusMap, forgetCampusModel } from '@/components/map/campus-map';
import { MapControls } from '@/components/map/map-controls';
import { ModelCheck, type LoadResult } from '@/components/map/model-check';
import { MessageScreen } from '@/components/message-screen';
import { OnTheWay } from '@/components/route/on-the-way';
import { RouteCard } from '@/components/route/route-card';
import { StreetMap } from '@/components/map/street-map';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { useGuidance } from '@/hooks/useGuidance';
import { useNight } from '@/hooks/useNight';
import { readBuildings } from '@/lib/campus-model';
import { selectBuilding, useSelection } from '@/lib/map-selection';
import { toCoordinate } from '@/lib/campus-coordinates';
import { hideMyPosition, showMyPosition, useMyPosition } from '@/lib/my-position';
import { answerFor, placeOf, startOf, useTrip } from '@/lib/trip';

export default function MapScreen() {
  const router = useRouter();
  const [root, tab] = useSegments();
  const selection = useSelection();
  const trip = useTrip();

  // Closing the building's sheet, by button or by swipe, brings the map back into focus.
  useFocusEffect(useCallback(() => selectBuilding(null), []));

  const onPick = (id: number | null) => {
    // While a route shows, a stray tap must not replace it.
    if (trip) return;
    // Ask what is on the screen. A selection alone doesn't prove it: if its sheet ever failed to
    // open, every later tap would do nothing.
    const sheetOpen = root === 'building';
    if (id === null) {
      if (sheetOpen) router.dismissTo('/map');
      else selectBuilding(null);
      return;
    }
    selectBuilding({ id, center: false });
    // A sheet that's already open follows the selection by itself.
    if (!sheetOpen) router.navigate('/building');
  };

  const [flat, setFlat] = useState(false);

  // Sheets over the map keep the position going. Another tab pauses it.
  const position = useMyPosition(root !== '(tabs)' || tab === 'map');

  const answer = trip ? answerFor(trip) : undefined;
  const ready = answer?.status === 'ready' ? answer : null;
  const progress = useGuidance(trip, position);
  const streets = trip?.streets ? trip.from : null;
  const night = useNight();
  const here = position.status === 'on' ? toCoordinate(position.ground) : null;
  // On the way, the 3D campus keeps showing a student who is just past its edge.
  const onCampus =
    position.status === 'on' && !streets && (position.metersAway === 0 || progress)
      ? position
      : null;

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
          }
      ),
    [startedAt]
  );
  const onFrame = useCallback(() => {
    frames.current += 1;
  }, []);

  return (
    <View style={[styles.screen, night && styles.night]}>
      <CampusMap
        flat={flat}
        selection={trip?.pointer ?? selection}
        here={onCampus?.ground ?? null}
        centerHere={!trip && (onCampus?.center ?? false)}
        route={streets ? null : (ready?.line ?? null)}
        following={progress !== null && !streets}
        bearing={progress?.bearing}
        onPick={onPick}
        onReady={__DEV__ ? onReady : undefined}
        onFrame={__DEV__ ? onFrame : undefined}
      />
      {trip && streets && (
        <StreetMap
          line={ready?.route.line ?? null}
          start={startOf(streets)}
          end={placeOf(trip.to)}
          here={here ?? (streets.kind === 'here' ? streets.at : null)}
          going={trip.going}
          onFoot={trip.mode === 'walk'}
          following={progress !== null}
          bearing={progress?.bearing}
        />
      )}
      {!trip && (
        <MapControls
          flat={flat}
          night={night}
          onFlat={setFlat}
          position={position}
          onMyPosition={() => void onMyPosition()}
          onHidePosition={hideMyPosition}
        />
      )}
      {trip && !trip.going && <RouteCard trip={trip} />}
      {trip?.going && ready && (
        <OnTheWay
          route={ready.route}
          progress={progress}
          at={progress && position.status === 'on' ? position.seenAt : ready.askedAt}
        />
      )}
      {__DEV__ && !trip && <ModelCheck result={result} frames={frames} />}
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
  night: { backgroundColor: Colors.nightMap },
});
