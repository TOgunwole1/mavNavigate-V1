import { useSyncExternalStore } from 'react';

/** `center` moves the map to the building even if it's already in view, as after a search. */
export type Selection = { id: number; center: boolean };

let selection: Selection | null = null;
const listeners = new Set<() => void>();

/** The building picked on the map or in search. The map and the building sheet both follow it. */
export function selectBuilding(next: Selection | null) {
  if (next === selection) return;
  selection = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => selection;

export const useSelection = () => useSyncExternalStore(subscribe, read, read);
