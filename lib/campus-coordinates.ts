import type { Coordinate } from './coordinates.ts';
import type { Ground, Limits } from './map-camera.ts';

/**
 * Where the model sits on the earth, fitted to every second building in
 * tests/building-coordinates.json. The test checks the rest. Fit it again if the model changes.
 */
const ORIGIN: Coordinate = { latitude: 32.730175, longitude: -97.11215 };
/** Meters east and north for one model unit west to east. The model is turned 0.8° from true north. */
const EAST = 230.262;
const NORTH = -3.2035;
export const METERS_PER_UNIT = Math.hypot(EAST, NORTH);

const METERS_PER_DEGREE = (6_378_137 * Math.PI) / 180;
const METERS_PER_LONGITUDE = METERS_PER_DEGREE * Math.cos((ORIGIN.latitude * Math.PI) / 180);

/** The place on the model's ground for a latitude and longitude. */
export function toGround({ latitude, longitude }: Coordinate): Ground {
  const east = (longitude - ORIGIN.longitude) * METERS_PER_LONGITUDE;
  const north = (latitude - ORIGIN.latitude) * METERS_PER_DEGREE;
  const size = METERS_PER_UNIT ** 2;
  return {
    x: -(east * EAST + north * NORTH) / size,
    z: (north * EAST - east * NORTH) / size,
  };
}

export function toCoordinate({ x, z }: Ground): Coordinate {
  const east = -x * EAST - z * NORTH;
  const north = z * EAST - x * NORTH;
  return {
    latitude: ORIGIN.latitude + north / METERS_PER_DEGREE,
    longitude: ORIGIN.longitude + east / METERS_PER_LONGITUDE,
  };
}

/** Straight-line meters to the edge of the campus map, or 0 on it. */
export function metersOffCampus({ x, z }: Ground, limits: Limits): number {
  const aside = Math.max(limits.east - x, x - limits.west, 0);
  const ahead = Math.max(limits.south - z, z - limits.north, 0);
  return Math.hypot(aside, ahead) * METERS_PER_UNIT;
}

export function milesText(meters: number): string {
  const miles = meters / 1609.344;
  return `${miles < 9.95 ? Math.max(0.1, Math.round(miles * 10) / 10) : Math.round(miles)} mi`;
}
