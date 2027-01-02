import { getForegroundPermissionsAsync } from 'expo-location';
import { useFocusEffect, useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import type { Object3D } from 'three';

import { CampusMap, forgetCampusModel } from '@/components/map/campus-map';
import { MapControls } from '@/components/map/map-controls';
import { MapLoading } from '@/components/map/map-loading';
import { ModelCheck, type LoadResult } from '@/components/map/model-check';
import { OnTheWay } from '@/components/route/on-the-way';
import { RouteCard } from '@/components/route/route-card';
import { StreetMap } from '@/components/map/street-map';
import { Settings } from '@/constants/settings';
import { Colors } from '@/constants/theme';
import { useGuidance } from '@/hooks/useGuidance';
import { useLayers } from '@/hooks/useLayers';
import { useNight } from '@/hooks/useNight';
import { useConditions, useShuttles } from '@/hooks/usePulse';
import { useSchedule } from '@/hooks/useSchedule';
import { readBuildings } from '@/lib/campus-model';
import { setMapPhase, useMapPhase } from '@/lib/map-phase';
import { selectBuilding, useSelection } from '@/lib/map-selection';
import { toCoordinate, toGround } from '@/lib/campus-coordinates';
import { hideMyPosition, showMyPosition, useMyPosition } from '@/lib/my-position';
import { dayStops } from '@/lib/my-schedule';
import { blockedCrossings, runningBuses } from '@/lib/pulse';
import { simplify } from '@/lib/route-ribbon';
import { useShuttleOnMap } from '@/lib/shuttle-on-map';
import { isLight, stopRows } from '@/lib/shuttles';
import { markersFor, type Marker } from '@/lib/reports';
import { answerFor, noteBlocked, placeOf, startOf, useTrip } from '@/lib/trip';

const NO_MARKERS: Marker[] = [];
const ONLY_CLOSURES = { parking: false, study: false };
const APPEAR = FadeInDown.duration(450).withInitialValues({ opacity: 0, transform: [{ translateY: 14 }] });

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
    const sheetOpen = root === 'building' || root === 'condition' || root === 'shuttle';
    if (id === null) {
      if (sheetOpen) router.dismissTo('/map');
      else selectBuilding(null);
      return;
    }
    selectBuilding({ id, center: false });
    // A sheet that's already open follows the selection by itself.
    if (root === 'condition' || root === 'shuttle') router.replace('/building');
    else if (!sheetOpen) router.navigate('/building');
  };

  const onMarker = (id: number) => {
    const sheet = { pathname: '/condition', params: { placeId: id, from: 'map' } } as const;
    if (root === 'condition') router.replace(sheet);
    else router.navigate(sheet);
  };

  const [flat, setFlat] = useState(false);

  // Sheets over the map keep the position going. Another tab pauses it.
  const inSight = root !== '(tabs)' || tab === 'map';
  const position = useMyPosition(inSight);

  const shuttleOnMap = useShuttleOnMap();
  const shuttleLine = shuttleOnMap?.line;
  const { data: shuttles } = useShuttles(inSight && shuttleOnMap !== null);
  const shuttleGround = useMemo(
    () =>
      shuttleLine && {
        line: simplify(
          shuttleLine.points.map(([latitude, longitude]) => toGround({ latitude, longitude })),
          Settings.pulse.shuttleOnMap.cornerCut
        ),
        stops: shuttleLine.stops.map(toGround),
      },
    [shuttleLine]
  );
  const shuttle = useMemo(() => {
    if (!shuttleOnMap || !shuttleGround) return null;
    const { id, color } = shuttleOnMap.route;
    const live = shuttles?.routes.find((route) => route.id === id);
    // A bus that went quiet isn't there any more.
    const buses = live ? runningBuses(live).map(toGround) : [];
    const [stop] = shuttleLine ? stopRows(shuttleLine.stops, live) : [];
    const next = buses.length === 0 ? [] : stop?.time ? [buses[0], toGround(stop.stop)] : [buses[0]];
    return { ...shuttleGround, buses, next, color, light: isLight(color) };
  }, [shuttleGround, shuttleLine, shuttleOnMap, shuttles]);

  const schedule = useSchedule();
  const scheduleShown = schedule.on && !trip && !shuttleOnMap;
  const { classes, day } = schedule;
  const classStops = useMemo(() => (scheduleShown ? dayStops(classes, day) : null), [classes, day, scheduleShown]);

  const { layers: chosenLayers } = useLayers();
  // With My schedule, only closures and class buildings show, so that no color means two things.
  const layers = schedule.on ? ONLY_CLOSURES : chosenLayers;
  const { data: conditions } = useConditions(inSight);
  // A route, a shuttle or a chosen building has the map to itself, as in the approved screens.
  const markers = useMemo(
    () => (conditions && !trip && !selection && !shuttleOnMap ? markersFor(conditions, layers) : NO_MARKERS),
    [conditions, layers, selection, shuttleOnMap, trip]
  );

  // Without an answer from MavPulse, the trip keeps what it last knew.
  useEffect(() => {
    if (trip && conditions) noteBlocked(blockedCrossings(conditions.crossings));
  }, [conditions, trip]);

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

  const phase = useMapPhase();
  const mapReady = phase === 'ready';
  /** The campus is on the screen. A load that gave up waiting can be ready without it. */
  const [drawn, setDrawn] = useState(mapReady);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (mapReady) return;
    const { controlsAfterMs, giveUpMs } = Settings.map.loading;
    // Whatever happens to the map, search and the tabs must come.
    const wait = drawn ? (reducedMotion ? 0 : controlsAfterMs) : giveUpMs;
    const timer = setTimeout(() => setMapPhase('ready'), wait);
    return () => clearTimeout(timer);
  }, [drawn, mapReady, reducedMotion]);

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
        markers={markers}
        here={onCampus?.ground ?? null}
        centerHere={!trip && (onCampus?.center ?? false)}
        route={streets ? null : (ready?.line ?? null)}
        shuttle={trip ? null : shuttle}
        classes={classStops}
        following={progress !== null && !streets}
        bearing={progress?.bearing}
        onPick={onPick}
        onMarker={onMarker}
        onShown={() => {
          setDrawn(true);
          if (!mapReady) setMapPhase('drawn');
        }}
        onReady={__DEV__ ? onReady : undefined}
        onFrame={__DEV__ ? onFrame : undefined}
      />
      {!(drawn && mapReady) && <MapLoading night={night} leaving={drawn} />}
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
      {mapReady && (
        <Animated.View entering={APPEAR} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {!trip && (
            <MapControls
              flat={flat}
              night={night}
              onFlat={setFlat}
              inSight={inSight}
              position={position}
              onMyPosition={() => void onMyPosition()}
              onHidePosition={hideMyPosition}
              schedule={scheduleShown ? schedule : null}
            />
          )}
        </Animated.View>
      )}
      {trip && !trip.going && <RouteCard trip={trip} />}
      {trip?.going && ready && (
        <OnTheWay
          route={ready.route}
          progress={progress}
          at={progress && position.status === 'on' ? position.seenAt : ready.askedAt}
        />
      )}
      {__DEV__ && !trip && mapReady && <ModelCheck result={result} frames={frames} />}
    </View>
  );
}

/** Expo Router shows this when the screen throws, such as when the model can't be read. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const night = useNight();
  useFocusEffect(useCallback(() => selectBuilding(null), []));
  // Everything that doesn't need the map still works.
  useEffect(() => setMapPhase('ready'), []);
  return (
    <View style={[styles.screen, night && styles.night]}>
      <MapLoading
        night={night}
        onRetry={() => {
          forgetCampusModel();
          setMapPhase('loading');
          void retry();
        }}
      />
      <MapControls
        noMap
        flat={false}
        night={night}
        onFlat={() => {}}
        inSight
        position={{ status: 'off' }}
        onMyPosition={() => {}}
        onHidePosition={() => {}}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.mapBackground },
  night: { backgroundColor: Colors.nightMap },
});
