/* eslint-disable react/no-unknown-property -- three.js elements, not HTML */
import { useGLTF } from '@react-three/drei/native';
import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { Suspense, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { Object3D } from 'three';

import MODEL from '@/assets/models/uta_campus.glb';
import { ClassMarker } from '@/components/map/class-marker';
import { MapLabel } from '@/components/map/map-labels';
import { MapMarker, markerPlace } from '@/components/map/map-marker';
import { MapPointer } from '@/components/map/map-pointer';
import { MyPositionDot } from '@/components/map/my-position-dot';
import { RouteLine } from '@/components/map/route-line';
import { ShuttleSpots, type ShuttleDrawing } from '@/components/map/shuttle-spots';
import { useMapOverlay } from '@/components/map/use-map-overlay';
import { Settings } from '@/constants/settings';
import { Colors, FlatMapColors, SolidMapColors } from '@/constants/theme';
import { useNight } from '@/hooks/useNight';
import { pickBuilding } from '@/lib/building-picker';
import { BUILDINGS } from '@/lib/buildings';
import {
  drawFlat,
  fadeFlat,
  fadeSolid,
  lighter,
  paintBuildings,
  paintCampus,
  prepareCampus,
  setRise,
} from '@/lib/campus-model';
import { fitFirst, fitView, screenAt, type Ground, type MapView, type Point, type Screen } from '@/lib/map-camera';
import { createHaze, createMapCameras } from '@/lib/map-cameras';
import { createMapGestures, type MapGestures } from '@/lib/map-gestures';
import type { Selection } from '@/lib/map-selection';
import type { DayStop } from '@/lib/my-schedule';
import type { Marker } from '@/lib/reports';

const { fov, open, opening, haze, limits, focus, fingerRadius, gestures: gestureSettings } = Settings.map;
const { clear: clearPart, follow: followSettings } = Settings.route;
const { clear: dayPart, fade, roofLighter } = Settings.schedule;
const { clear: shuttlePart } = Settings.pulse.shuttleOnMap;

/** The opening plays once each time the app starts. */
let opened = false;

const NO_STOPS: DayStop[] = [];

/** Forgets a failed load, so the next try starts over. */
export const forgetCampusModel = () => useGLTF.clear(MODEL);

type Props = {
  /** The 2D map. */
  flat: boolean;
  selection: Selection | null;
  /** Live conditions, the ones that matter most first. */
  markers: Marker[];
  /** The student's place on campus. A new one with `center` moves the map there. */
  here: Ground | null;
  centerHere: boolean;
  /** The route to draw. A new one moves the map until all of it shows, unless `following`. */
  route: Ground[] | null;
  /** The shuttle to draw. A new line moves the map until all of it shows, or else its next bus. */
  shuttle: ShuttleDrawing | null;
  /**
   * My schedule: the class buildings of one day, in color, while the rest of campus fades. A new list moves
   * the map until all of them show. Null when it's off.
   */
  classes: DayStop[] | null;
  /** On the way: keeps the student in view. `bearing` is the way they're going. */
  following: boolean;
  bearing?: number;
  /** A tap on a building, or on open ground (null). */
  onPick: (id: number | null) => void;
  onMarker: (id: number) => void;
  onReady?: (scene: Object3D) => void;
  /** The first frame with the campus in it is on the screen. */
  onShown: () => void;
  /** Called for every frame drawn. The map draws none while nothing changes. */
  onFrame?: () => void;
};

export function CampusMap({
  flat,
  selection,
  markers,
  here,
  centerHere,
  route,
  shuttle,
  classes,
  following,
  bearing,
  onPick,
  onMarker,
  onReady,
  onShown,
  onFrame,
}: Props) {
  const sceneRef = useRef<Object3D>(null);
  const redrawRef = useRef<() => void>(null);
  const [gestures] = useState(() => createMapGestures(open, limits, gestureSettings));

  const spots = useMemo(() => (shuttle ? [...shuttle.stops, ...shuttle.buses] : []), [shuttle]);
  const chosenId = selection?.id;
  // A chosen building has the map to itself, with its class if it has one.
  const stops = useMemo(
    () => (classes ?? NO_STOPS).filter(({ building }) => chosenId === undefined || building === chosenId),
    [chosenId, classes]
  );
  const { places, stopPlaces, wideStops, stopAt, herePlace, spotPlaces, shown, markerPlaces, shownMarkers, markerAt, follow } = useMapOverlay(
    here,
    markers,
    spots,
    stops,
    // Its class marker takes the place of the pointer.
    stops.length > 0 ? undefined : chosenId,
    bearing
  );
  const reducedMotion = useReducedMotion();
  useEffect(() => redrawRef.current?.(), [markers, spots, stops]);

  // Listens once: starting again would drop a tap that is still waiting to be a double tap.
  const onTap = useEffectEvent((point: Point) => {
    const { view, screen } = gestures;
    const building = stopAt(point);
    if (building !== null) {
      onPick(building);
      return;
    }
    const marker = markers.find(({ id }) => id === markerAt(point));
    if (marker) {
      // Its sheet covers the lower half, so bring the marker clear of it.
      const at = screenAt(markerPlace(marker), view, screen);
      if (!at || at.y > screen.height * 0.45) {
        const middle = { x: screen.width * focus.across, y: screen.height * focus.down };
        gestures.flyTo(markerPlace(marker), middle, view.distance, reducedMotion ? 0 : focus.seconds);
        redrawRef.current?.();
      }
      onMarker(marker.id);
      return;
    }
    if (sceneRef.current) onPick(pickBuilding(sceneRef.current, point, view, screen, fingerRadius));
  });
  useEffect(() => gestures.listen((point) => onTap(point)), [gestures]);

  const night = useNight();
  const faded = classes !== null;
  const look = useMemo(() => {
    const colors = SolidMapColors[night ? 'night' : 'day'];
    return faded ? fadeSolid(colors, colors.background, fade) : colors;
  }, [faded, night]);
  const flatLook = useMemo(() => {
    const colors = FlatMapColors[night ? 'night' : 'day'];
    return faded ? fadeFlat(colors, colors.ground.Ground_Base, fade) : colors;
  }, [faded, night]);
  /** How far the opening is, from 0 to 1, or null when it isn't playing. */
  const openingRef = useRef<number | null>(null);
  const [arriving, setArriving] = useState(!opened);
  const endOpening = useCallback(() => {
    opened = true;
    openingRef.current = null;
    if (sceneRef.current) setRise(sceneRef.current, 1);
    setArriving(false);
  }, []);

  useEffect(() => {
    if (flat === Boolean(gestures.view.flat)) return;
    const [x, y, z] = selection ? BUILDINGS[selection.id].label_point : [];
    // Ends the opening with the next frame.
    if (openingRef.current !== null) openingRef.current = 1;
    gestures.setFlat(flat, selection ? { x: x!, y: y!, z: z! } : undefined);
    if (sceneRef.current) drawFlat(sceneRef.current, flat && flatLook);
    redrawRef.current?.();
  }, [flat, flatLook, gestures, selection]);

  const onLook = useEffectEvent(() => {
    if (!sceneRef.current) return;
    drawFlat(sceneRef.current, false);
    paintCampus(sceneRef.current, look);
    drawFlat(sceneRef.current, flat && flatLook);
    redrawRef.current?.();
  });
  useEffect(() => onLook(), [look]);

  const [campus, setCampus] = useState<Object3D | null>(null);
  useEffect(() => {
    if (!campus) return;
    const paints = (classes ?? NO_STOPS).map(({ building, classes: [first] }) => {
      const walls = Colors[first.color];
      return [building, { walls, roofs: lighter(walls, roofLighter) }] as const;
    });
    paintBuildings(campus, new Map(paints), flat);
    redrawRef.current?.();
  }, [campus, classes, flat]);

  const fitClasses = useEffectEvent((day: DayStop[]) => {
    const { view, screen } = gestures;
    const area = {
      left: screen.width * dayPart.left,
      top: screen.height * dayPart.top,
      right: screen.width * dayPart.right,
      bottom: screen.height * dayPart.bottom,
    };
    const grounds = day.map(({ building }) => {
      const [x, , z] = BUILDINGS[building].label_point;
      return { x, z };
    });
    const fitted = fitView(grounds, area, view, screen, { ...limits, minDistance: focus.closest });
    gestures.flyToView(fitted, reducedMotion ? 0 : focus.seconds);
    redrawRef.current?.();
  });
  useEffect(() => {
    // Not before the model is there: by then the screen's size is known too.
    if (campus && classes && classes.length > 0) fitClasses(classes);
  }, [campus, classes]);

  useEffect(() => {
    if (selection) {
      const [x, y, z] = BUILDINGS[selection.id].label_point;
      const { view, screen } = gestures;
      const at = screenAt({ x, y, z }, view, screen);
      const clear =
        at !== null &&
        at.x > screen.width * 0.15 &&
        at.x < screen.width * 0.85 &&
        at.y > screen.height * 0.24 &&
        at.y < screen.height * 0.55;
      if (selection.center || !clear) {
        const distance = selection.center ? Math.min(view.distance, focus.closest) : view.distance;
        const point = { x: screen.width * focus.across, y: screen.height * focus.down };
        gestures.flyTo({ x, z }, point, distance, reducedMotion ? 0 : focus.seconds);
      }
    }
    redrawRef.current?.();
  }, [gestures, reducedMotion, selection]);

  useEffect(() => {
    if (here && centerHere) {
      const { view, screen } = gestures;
      const middle = { x: screen.width / 2, y: screen.height / 2 };
      const distance = Math.min(view.distance, focus.closest);
      gestures.flyTo(here, middle, distance, reducedMotion ? 0 : focus.seconds);
    }
    redrawRef.current?.();
  }, [centerHere, gestures, here, reducedMotion]);

  useEffect(() => {
    if (route && !following) {
      const { view, screen } = gestures;
      const area = {
        left: screen.width * clearPart.left,
        top: screen.height * clearPart.top,
        right: screen.width * clearPart.right,
        bottom: screen.height * clearPart.bottom,
      };
      const fitted = fitView(route, area, view, screen, limits);
      gestures.flyToView(fitted, reducedMotion ? 0 : focus.seconds);
    }
    redrawRef.current?.();
  }, [following, gestures, reducedMotion, route]);

  const shuttleStops = shuttle?.stops;
  const fitShuttle = useEffectEvent(() => {
    if (!shuttle) return;
    const { view, screen } = gestures;
    const area = {
      left: screen.width * shuttlePart.left,
      top: screen.height * shuttlePart.top,
      right: screen.width * shuttlePart.right,
      bottom: screen.height * shuttlePart.bottom,
    };
    // Most routes are longer than the map can show. Then it's the bus and its stop, the bus, or the stop.
    const { line, stops, next } = shuttle;
    const groups = [[...line, ...stops], next, ...next.map((place) => [place])];
    const fitted = fitFirst(groups, area, view, screen, {
      ...limits,
      minDistance: open.distance,
    });
    gestures.flyToView(fitted, reducedMotion ? 0 : focus.seconds);
    redrawRef.current?.();
  });
  useEffect(() => {
    // Only for another route: its buses move all the time.
    if (shuttleStops) fitShuttle();
  }, [shuttleStops]);

  const touchedAt = useRef(0);
  useEffect(() => {
    // Leave the map alone for a while after the student moves it.
    if (here && following && Date.now() - touchedAt.current > followSettings.afterTouchMs) {
      const { view, screen } = gestures;
      const point = {
        x: screen.width * followSettings.across,
        y: screen.height * followSettings.down,
      };
      const distance = Math.min(view.distance, followSettings.distance);
      gestures.flyTo(here, point, distance, reducedMotion ? 0 : focus.seconds);
    }
    redrawRef.current?.();
  }, [bearing, following, gestures, here, reducedMotion]);

  const onTouch = ({ nativeEvent }: GestureResponderEvent, lifted = false) => {
    // Some phones still list a finger in the event that says it lifted.
    const gone = lifted ? nativeEvent.changedTouches.map((touch) => touch.identifier) : [];
    const fingers = nativeEvent.touches
      .filter((touch) => !gone.includes(touch.identifier))
      .map((touch) => ({ id: touch.identifier, x: touch.pageX, y: touch.pageY }));
    touchedAt.current = Date.now();
    gestures.touch(fingers, nativeEvent.timestamp);
    redrawRef.current?.();
  };

  const onLoaded = (scene: Object3D) => {
    sceneRef.current = scene;
    setCampus(scene);
    prepareCampus(scene, look);
    drawFlat(scene, Boolean(gestures.view.flat) && flatLook);
    if (opened || reducedMotion || flat || selection || route || here || classes) endOpening();
    else {
      setRise(scene, 0);
      openingRef.current = 0;
      gestures.openFrom(opening, opening.seconds);
    }
    onReady?.(scene);
  };

  const shownOnce = useRef(false);
  const drew = () => {
    onFrame?.();
    if (!campus || shownOnce.current) return;
    shownOnce.current = true;
    onShown();
  };

  /** Moves the opening along. Returns whether another frame is needed. */
  const stepOpening = useCallback(
    (seconds: number) => {
      if (openingRef.current === null || !sceneRef.current) return false;
      const progress = openingRef.current + seconds / opening.seconds;
      if (progress >= 1) {
        endOpening();
        return false;
      }
      openingRef.current = progress;
      const part = (progress - opening.riseFrom) / (opening.riseTo - opening.riseFrom);
      setRise(sceneRef.current, Math.min(1, Math.max(0, part)) ** 0.6);
      return true;
    },
    [endOpening]
  );

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => {
        gestures.resize({ width: layout.width, height: layout.height, fov });
        redrawRef.current?.();
      }}>
      <Suspense fallback={null}>
        <LoadCampus onLoaded={onLoaded} />
      </Suspense>
      <Canvas frameloop="demand" flat>
        <color
          attach="background"
          args={[flat ? flatLook.ground.Ground_Base : look.background]}
        />
        <hemisphereLight args={[look.sky, look.bounce, look.skyStrength]} />
        <directionalLight color={look.sun} position={[5, 8, -6]} intensity={look.sunStrength} />
        {/* dispose={null}: the model stays loaded for the next visit to the tab. */}
        {campus && <primitive object={campus} dispose={null} />}
        {route && <RouteLine line={route} gestures={gestures} />}
        {shuttle && shuttle.line.length > 0 && (
          <RouteLine
            line={shuttle.line}
            gestures={gestures}
            color={shuttle.color}
            edgeColor={shuttle.light ? Colors.text : Colors.white}
          />
        )}
        <Camera gestures={gestures} redrawRef={redrawRef} follow={follow} step={stepOpening} background={look.background} onFrame={drew} />
      </Canvas>
      {/* Screen readers use search instead: these names move with the map. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.overlay]}>
        {shown.map(
          (id) =>
            !arriving &&
            (id !== chosenId || stops.length > 0) && (
              <MapLabel
                key={id}
                id={id}
                name={BUILDINGS[id].name}
                places={places}
                night={night}
                faded={faded && !stops.some(({ building }) => building === id)}
              />
            )
        )}
        {!arriving &&
          markers.map(
            (marker) =>
              shownMarkers.includes(marker.id) && (
                <MapMarker key={marker.id} marker={marker} places={markerPlaces} />
              )
          )}
        {!arriving &&
          // The first class of the day on top.
          [...stops].reverse().map((stop) => (
            <ClassMarker
              key={stop.building}
              stop={stop}
              wide={wideStops.includes(stop.building)}
              places={stopPlaces}
            />
          ))}
        {shuttle && !arriving && <ShuttleSpots shuttle={shuttle} places={spotPlaces} />}
        {here && <MyPositionDot place={herePlace} going={following} />}
        {selection && stops.length === 0 && <MapPointer key={selection.id} id={selection.id} places={places} />}
      </View>
      {/* Takes every touch, so the canvas never moves the camera itself. */}
      <View
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderStart={(event) => onTouch(event)}
        onResponderMove={(event) => onTouch(event)}
        onResponderEnd={(event) => onTouch(event, true)}
        onResponderTerminate={() => gestures.cancel()}
      />
    </View>
  );
}

function Camera({
  gestures,
  redrawRef,
  follow,
  step,
  background,
  onFrame,
}: {
  gestures: MapGestures;
  redrawRef: React.RefObject<(() => void) | null>;
  follow: (view: MapView, screen: Screen) => void;
  step: (seconds: number) => boolean;
  background: string;
  onFrame: () => void;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const [aim] = useState(createMapCameras);
  const [addHaze] = useState(() => createHaze(haze));

  useEffect(() => {
    const redraw = () => invalidate();
    redrawRef.current = redraw;
    invalidate();
    return () => {
      // A new canvas can start before the old one is cleaned up, and then this is the new one's.
      if (redrawRef.current === redraw) redrawRef.current = null;
    };
  }, [invalidate, redrawRef]);

  // A priority of 1 means that this draws the frame, with the 2D or the 3D camera.
  useFrame(({ gl, scene }, seconds) => {
    // After a pause the clock reports the whole pause, so cap it.
    const passed = Math.min(seconds, 0.05);
    const rising = step(passed);
    const moving = gestures.step(passed) || rising;
    addHaze(scene, gestures.view, background);
    gl.render(scene, aim(gestures.view, gestures.screen));
    follow(gestures.view, gestures.screen);
    onFrame();
    if (moving) invalidate();
  }, 1);
  return null;
}

/**
 * Loads the model. Keep this outside the canvas, and let nothing inside the canvas suspend: after a
 * wait, React draws in steps, and a canvas stopped between two steps makes the app crash with "nested
 * a 'NavigationContainer'". On phones, both of them keep the router's contexts in the same place.
 */
function LoadCampus({ onLoaded }: { onLoaded: (scene: Object3D) => void }) {
  // No Draco or meshopt: the model uses neither, and Draco would be downloaded from another site.
  const { scene } = useGLTF(MODEL, false, false);
  const loaded = useEffectEvent(onLoaded);
  useEffect(() => {
    loaded(scene);
  }, [scene]);
  return null;
}

const styles = StyleSheet.create({ overlay: { overflow: 'hidden' } });
