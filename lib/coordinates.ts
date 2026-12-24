/** The one coordinate type used inside the app. Services that name it differently are converted here. */
export type Coordinate = { latitude: number; longitude: number };

/** Routes says `lat` and `lon`. */
export type RoutePoint = { lat: number; lon: number };

export const toRoutePoint = (c: Coordinate): RoutePoint => ({ lat: c.latitude, lon: c.longitude });

export const fromRoutePoint = (p: RoutePoint): Coordinate => ({
  latitude: p.lat,
  longitude: p.lon,
});

/** MavPulse road work lines are `[latitude, longitude]` pairs. */
export const fromPair = ([latitude, longitude]: readonly [number, number]): Coordinate => ({
  latitude,
  longitude,
});
