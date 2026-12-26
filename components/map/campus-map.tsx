/* eslint-disable react/no-unknown-property -- three.js elements, not HTML */
import { useGLTF } from '@react-three/drei/native';
import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { Suspense, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { Object3D } from 'three';

import MODEL from '@/assets/models/uta_campus.glb';
import { MapLabel } from '@/components/map/map-labels';
import { MapPointer } from '@/components/map/map-pointer';
import { MyPositionDot } from '@/components/map/my-position-dot';
import { RouteLine } from '@/components/map/route-line';
import { useMapOverlay } from '@/components/map/use-map-overlay';
import { Settings } from '@/constants/settings';
import { Colors, FlatMapColors, GroundColors } from '@/constants/theme';
import { pickBuilding } from '@/lib/building-picker';
import { BUILDINGS } from '@/lib/buildings';
import { drawFlat, prepareCampus } from '@/lib/campus-model';
import { fitView, screenAt, type Ground, type MapView, type Point, type Screen } from '@/lib/map-camera';
import { createMapCameras } from '@/lib/map-cameras';
import { createMapGestures, type MapGestures } from '@/lib/map-gestures';
import type { Selection } from '@/lib/map-selection';

const { fov, open, limits, focus, fingerRadius, gestures: gestureSettings } = Settings.map;
const { clear: clearPart, follow: followSettings } = Settings.route;

/** Forgets a failed load, so the next try starts over. */
export const forgetCampusModel = () => useGLTF.clear(MODEL);

type Props = {
  /** The 2D map. */
  flat: boolean;
  selection: Selection | null;
  /** The student's place on campus. A new one with `center` moves the map there. */
  here: Ground | null;
  centerHere: boolean;
  /** The route to draw. A new one moves the map until all of it shows, unless `following`. */
  route: Ground[] | null;
  /** On the way: keeps the student in view. `bearing` is the way they're going. */
  following: boolean;
  bearing?: number;
  /** A tap on a building, or on open ground (null). */
  onPick: (id: number | null) => void;
  onReady?: (scene: Object3D) => void;
  /** Called for every frame drawn. The map draws none while nothing changes. */
  onFrame?: () => void;
};

export function CampusMap({
  flat,
  selection,
  here,
  centerHere,
  route,
  following,
  bearing,
  onPick,
  onReady,
  onFrame,
}: Props) {
  const sceneRef = useRef<Object3D>(null);
  const redrawRef = useRef<() => void>(null);
  const [gestures] = useState(() => createMapGestures(open, limits, gestureSettings));

  // Listens once: starting again would drop a tap that is still waiting to be a double tap.
  const onTap = useEffectEvent((point: Point) => {
    const { view, screen } = gestures;
    if (sceneRef.current) onPick(pickBuilding(sceneRef.current, point, view, screen, fingerRadius));
  });
  useEffect(() => gestures.listen((point) => onTap(point)), [gestures]);

  const { places, herePlace, shown, follow } = useMapOverlay(here, selection?.id, bearing);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (flat === Boolean(gestures.view.flat)) return;
    const [x, y, z] = selection ? BUILDINGS[selection.id].label_point : [];
    gestures.setFlat(flat, selection ? { x: x!, y: y!, z: z! } : undefined);
    if (sceneRef.current) drawFlat(sceneRef.current, flat && FlatMapColors);
    redrawRef.current?.();
  }, [flat, gestures, selection]);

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

  const onLoaded = useCallback(
    (scene: Object3D) => {
      sceneRef.current = scene;
      drawFlat(scene, Boolean(gestures.view.flat) && FlatMapColors);
      onReady?.(scene);
    },
    [gestures, onReady]
  );

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => {
        gestures.resize({ width: layout.width, height: layout.height, fov });
        redrawRef.current?.();
      }}>
      <Canvas frameloop="demand" flat>
        <color
          attach="background"
          args={[flat ? FlatMapColors.ground.Ground_Base : Colors.mapBackground]}
        />
        <hemisphereLight args={['white', Colors.surface, 2.4]} />
        <directionalLight position={[4, 8, -3]} intensity={1.2} />
        <Suspense fallback={null}>
          <Campus onLoaded={onLoaded} />
        </Suspense>
        {route && <RouteLine line={route} gestures={gestures} />}
        <Camera gestures={gestures} redrawRef={redrawRef} follow={follow} onFrame={onFrame} />
      </Canvas>
      {/* Screen readers use search instead: these names move with the map. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.overlay]}>
        {shown.map(
          (id) =>
            id !== selection?.id && (
              <MapLabel key={id} id={id} name={BUILDINGS[id].name} places={places} />
            )
        )}
        {here && <MyPositionDot place={herePlace} going={following} />}
        {selection && <MapPointer key={selection.id} id={selection.id} places={places} />}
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
  onFrame,
}: {
  gestures: MapGestures;
  redrawRef: React.RefObject<(() => void) | null>;
  follow: (view: MapView, screen: Screen) => void;
  onFrame?: () => void;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const [aim] = useState(createMapCameras);

  useEffect(() => {
    redrawRef.current = () => invalidate();
    invalidate();
    return () => {
      redrawRef.current = null;
    };
  }, [invalidate, redrawRef]);

  // A priority of 1 means that this draws the frame, with the 2D or the 3D camera.
  useFrame(({ gl, scene }, seconds) => {
    // After a pause the clock reports the whole pause, so cap it.
    const moving = gestures.step(Math.min(seconds, 0.05));
    gl.render(scene, aim(gestures.view, gestures.screen));
    follow(gestures.view, gestures.screen);
    onFrame?.();
    if (moving) invalidate();
  }, 1);
  return null;
}

function Campus({ onLoaded }: { onLoaded: (scene: Object3D) => void }) {
  // No Draco or meshopt: the model uses neither, and Draco would be downloaded from another site.
  const { scene } = useGLTF(MODEL, false, false);
  // Not useMemo: React Compiler removes it, and preparing again on a tap undoes the 2D style.
  const [campus] = useState(() => {
    prepareCampus(scene, GroundColors);
    return scene;
  });

  const loaded = useEffectEvent(onLoaded);
  useEffect(() => loaded(campus), [campus]);

  // dispose={null}: the model stays loaded for the next visit to the tab.
  return <primitive object={campus} dispose={null} />;
}

const styles = StyleSheet.create({ overlay: { overflow: 'hidden' } });
