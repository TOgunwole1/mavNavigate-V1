import type { Ground } from './map-camera.ts';

const CORNERS = 12;
/** Triangles for each point (a round joint) and each stretch between two points. */
const TRIANGLES = CORNERS + 2;

export const ribbonSize = (points: number) => Math.max(0, points * TRIANGLES - 2) * 9;

/** Fills `into` with flat triangles that draw a line of this width on the ground, with round ends. */
export function drawRibbon(line: Ground[], width: number, into: Float32Array) {
  const half = width / 2;
  let i = 0;
  const corner = (x: number, z: number) => {
    into[i++] = x;
    into[i++] = 0;
    into[i++] = z;
  };
  line.forEach(({ x, z }, index) => {
    for (let n = 0; n < CORNERS; n++) {
      const a = (n / CORNERS) * 2 * Math.PI;
      const b = ((n + 1) / CORNERS) * 2 * Math.PI;
      corner(x, z);
      corner(x + Math.cos(a) * half, z + Math.sin(a) * half);
      corner(x + Math.cos(b) * half, z + Math.sin(b) * half);
    }
    const next = line[index + 1];
    if (!next) return;
    const length = Math.hypot(next.x - x, next.z - z) || 1;
    const aside = { x: (-(next.z - z) / length) * half, z: ((next.x - x) / length) * half };
    corner(x + aside.x, z + aside.z);
    corner(x - aside.x, z - aside.z);
    corner(next.x + aside.x, next.z + aside.z);
    corner(next.x + aside.x, next.z + aside.z);
    corner(x - aside.x, z - aside.z);
    corner(next.x - aside.x, next.z - aside.z);
  });
}
