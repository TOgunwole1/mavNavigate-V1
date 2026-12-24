import {
  groundAt,
  holdGround,
  limitView,
  type Limits,
  type MapView,
  type Point,
  type Screen,
} from './map-camera.ts';

export type Finger = Point & { id: string | number };

export type GestureSettings = {
  /** Movement below this many points is a shaky finger, not a drag. */
  dragSlop: number;
  /** Two fingers must do this much before the map decides what they mean. */
  pinchSlop: number;
  tiltSlop: number;
  /** Radians of twist before the map starts to turn. */
  twistSlop: number;
  /** Radians of tilt for each point the fingers move. */
  tiltPerPoint: number;
  tapMs: number;
  doubleTapMs: number;
  doubleTapDistance: number;
  /** How much a double tap or two-finger tap zooms. */
  tapZoom: number;
  tapZoomSeconds: number;
  /** How long a glide takes to lose about two thirds of its speed. */
  glideSeconds: number;
  /** Fastest glide, in camera distances per second. */
  maxGlide: number;
};

type Pair = { center: Point; span: number; angle: number };
type Mode = 'idle' | 'waiting' | 'drag' | 'pinch' | 'tilt';

const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const shortAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

function pairOf([a, b]: Finger[]): Pair {
  return {
    center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    span: Math.max(between(a, b), 1),
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

/** Turns fingers on the screen into camera moves, the way Apple Maps does. */
export function createMapGestures(start: MapView, limits: Limits, settings: GestureSettings) {
  let view = limitView(start, limits);
  let screen: Screen = { width: 1, height: 1, fov: 40 };

  let fingers: Finger[] = [];
  /** Where the current fingers landed, or where the map decided what they mean. */
  let origin: Finger[] = [];
  let mode: Mode = 'idle';
  let turning = false;

  let touchedAt = 0;
  let mostFingers = 0;
  let moved = false;
  let lastTap: (Point & { at: number }) | null = null;

  let trail: { at: number; x: number; z: number }[] = [];
  let glide: { x: number; z: number } | null = null;
  let zoom: { point: Point; from: number; to: number; progress: number } | null = null;

  const set = (next: MapView) => {
    view = limitView(next, limits);
  };

  function rebase(next: Finger[], nextMode: Mode) {
    fingers = next;
    origin = next;
    mode = nextMode;
    turning = false;
    trail = [];
  }

  function drag(next: Finger, at: number) {
    const before = view;
    set(holdGround(groundAt(fingers[0], view, screen), next, view, screen));
    trail.push({ at, x: view.x - before.x, z: view.z - before.z });
    trail = trail.filter((step) => at - step.at < 100);
  }

  function decidePair(next: Finger[]): Mode {
    const first = pairOf(origin);
    const now = pairOf(next);
    const [a, b] = next.map((finger, i) => ({
      x: finger.x - origin[i].x,
      y: finger.y - origin[i].y,
    }));
    const spread = Math.abs(now.span - first.span);
    const twist = Math.abs(shortAngle(now.angle - first.angle));
    if (spread > settings.pinchSlop || twist > settings.twistSlop) return 'pinch';

    const vertical = (d: Point) => Math.abs(d.y) > Math.abs(d.x) * 1.5;
    const together = a.y * b.y > 0 && vertical(a) && vertical(b);
    const sideBySide = Math.abs(Math.cos(first.angle)) > 0.6;
    if (together && sideBySide) {
      return Math.min(Math.abs(a.y), Math.abs(b.y)) > settings.tiltSlop ? 'tilt' : 'waiting';
    }
    return between(now.center, first.center) > settings.tiltSlop ? 'pinch' : 'waiting';
  }

  function pinch(next: Finger[]) {
    const before = pairOf(fingers);
    const now = pairOf(next);
    let twist = shortAngle(now.angle - before.angle);
    if (!turning) {
      // Zooming always twists the fingers a little. Turn only once it's clearly meant.
      const total = shortAngle(now.angle - pairOf(origin).angle);
      turning = Math.abs(total) > settings.twistSlop;
      twist = 0;
    }
    const ground = groundAt(before.center, view, screen);
    const zoomed = limitView(
      {
        ...view,
        distance: (view.distance * before.span) / now.span,
        heading: view.heading - twist,
      },
      limits
    );
    set(holdGround(ground, now.center, zoomed, screen));
  }

  function move(next: Finger[], at: number) {
    if (mode === 'waiting') {
      const decided =
        next.length === 1
          ? between(next[0], origin[0]) > settings.dragSlop
            ? 'drag'
            : 'waiting'
          : decidePair(next);
      if (decided === 'waiting') return;
      moved = true;
      const twisted =
        decided === 'pinch' &&
        Math.abs(shortAngle(pairOf(next).angle - pairOf(origin).angle)) > settings.twistSlop;
      // Start from here, so passing the threshold doesn't make the map jump.
      rebase(next, decided);
      turning = twisted;
      return;
    }
    if (mode === 'drag') drag(next[0], at);
    if (mode === 'pinch') pinch(next);
    if (mode === 'tilt') {
      const change = pairOf(next).center.y - pairOf(fingers).center.y;
      set({ ...view, tilt: view.tilt - change * settings.tiltPerPoint });
    }
    fingers = next;
  }

  function zoomAt(point: Point, factor: number) {
    const to = limitView({ ...view, distance: view.distance * factor }, limits).distance;
    zoom = { point, from: view.distance, to, progress: 0 };
  }

  function release(at: number) {
    if (!moved && at - touchedAt < settings.tapMs) {
      if (mostFingers === 2) {
        zoomAt(pairOf(fingersAtMost).center, settings.tapZoom);
      } else if (mostFingers === 1) {
        const tap = { x: fingers[0].x, y: fingers[0].y, at };
        const second =
          lastTap !== null &&
          at - lastTap.at < settings.doubleTapMs &&
          between(tap, lastTap) < settings.doubleTapDistance;
        if (second) zoomAt(tap, 1 / settings.tapZoom);
        lastTap = second ? null : tap;
      }
      return;
    }
    // A finger that stopped before lifting shouldn't throw the map.
    const steps = trail.filter((step) => at - step.at < 80);
    if (mode !== 'drag' || steps.length < 2) return;
    const seconds = Math.max(at - steps[0].at, 16) / 1000;
    const x = steps.slice(1).reduce((sum, step) => sum + step.x, 0) / seconds;
    const z = steps.slice(1).reduce((sum, step) => sum + step.z, 0) / seconds;
    const slow = Math.min(1, (settings.maxGlide * view.distance) / Math.max(Math.hypot(x, z), 1e-9));
    glide = { x: x * slow, z: z * slow };
  }

  let fingersAtMost: Finger[] = [];

  return {
    get view() {
      return view;
    },

    resize(next: Screen) {
      screen = next;
    },

    /** Every finger on the map now, and when, in milliseconds. */
    touch(all: Finger[], at: number) {
      const next = all.slice(0, 2);
      const same =
        next.length === fingers.length && next.every((finger, i) => finger.id === fingers[i].id);
      if (same) {
        if (next.length > 0) move(next, at);
        return;
      }
      glide = null;
      zoom = null;
      if (fingers.length === 0) {
        touchedAt = at;
        mostFingers = 0;
        moved = false;
      }
      if (next.length === 0) {
        release(at);
        rebase([], 'idle');
        return;
      }
      if (all.length >= mostFingers) {
        mostFingers = all.length;
        fingersAtMost = next;
      }
      // A finger was added or lifted: start again from where the fingers are.
      rebase(next, 'waiting');
    },

    /** The phone took the touch away, such as for a call. */
    cancel() {
      glide = null;
      zoom = null;
      moved = true;
      rebase([], 'idle');
    },

    /** Moves a glide or tap zoom along. Returns whether another frame is needed. */
    step(seconds: number): boolean {
      if (glide) {
        const fade = Math.exp(-seconds / settings.glideSeconds);
        const reach = settings.glideSeconds * (1 - fade);
        const before = view;
        set({ ...view, x: view.x + glide.x * reach, z: view.z + glide.z * reach });
        glide = { x: glide.x * fade, z: glide.z * fade };
        const stuck = view.x === before.x && view.z === before.z;
        if (stuck || Math.hypot(glide.x, glide.z) < view.distance * 0.01) glide = null;
      }
      if (zoom) {
        zoom.progress = Math.min(1, zoom.progress + seconds / settings.tapZoomSeconds);
        const eased = 1 - (1 - zoom.progress) ** 3;
        const ground = groundAt(zoom.point, view, screen);
        const distance = zoom.from * (zoom.to / zoom.from) ** eased;
        set(holdGround(ground, zoom.point, { ...view, distance }, screen));
        if (zoom.progress === 1) zoom = null;
      }
      return glide !== null || zoom !== null;
    },
  };
}

export type MapGestures = ReturnType<typeof createMapGestures>;
