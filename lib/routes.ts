import { fromRoutePoint, toRoutePoint, type Coordinate, type RoutePoint } from './coordinates.ts';

export type TravelMode = 'walk' | 'ride' | 'drive';

/** What the Routes service returns. */
export type RouteReply = {
  meters: number;
  minutes: number;
  warning: string | null;
  credit: string;
  legs: {
    mode: TravelMode;
    meters: number;
    seconds: number;
    points: RoutePoint[];
    steps: { text: string; meters: number; seconds: number; at: number; stairs?: boolean }[];
  }[];
};

export type Step = {
  text: string;
  stairs: boolean;
  /** How long this step is. 0 for an arrival. */
  meters: number;
  /** Meters and seconds from the start of the route to where this step begins. */
  from: number;
  fromSeconds: number;
};

export type Route = {
  meters: number;
  minutes: number;
  seconds: number;
  line: Coordinate[];
  /** Meters from the start to each point of the line. */
  along: number[];
  steps: Step[];
  stairs: boolean;
  /** Passes a crossing that was reported blocked. */
  blockedCrossing: boolean;
  credit: string;
};

export type RouteRequest = {
  mode: TravelMode;
  stepFree: boolean;
  /** Crossing names from MavPulse. */
  blocked: string[];
  from: Coordinate;
  to: Coordinate;
};

export const routeBody = ({ from, to, ...rest }: RouteRequest) => ({
  ...rest,
  from: toRoutePoint(from),
  to: toRoutePoint(to),
});

const METERS_PER_DEGREE = (6_378_137 * Math.PI) / 180;

/** East and north of `origin`, in meters. Exact enough across Dallas-Fort Worth. */
function offset(origin: Coordinate, { latitude, longitude }: Coordinate) {
  return {
    x: (longitude - origin.longitude) * METERS_PER_DEGREE * Math.cos((origin.latitude * Math.PI) / 180),
    y: (latitude - origin.latitude) * METERS_PER_DEGREE,
  };
}

export function metersBetween(a: Coordinate, b: Coordinate) {
  const { x, y } = offset(a, b);
  return Math.hypot(x, y);
}

/** Joins the legs into one line with one list of steps. */
export function readRoute(reply: RouteReply): Route {
  const line: Coordinate[] = [];
  const along: number[] = [];
  const steps: Step[] = [];
  let seconds = 0;
  for (const leg of reply.legs) {
    const first = line.length;
    for (const point of leg.points) {
      const next = fromRoutePoint(point);
      const last = line.length - 1;
      along.push(last < 0 ? 0 : along[last] + metersBetween(line[last], next));
      line.push(next);
    }
    for (const step of leg.steps) {
      const at = Math.min(first + step.at, line.length - 1);
      steps.push({
        text: step.text,
        stairs: step.stairs === true,
        meters: step.meters,
        from: along[at] ?? 0,
        fromSeconds: seconds,
      });
      seconds += step.seconds;
    }
  }
  if (line.length < 2 || steps.length === 0) throw new Error('empty_route');
  return {
    meters: reply.meters,
    minutes: reply.minutes,
    seconds,
    line,
    along,
    steps,
    stairs: steps.some((step) => step.stairs),
    blockedCrossing: reply.warning === 'blocked_crossing_on_route',
    credit: reply.credit,
  };
}

export type Progress = {
  /** From the nearest place on the line. */
  offMeters: number;
  metersLeft: number;
  secondsLeft: number;
  /** The step being followed now, and the one after it. */
  step: Step;
  next: Step | null;
  metersToNext: number;
  /** The line's compass direction here, in radians. */
  bearing: number;
};

/** How far along the route someone at `here` is. */
export function progressAt(route: Route, here: Coordinate): Progress {
  const { line, along, steps } = route;
  let best = { offMeters: Infinity, done: 0, bearing: 0 };
  for (let i = 1; i < line.length; i++) {
    const a = offset(here, line[i - 1]);
    const b = offset(here, line[i]);
    const x = b.x - a.x;
    const y = b.y - a.y;
    const size = x * x + y * y;
    if (size === 0) continue;
    const share = Math.min(1, Math.max(0, -(a.x * x + a.y * y) / size));
    const offMeters = Math.hypot(a.x + x * share, a.y + y * share);
    if (offMeters < best.offMeters) {
      const done = along[i - 1] + (along[i] - along[i - 1]) * share;
      best = { offMeters, done, bearing: Math.atan2(x, y) };
    }
  }
  const { offMeters, done, bearing } = best;
  const total = along[along.length - 1];
  const later = steps.findIndex((step) => step.from > done);
  const index = later === -1 ? steps.length - 1 : Math.max(0, later - 1);
  const step = steps[index];
  const next = steps[index + 1] ?? null;
  const end = next?.from ?? total;
  const endSeconds = next?.fromSeconds ?? route.seconds;
  const share = end > step.from ? Math.min(1, (done - step.from) / (end - step.from)) : 1;
  return {
    offMeters,
    metersLeft: total - done,
    secondsLeft: route.seconds - (step.fromSeconds + (endSeconds - step.fromSeconds) * share),
    step,
    next,
    metersToNext: Math.max(0, end - done),
    bearing,
  };
}

type RerouteRules = { offMeters: number; offMs: number; everyMs: number };

/**
 * Says when to ask for a new route. Call it with every position, and now and then in between.
 * `blocked` is true while the route doesn't know of a blocked crossing: that doesn't wait for `offMs`.
 */
export function createRerouteCheck({ offMeters, offMs, everyMs }: RerouteRules) {
  let offSince: number | null = null;
  let askedAt = -Infinity;
  return (meters: number, now: number, blocked = false) => {
    if (meters <= offMeters) offSince = null;
    else offSince ??= now;
    const off = offSince !== null && now - offSince >= offMs;
    if (!(off || blocked) || now - askedAt < everyMs) return false;
    askedAt = now;
    return true;
  };
}

/**
 * Whether the street map should show. It gives way to the 3D campus at the edge, and comes back only
 * once the student is `leaveMeters` out, so walking along the edge doesn't keep switching maps.
 */
export const needsStreets = (metersAway: number, showing: boolean, leaveMeters: number) =>
  metersAway > (showing ? 0 : leaveMeters);

/** Feet to a round number, then miles. */
export function distanceText(meters: number) {
  const feet = meters * 3.28084;
  if (feet < 1000) return `${Math.max(10, Math.round(feet / (feet < 100 ? 10 : 50)) * (feet < 100 ? 10 : 50))} ft`;
  const miles = meters / 1609.344;
  return `${miles < 9.95 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

export function minutesText(minutes: number) {
  const whole = Math.max(1, Math.round(minutes));
  if (whole < 60) return `${whole} min`;
  const rest = whole % 60;
  return `${Math.floor(whole / 60)} hr${rest > 0 ? ` ${rest} min` : ''}`;
}

/** The phone's clock, as "10:03". */
export function clockText(time: number) {
  const date = new Date(time);
  return `${date.getHours() % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function turnOf({ text }: Step): 'left' | 'right' | 'straight' {
  if (/^(turn|bear|keep|make a)\b[^.]*\bleft\b/i.test(text)) return 'left';
  if (/^(turn|bear|keep|make a)\b[^.]*\bright\b/i.test(text)) return 'right';
  return 'straight';
}

type MapsTrip = { mode: TravelMode; to: Coordinate; from: Coordinate | null };

/** Another map app's address for the trip. Without `from`, that app starts where the phone is. */
export function outsideMapUrl(app: 'apple' | 'google', { mode, to, from }: MapsTrip) {
  const place = (c: Coordinate) => `${c.latitude.toFixed(6)},${c.longitude.toFixed(6)}`;
  if (app === 'apple') {
    const how = { walk: 'w', ride: 'b', drive: 'd' }[mode];
    return `https://maps.apple.com/?daddr=${place(to)}&dirflg=${how}${from ? `&saddr=${place(from)}` : ''}`;
  }
  const how = { walk: 'walking', ride: 'bicycling', drive: 'driving' }[mode];
  return `https://www.google.com/maps/dir/?api=1&destination=${place(to)}&travelmode=${how}${from ? `&origin=${place(from)}` : ''}`;
}

/** Another map app's address for a place that isn't on the campus map. */
export function placeSearchUrl(app: 'apple' | 'google', place: string) {
  const text = encodeURIComponent(`${place}, Arlington, TX`);
  return app === 'apple'
    ? `https://maps.apple.com/?q=${text}`
    : `https://www.google.com/maps/search/?api=1&query=${text}`;
}
