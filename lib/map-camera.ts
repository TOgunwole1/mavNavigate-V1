/**
 * The map's camera as plain numbers, so it can be tested without a phone.
 * In the model, Y is up, north is +Z and east is -X. Angles are in radians.
 */
export type MapView = {
  /** The ground point in the middle of the screen. */
  x: number;
  z: number;
  /** From the camera to that point. */
  distance: number;
  /** The compass direction the camera faces: 0 is north, clockwise. */
  heading: number;
  /** 0 looks straight down. */
  tilt: number;
};

export type Screen = { width: number; height: number; fov: number };
export type Point = { x: number; y: number };
export type Ground = { x: number; z: number };

export type Limits = {
  minDistance: number;
  maxDistance: number;
  maxTilt: number;
  west: number;
  east: number;
  south: number;
  north: number;
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function limitView(view: MapView, limits: Limits): MapView {
  return {
    x: clamp(view.x, limits.east, limits.west),
    z: clamp(view.z, limits.south, limits.north),
    distance: clamp(view.distance, limits.minDistance, limits.maxDistance),
    heading: Math.atan2(Math.sin(view.heading), Math.cos(view.heading)),
    tilt: clamp(view.tilt, 0, limits.maxTilt),
  };
}

export function cameraPlacement({ x, z, distance, heading, tilt }: MapView) {
  const forward = { x: -Math.sin(heading), z: Math.cos(heading) };
  const back = distance * Math.sin(tilt);
  return {
    position: [x - forward.x * back, distance * Math.cos(tilt), z - forward.z * back] as const,
    /** The top of the screen. Pointing it forward keeps the camera steady when it looks straight down. */
    up: [
      forward.x * Math.cos(tilt),
      Math.sin(tilt),
      forward.z * Math.cos(tilt),
    ] as const,
  };
}

/** Near the horizon a small movement covers a huge distance, so rays stop at this angle. */
const STEEPEST_RAY = (75 * Math.PI) / 180;

/** The ground under a point on the screen. */
export function groundAt(point: Point, view: MapView, screen: Screen): Ground {
  const half = Math.tan((screen.fov * Math.PI) / 360);
  const right = ((2 * point.x) / screen.width - 1) * half * (screen.width / screen.height);
  const highest = Math.tan(STEEPEST_RAY - Math.min(view.tilt, STEEPEST_RAY));
  const up = Math.min((1 - (2 * point.y) / screen.height) * half, highest);

  const sin = Math.sin(view.tilt);
  const cos = Math.cos(view.tilt);
  const reach = (view.distance * cos) / (cos - up * sin);
  const ahead = reach * (sin + up * cos) - view.distance * sin;
  const aside = reach * right;
  return {
    x: view.x - Math.sin(view.heading) * ahead - Math.cos(view.heading) * aside,
    z: view.z + Math.cos(view.heading) * ahead - Math.sin(view.heading) * aside,
  };
}

/** Slides the map so the ground that was at `ground` sits under `point`. */
export function holdGround(ground: Ground, point: Point, view: MapView, screen: Screen): MapView {
  const now = groundAt(point, view, screen);
  return { ...view, x: view.x + ground.x - now.x, z: view.z + ground.z - now.z };
}
