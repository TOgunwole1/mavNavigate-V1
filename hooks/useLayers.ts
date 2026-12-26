import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import type { Layers } from '@/lib/reports';

const STORAGE_KEY = '@mavNavigate_layers';

let layers: Layers = { parking: true, study: true };
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

function set(next: Layers) {
  layers = next;
  listeners.forEach((listener) => listener());
}

const read = () => layers;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function load() {
  loading ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((saved) => {
      const { parking, study } = saved ? JSON.parse(saved) : {};
      set({ parking: parking !== false, study: study !== false });
    })
    .catch(() => {});
  return loading;
}

async function change(next: Partial<Layers>) {
  // Wait for the saved choice, so that it can't replace this one.
  await load();
  set({ ...layers, ...next });
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(layers)).catch(() => {});
}

/** What the map shows besides closures. The phone remembers it. */
export function useLayers() {
  const current = useSyncExternalStore(subscribe, read, read);
  useEffect(() => void load(), []);
  return { layers: current, change };
}
