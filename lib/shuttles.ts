import type { Coordinate } from './coordinates.ts';
import { minutesToStop, nextStopText, runningBuses, type Bus, type Shuttle, type Shuttles } from './pulse.ts';

/** What names a route on the map and its sheet. */
export type ShuttleRoute = Pick<Shuttle, 'id' | 'name' | 'color'>;
export type ShuttleStop = Coordinate & { name: string };
/** `points` is empty for a posted route: only its stops are known. */
export type ShuttleLineReply = { id: string; points: [latitude: number, longitude: number][]; stops: ShuttleStop[] };

export type StopRow = { stop: ShuttleStop; time?: string };

const goesTo = (bus: Bus | undefined, stop: string) =>
  bus !== undefined && (bus.nextStop === stop || bus.nextStop === `At ${stop}`);

/**
 * The stops in the order the soonest bus reaches them. Each bus only says when it's at its next stop,
 * so the others have no time.
 */
export function stopRows(stops: ShuttleStop[], shuttle: Shuttle | undefined): StopRow[] {
  const buses = shuttle ? runningBuses(shuttle) : [];
  const first = stops.findIndex(({ name }) => goesTo(buses[0], name));
  const ordered = first > 0 ? [...stops.slice(first), ...stops.slice(0, first)] : stops;
  return ordered.map((stop) => {
    // Sorted, so this is the one that comes first.
    const bus = buses.find((candidate) => goesTo(candidate, stop.name));
    return { stop, time: bus && minutesToStop(bus) };
  });
}

/** The line under the route's name on its sheet. */
export function shuttleSubtitle(data: Shuttles, id: string): string {
  const shuttle = data.routes.find((route) => route.id === id);
  if (!shuttle?.running) return 'Not running now';
  if (data.source === 'posted') return `${shuttle.schedule ?? 'Running'} · Posted`;
  const [next] = runningBuses(shuttle);
  return next ? nextStopText(next, 'Next stop') : 'No recent position';
}

/** Whether a route's color is so light that it needs a dark edge and a dark icon, as Yellow does. */
export function isLight(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.7;
}
