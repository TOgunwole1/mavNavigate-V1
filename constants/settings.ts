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
      dragSlop: 4,
      pinchSlop: 8,
      tiltSlop: 10,
      twistSlop: 0.2,
      tiltPerPoint: 0.006,
      tapMs: 250,
      doubleTapMs: 300,
      doubleTapDistance: 40,
      tapZoom: 2,
      tapZoomSeconds: 0.3,
      glideSeconds: 0.35,
      maxGlide: 4,
    },
  },
} as const;
