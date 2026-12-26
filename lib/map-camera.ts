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
  /** The 2D map: straight down, north at the top, and roofs don't lean outward. */
  flat?: boolean;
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
    heading: view.flat ? 0 : Math.atan2(Math.sin(view.heading), Math.cos(view.heading)),
    tilt: view.flat ? 0 : clamp(view.tilt, 0, limits.maxTilt),
    flat: view.flat,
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

/** The ground under a point on the screen. Looking straight down, it's the same in 2D and 3D. */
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

/** Where a point in the model appears on the screen, or null when it's behind the camera. */
export function screenAt(
  { x, y, z }: { x: number; y: number; z: number },
  view: MapView,
  screen: Screen
): Point | null {
  const half = Math.tan((screen.fov * Math.PI) / 360);
  const east = x - view.x;
  const north = z - view.z;
  const sin = Math.sin(view.tilt);
  const cos = Math.cos(view.tilt);
  const ahead = -Math.sin(view.heading) * east + Math.cos(view.heading) * north;
  const aside = -Math.cos(view.heading) * east - Math.sin(view.heading) * north;
  const depth = view.flat ? view.distance : view.distance + ahead * sin - y * cos;
  if (depth < 0.05) return null;
  const up = ahead * cos + y * sin;
  return {
    x: ((1 + aside / (depth * half * (screen.width / screen.height))) / 2) * screen.width,
    y: ((1 - up / (depth * half)) / 2) * screen.height,
  };
}

/** Slides the map so the ground that was at `ground` sits under `point`. */
export function holdGround(ground: Ground, point: Point, view: MapView, screen: Screen): MapView {
  const now = groundAt(point, view, screen);
  return { ...view, x: view.x + ground.x - now.x, z: view.z + ground.z - now.z };
}

export type Area = { left: number; top: number; right: number; bottom: number };

/**
 * The closest view that shows every place inside `area` of the screen, keeping the map's angle. When the
 * map can't zoom out that far, it's the farthest view.
 */
export function fitView(places: Ground[], area: Area, view: MapView, screen: Screen, limits: Limits): MapView {
  return tryFit(places, area, view, screen, limits).view;
}

/** Fits the first group of places that the map can show whole, or else does its best with the last. */
export function fitFirst(groups: Ground[][], area: Area, view: MapView, screen: Screen, limits: Limits): MapView {
  let fitted = view;
  for (const places of groups) {
    if (places.length === 0) continue;
    const { view: next, whole } = tryFit(places, area, view, screen, limits);
    fitted = next;
    if (whole) break;
  }
  return fitted;
}

function tryFit(places: Ground[], area: Area, view: MapView, screen: Screen, limits: Limits) {
  const xs = places.map((place) => place.x);
  const zs = places.map((place) => place.z);
  const middle = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    z: (Math.min(...zs) + Math.max(...zs)) / 2,
  };
  const point = { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 };
  let fitted = view;
  for (let distance = limits.minDistance; ; distance *= 1.06) {
    fitted = limitView(
      holdGround(middle, point, { ...view, distance: Math.min(distance, limits.maxDistance) }, screen),
      limits
    );
    const inside = places.every((place) => {
      const at = screenAt({ ...place, y: 0 }, fitted, screen);
      return (
        at !== null &&
        at.x >= area.left &&
        at.x <= area.right &&
        at.y >= area.top &&
        at.y <= area.bottom
      );
    });
    if (inside || distance >= limits.maxDistance) return { view: fitted, whole: inside };
  }
}
