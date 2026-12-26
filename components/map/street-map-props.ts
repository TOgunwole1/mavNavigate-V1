import type { Coordinate } from '@/lib/coordinates';

export type StreetMapProps = {
  /** Null until the route has loaded. */
  line: Coordinate[] | null;
  start: Coordinate;
  end: Coordinate;
  here: Coordinate | null;
  /** On the way, so other parts of the screen are covered than while choosing. */
  going: boolean;
  /** Follows closer. */
  onFoot: boolean;
  /** On the way: keeps the student in view. `bearing` is the way they're going, in radians. */
  following: boolean;
  bearing?: number;
};
