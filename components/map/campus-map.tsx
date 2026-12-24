/* eslint-disable react/no-unknown-property -- three.js elements, not HTML */
import { useGLTF } from '@react-three/drei/native';
import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import type { Object3D } from 'three';

import MODEL from '@/assets/models/uta_campus.glb';
import { Settings } from '@/constants/settings';
import { Colors } from '@/constants/theme';
import { prepareCampus } from '@/lib/campus-model';
import { cameraPlacement } from '@/lib/map-camera';
import { createMapGestures, type MapGestures } from '@/lib/map-gestures';

const { fov, open, limits, gestures: gestureSettings } = Settings.map;

/** Forgets a failed load, so the next try starts over. */
export const forgetCampusModel = () => useGLTF.clear(MODEL);

type Props = {
  onReady?: (scene: Object3D) => void;
  /** Called for every frame drawn. The map draws none while nothing changes. */
  onFrame?: () => void;
};

export function CampusMap({ onReady, onFrame }: Props) {
  const [gestures] = useState(() => createMapGestures(open, limits, gestureSettings));
  const redrawRef = useRef<() => void>(null);

  const onTouch = ({ nativeEvent }: GestureResponderEvent, lifted = false) => {
    // Some phones still list a finger in the event that says it lifted.
    const gone = lifted ? nativeEvent.changedTouches.map((touch) => touch.identifier) : [];
    const fingers = nativeEvent.touches
      .filter((touch) => !gone.includes(touch.identifier))
      .map((touch) => ({ id: touch.identifier, x: touch.pageX, y: touch.pageY }));
    gestures.touch(fingers, nativeEvent.timestamp);
    redrawRef.current?.();
  };

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => {
        gestures.resize({ width: layout.width, height: layout.height, fov });
        redrawRef.current?.();
      }}>
      <Canvas frameloop="demand" flat camera={{ fov, near: 0.05, far: 40 }}>
        <color attach="background" args={[Colors.mapBackground]} />
        <hemisphereLight args={['white', Colors.soft, 2]} />
        <directionalLight position={[4, 8, -3]} intensity={1.6} />
        <Suspense fallback={null}>
          <Campus onReady={onReady} />
        </Suspense>
        <Camera gestures={gestures} redrawRef={redrawRef} onFrame={onFrame} />
      </Canvas>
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
  onFrame,
}: {
  gestures: MapGestures;
  redrawRef: React.RefObject<(() => void) | null>;
  onFrame?: () => void;
}) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    redrawRef.current = () => invalidate();
    invalidate();
    return () => {
      redrawRef.current = null;
    };
  }, [invalidate, redrawRef]);

  useFrame(({ camera }, seconds) => {
    // After a pause the clock reports the whole pause, so cap it.
    const moving = gestures.step(Math.min(seconds, 0.05));
    const { position, up } = cameraPlacement(gestures.view);
    camera.position.set(...position);
    camera.up.set(...up);
    camera.lookAt(gestures.view.x, 0, gestures.view.z);
    onFrame?.();
    if (moving) invalidate();
  });
  return null;
}

function Campus({ onReady }: Pick<Props, 'onReady'>) {
  // No Draco or meshopt: the model uses neither, and Draco would be downloaded from another site.
  const { scene } = useGLTF(MODEL, false, false);
  const campus = useMemo(() => {
    prepareCampus(scene);
    return scene;
  }, [scene]);

  useEffect(() => onReady?.(campus), [campus, onReady]);

  // dispose={null}: the model stays loaded for the next visit to the tab.
  return <primitive object={campus} dispose={null} />;
}
