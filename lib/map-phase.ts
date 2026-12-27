import { useSyncExternalStore } from 'react';

/**
 * The first load of the 3D map. `drawn`: the campus is on the screen. `ready`: search, the map's
 * buttons and the tab bar may show too, which is also so when the load failed.
 */
export type MapPhase = 'loading' | 'drawn' | 'ready';

let phase: MapPhase = 'loading';
const listeners = new Set<() => void>();

export function setMapPhase(next: MapPhase) {
  if (next === phase) return;
  phase = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => phase;

export const useMapPhase = () => useSyncExternalStore(subscribe, read, read);
