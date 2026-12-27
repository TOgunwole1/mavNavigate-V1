import type { Ground } from './map-camera.ts';

const CORNERS = 12;
/** Triangles for each point (a round joint) and each stretch between two points. */
const TRIANGLES = CORNERS + 2;

/** Drops the points that a line this close would pass anyway, so a long one stays quick to draw. */
export function simplify(line: Ground[], within: number): Ground[] {
  if (line.length < 3) return line;
  const keep = new Set([0, line.length - 1]);
  const parts = [[0, line.length - 1]];
  for (let part = parts.pop(); part; part = parts.pop()) {
    const [from, to] = part;
    let farthest = 0;
    let off = within;
    for (let i = from + 1; i < to; i++) {
      const away = distanceTo(line[i], line[from], line[to]);
      if (away <= off) continue;
      farthest = i;
      off = away;
    }
    if (farthest === 0) continue;
    keep.add(farthest);
    parts.push([from, farthest], [farthest, to]);
  }
  return line.filter((_, index) => keep.has(index));
}

/** From a point to the stretch between two others. A loop starts and ends in one place. */
function distanceTo(point: Ground, a: Ground, b: Ground) {
  const [x, z] = [b.x - a.x, b.z - a.z];
  const length = x * x + z * z;
  const along = length === 0 ? 0 : ((point.x - a.x) * x + (point.z - a.z) * z) / length;
  const at = Math.min(1, Math.max(0, along));
  return Math.hypot(point.x - a.x - at * x, point.z - a.z - at * z);
}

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
