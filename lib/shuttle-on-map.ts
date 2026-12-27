import { useSyncExternalStore } from 'react';

import { api } from '@/lib/api';
import type { ShuttleLineReply, ShuttleRoute } from '@/lib/shuttles';

export type ShuttleOnMap = {
  route: ShuttleRoute;
  /** Null until it comes. */
  line: ShuttleLineReply | null;
  failed: boolean;
};

let shown: ShuttleOnMap | null = null;
/** Lines rarely change, so each is asked for once while the app runs. */
const lines = new Map<string, ShuttleLineReply>();
const listeners = new Set<() => void>();

function set(next: ShuttleOnMap | null) {
  shown = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => shown;

/** The shuttle route on the map. The map and the route's sheet both follow it. */
export const useShuttleOnMap = () => useSyncExternalStore(subscribe, read, read);

export const hideShuttle = () => {
  if (shown) set(null);
};

/** Draws a route, or tries again after a failure. */
export async function showShuttle(route: ShuttleRoute) {
  const known = lines.get(route.id) ?? null;
  set({ route, line: known, failed: false });
  if (known) return;
  const line = await api<ShuttleLineReply>(`/mavnav/pulse/shuttles/${encodeURIComponent(route.id)}/line`).catch(
    () => null
  );
  if (line) lines.set(route.id, line);
  // The student may have closed it or picked another meanwhile.
  if (shown?.route.id === route.id) set({ route, line, failed: line === null });
}
