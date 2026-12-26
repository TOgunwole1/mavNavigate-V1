/* eslint-disable react/no-unknown-property -- three.js elements, not HTML */
import { useFrame } from '@react-three/fiber/native';
import { useRef, useState } from 'react';
import { DoubleSide, type BufferAttribute } from 'three';

import { Settings } from '@/constants/settings';
import { Colors } from '@/constants/theme';
import type { Ground } from '@/lib/map-camera';
import type { MapGestures } from '@/lib/map-gestures';
import { drawRibbon, ribbonSize } from '@/lib/route-ribbon';

const { width, edge } = Settings.route;

type Props = { line: Ground[]; gestures: MapGestures; color?: string; edgeColor?: string };

/** The route on the ground. It shows through buildings, and stays as wide when the map zooms. */
export function RouteLine({ color = Colors.blue, edgeColor = Colors.white, ...props }: Props) {
  // A new line has another number of points, so it gets new buffers.
  return (
    <>
      <Ribbon key={`edge-${props.line.length}`} {...props} points={width + 2 * edge} color={edgeColor} order={10} />
      <Ribbon key={`line-${props.line.length}`} {...props} points={width} color={color} order={11} />
    </>
  );
}

function Ribbon({ line, gestures, points, color, order }: Pick<Props, 'line' | 'gestures'> & { points: number; color: string; order: number }) {
  const attribute = useRef<BufferAttribute>(null);
  const drawn = useRef<{ line: Ground[]; size: number } | null>(null);
  const [corners] = useState(() => new Float32Array(ribbonSize(line.length)));

  // Runs before the camera draws the frame.
  useFrame(() => {
    const { view, screen } = gestures;
    if (!attribute.current) return;
    const size =
      (points * 2 * view.distance * Math.tan((screen.fov * Math.PI) / 360)) / screen.height;
    const last = drawn.current;
    if (last?.line === line && Math.abs(size / last.size - 1) < 0.02) return;
    drawn.current = { line, size };
    drawRibbon(line, size, attribute.current.array as Float32Array);
    attribute.current.needsUpdate = true;
  });

  return (
    <mesh frustumCulled={false} renderOrder={order}>
      <bufferGeometry>
        <bufferAttribute ref={attribute} attach="attributes-position" args={[corners, 3]} />
      </bufferGeometry>
      {/* "Transparent" makes it draw after every building. */}
      <meshBasicMaterial
        color={color}
        side={DoubleSide}
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}
