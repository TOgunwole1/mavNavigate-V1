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
import type { ShuttleRoute } from '@/lib/shuttles';

/** `at` is where the student stood when the route was asked for. `metersAway` is 0 on campus. */
export type Start =
  | { kind: 'here'; at: Coordinate; metersAway: number }
  | { kind: 'building'; id: number };

export type Answer =
  | { status: 'loading' }
  /** `avoids` has the blocked crossings that were known when it was asked for. */
  | { status: 'ready'; route: Route; line: Ground[]; askedAt: number; avoids: string[] }
  | { status: 'failed'; reason: 'stairs' | 'outside' | 'other' };

/** A shuttle stop, and the route whose sheet Back returns to. */
export type StopPlace = { name: string; at: Coordinate; shuttle: ShuttleRoute };

export type Trip = {
  /** A building's id, or a shuttle stop. */
  to: number | StopPlace;
  /** The same building, for the 3D map's pointer. A stop has none there. */
  pointer: Selection | null;
  /** Null until the student shares their position or picks a building. */
  from: Start | null;
  mode: TravelMode;
  stepFree: boolean;
  /** Choosing a route, or on the way. */
  going: boolean;
  /** Shows the street map instead of the 3D campus, which has no streets off campus. */
  streets: boolean;
  /** Blocked crossings, as MavPulse last said. */
  blocked: string[];
  /** Answers for this start and end, so switching step-free off and on asks nothing. */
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

const pointerTo = (to: Trip['to']) => (typeof to === 'number' ? { id: to, center: false } : null);

export function planTrip(to: Trip['to'], mode: TravelMode = 'walk') {
  set({
    to,
    pointer: pointerTo(to),
    from: null,
    mode,
    stepFree: false,
    going: false,
    streets: false,
    blocked: [],
    answers: {},
  });
}

export const endTrip = () => {
  if (trip) set(null);
};

/** Changes the plan. A new start or end makes the old answers wrong. */
export function changeTrip(change: Partial<Pick<Trip, 'to' | 'from' | 'stepFree' | 'going'>>) {
  if (!trip) return;
  const moved = 'to' in change || 'from' in change;
  const pointer = change.to === undefined ? trip.pointer : pointerTo(change.to);
  const next = { ...trip, ...change, pointer, answers: moved ? {} : trip.answers };
  if ('from' in change) {
    const away = next.from?.kind === 'here' && next.from.metersAway > 0;
    next.streets = next.from !== null && (Settings.route.streetsOnCampus || away);
  }
  set(next);
}

/**
 * Tells the trip which crossings are blocked. While a route is being chosen, a change makes the old
 * answers wrong. On the way the route stays, and `isNewlyBlocked` says when to ask for another.
 */
export function noteBlocked(blocked: string[]) {
  if (!trip || sameCrossings(trip.blocked, blocked)) return;
  set({ ...trip, blocked, answers: trip.going ? trip.answers : {} });
}

// Both lists come from `blockedCrossings`, which always uses the same order.
const sameCrossings = (a: string[], b: string[]) => a.join() === b.join();

/** Whether a crossing was blocked after this trip's route was asked for. One that cleared changes nothing. */
export function isNewlyBlocked(plan: Trip) {
  const answer = answerFor(plan);
  return answer?.status === 'ready' && plan.blocked.some((slug) => !answer.avoids.includes(slug));
}

/** On the way: the 3D campus takes over from the street map at the edge of campus, and back. */
export function followOnMap(metersAway: number) {
  if (!trip?.going || Settings.route.streetsOnCampus) return;
  const streets = needsStreets(metersAway, trip.streets, Settings.route.leaveCampusMeters);
  if (streets !== trip.streets) set({ ...trip, streets });
}

const keyOf = ({ mode, stepFree }: Pick<Trip, 'mode' | 'stepFree'>) => `${mode}${stepFree ? '-step-free' : ''}`;

export const answerFor = (plan: Trip) => plan.answers[keyOf(plan)];

export const placeOf = (to: Trip['to']): Coordinate => {
  if (typeof to !== 'number') return to.at;
  const [x, , z] = BUILDINGS[to].label_point;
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
    return { status: 'ready', route, line: route.line.map(toGround), askedAt: Date.now(), avoids: request.blocked };
  } catch (error) {
    const code = error instanceof ApiError ? error.code : null;
    if (code === 'no_step_free_route') return { status: 'failed', reason: 'stairs' };
    return { status: 'failed', reason: code === 'outside_area' ? 'outside' : 'other' };
  }
}

const requestFor = (plan: Trip, from: Coordinate): RouteRequest => ({
  mode: plan.mode,
  stepFree: plan.stepFree,
  blocked: plan.blocked,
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
    // The student may have changed the start or end, or left, while this was on its way. Or a crossing
    // was blocked, and then another request is out.
    if (!trip || trip.to !== plan.to || trip.from !== plan.from) return;
    if (!sameCrossings(trip.blocked, plan.blocked)) return;
    set({ ...trip, answers: { ...trip.answers, [key]: answer } });
  };
  keep({ status: 'loading' });
  keep(await fetchRoute(requestFor(plan, startOf(plan.from))));
}

/** A new route from where the student is now, or from the same building. Keeps the old one if none comes. */
export async function reroute(from: Start) {
  const plan = trip;
  if (!plan?.going) return;
  const answer = await fetchRoute(requestFor(plan, startOf(from)));
  if (answer.status !== 'ready' || !trip?.going || trip.to !== plan.to) return;
  set({ ...trip, from, answers: { [keyOf(plan)]: answer } });
}
