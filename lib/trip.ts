import { useSyncExternalStore } from 'react';

import { Settings } from '@/constants/settings';
import { api, ApiError } from '@/lib/api';
import { BUILDINGS } from '@/lib/buildings';
import { toCoordinate, toGround } from '@/lib/campus-coordinates';
import type { Coordinate } from '@/lib/coordinates';
import type { Ground } from '@/lib/map-camera';
import type { Selection } from '@/lib/map-selection';
import {
  needsStreets,
  readRoute,
  routeBody,
  type Route,
  type RouteReply,
  type RouteRequest,
  type TravelMode,
} from '@/lib/routes';

/** `at` is where the student stood when the route was asked for. `metersAway` is 0 on campus. */
export type Start =
  | { kind: 'here'; at: Coordinate; metersAway: number }
  | { kind: 'building'; id: number };

export type Answer =
  | { status: 'loading' }
  | { status: 'ready'; route: Route; line: Ground[]; askedAt: number }
  | { status: 'failed'; reason: 'stairs' | 'outside' | 'other' };

export type Trip = {
  /** The building's id. */
  to: number;
  /** The same building, for the map's pointer. */
  pointer: Selection;
  /** Null until the student shares their position or picks a building. */
  from: Start | null;
  mode: TravelMode;
  stepFree: boolean;
  /** Choosing a route, or on the way. */
  going: boolean;
  /** Shows the street map instead of the 3D campus, which has no streets off campus. */
  streets: boolean;
  /** Answers for this start and end, so coming back to a way of travel asks nothing. */
  answers: Partial<Record<string, Answer>>;
};

let trip: Trip | null = null;
const listeners = new Set<() => void>();

function set(next: Trip | null) {
  trip = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => trip;

/** The trip being planned or followed. The map and the route sheets share it. It stays on the phone. */
export const useTrip = () => useSyncExternalStore(subscribe, read, read);
export const currentTrip = read;

export function planTrip(to: number, mode: TravelMode = 'walk') {
  set({ to, pointer: { id: to, center: false }, from: null, mode, stepFree: false, going: false, streets: false, answers: {} });
}

export const endTrip = () => {
  if (trip) set(null);
};

/** Changes the plan. A new start or end makes the old answers wrong. */
export function changeTrip(change: Partial<Pick<Trip, 'to' | 'from' | 'mode' | 'stepFree' | 'going'>>) {
  if (!trip) return;
  const moved = 'to' in change || 'from' in change;
  const pointer =
    change.to === undefined ? trip.pointer : { id: change.to, center: false };
  const next = { ...trip, ...change, pointer, answers: moved ? {} : trip.answers };
  if ('from' in change) {
    const away = next.from?.kind === 'here' && next.from.metersAway > 0;
    next.streets = next.from !== null && (Settings.route.streetsOnCampus || away);
  }
  set(next);
}

/** On the way: the 3D campus takes over from the street map at the edge of campus, and back. */
export function followOnMap(metersAway: number) {
  if (!trip?.going || Settings.route.streetsOnCampus) return;
  const streets = needsStreets(metersAway, trip.streets, Settings.route.leaveCampusMeters);
  if (streets !== trip.streets) set({ ...trip, streets });
}

const keyOf = ({ mode, stepFree }: Pick<Trip, 'mode' | 'stepFree'>) => `${mode}${stepFree ? '-step-free' : ''}`;

export const answerFor = (plan: Trip, mode = plan.mode) => plan.answers[keyOf({ ...plan, mode })];

export const placeOf = (id: number): Coordinate => {
  const [x, , z] = BUILDINGS[id].label_point;
  return toCoordinate({ x, z });
};

export const startOf = (from: Start) => (from.kind === 'here' ? from.at : placeOf(from.id));

async function fetchRoute(request: RouteRequest): Promise<Answer> {
  try {
    const reply = await api<RouteReply>('/mavnav/route', {
      method: 'POST',
      json: routeBody(request),
      timeoutMs: Settings.requestTimeoutMs,
    });
    const route = readRoute(reply);
    // Never send someone up stairs who asked for none, whatever the service says.
    if (request.stepFree && route.stairs) return { status: 'failed', reason: 'stairs' };
    return { status: 'ready', route, line: route.line.map(toGround), askedAt: Date.now() };
  } catch (error) {
    const code = error instanceof ApiError ? error.code : null;
    if (code === 'no_step_free_route') return { status: 'failed', reason: 'stairs' };
    return { status: 'failed', reason: code === 'outside_area' ? 'outside' : 'other' };
  }
}

const requestFor = (plan: Trip, from: Coordinate): RouteRequest => ({
  mode: plan.mode,
  stepFree: plan.stepFree,
  // TODO(step 4): the crossings MavPulse says are blocked.
  blocked: [],
  from,
  to: placeOf(plan.to),
});

/** Asks for the chosen route, once. After a failure, only `again` asks again. */
export async function loadRoute(again = false) {
  const plan = trip;
  if (!plan?.from) return;
  if (answerFor(plan) && !again) return;
  const key = keyOf(plan);
  const keep = (answer: Answer) => {
    // The student may have changed the start or end, or left, while this was on its way.
    if (!trip || trip.to !== plan.to || trip.from !== plan.from) return;
    set({ ...trip, answers: { ...trip.answers, [key]: answer } });
  };
  keep({ status: 'loading' });
  keep(await fetchRoute(requestFor(plan, startOf(plan.from))));
}

/** A new route from where the student is now. Keeps the old one if none comes. */
export async function reroute(at: Coordinate, metersAway: number) {
  const plan = trip;
  if (!plan?.going) return;
  const answer = await fetchRoute(requestFor(plan, at));
  if (answer.status !== 'ready' || !trip?.going || trip.to !== plan.to) return;
  set({ ...trip, from: { kind: 'here', at, metersAway }, answers: { [keyOf(plan)]: answer } });
}
