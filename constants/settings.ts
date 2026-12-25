/** Numbers that may change. Keep them here, never inside a screen. */
export const Settings = {
  /** Give up on a request after this long. */
  requestTimeoutMs: 15_000,
  /** The same, for requests that send photos. */
  uploadTimeoutMs: 60_000,
  /** Refresh the access token this long before it expires. */
  refreshEarlyMs: 30_000,
  /** The 3D map's camera, in model units (1 is about 225 m) and radians. */
  map: {
    fov: 40,
    /** Where the map opens: near the Central Library, facing north. */
    open: { x: 0.2, z: 0, distance: 3.4, heading: 0, tilt: 0.7 },
    limits: {
      minDistance: 0.5,
      maxDistance: 9,
      maxTilt: 1.05,
      // The middle of the screen stays on the model's ground. West is +X and north is +Z.
      west: 8.2,
      east: -3.2,
      south: -4.7,
      north: 3.7,
    },
    gestures: {
      // A real finger wobbles and lingers. Stricter than about 10 points and 0.5 s, taps get lost.
      dragSlop: 10,
      pinchSlop: 8,
      tiltSlop: 10,
      twistSlop: 0.2,
      tiltPerPoint: 0.006,
      tapMs: 500,
      doubleTapMs: 300,
      doubleTapDistance: 40,
      tapZoom: 2,
      tapZoomSeconds: 0.3,
      glideSeconds: 0.35,
      maxGlide: 4,
    },
    /** How far around a tap to look for a small building, in points. */
    fingerRadius: 14,
    labels: { most: 14, gap: 12, chooseEveryMs: 200 },
    /** Where a chosen building goes: across and down the screen, clear of its sheet. */
    focus: { across: 0.5, down: 0.36, closest: 2.4, seconds: 0.6 },
    /** The most a place may land from where it really is, in meters. The tests hold it to this. */
    converterLimit: 15,
  },
  /** The phone's own position: how far it moves before the map hears, and when to stop trying. */
  position: { everyMeters: 5, giveUpMs: 20_000 },
} as const;
