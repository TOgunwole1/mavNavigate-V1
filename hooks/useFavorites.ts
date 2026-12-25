import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

const STORAGE_KEY = '@mavNavigate_favorites';

let favorites: readonly number[] = [];
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

function set(next: readonly number[]) {
  favorites = next;
  listeners.forEach((listener) => listener());
}

const read = () => favorites;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function load() {
  loading ??= AsyncStorage.getItem(STORAGE_KEY).then(
    (saved) => {
      const ids: unknown = saved ? JSON.parse(saved) : [];
      if (Array.isArray(ids)) set(ids.filter((id) => typeof id === 'number'));
    }
  ).catch(() => {});
  return loading;
}

async function toggleFavorite(id: number) {
  // Wait for the saved list, so an early tap can't replace it.
  await load();
  set(favorites.includes(id) ? favorites.filter((saved) => saved !== id) : [...favorites, id]);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(favorites)).catch(() => {});
}

/** The events saved on this phone. Every screen sees the same list. */
export function useFavorites() {
  const current = useSyncExternalStore(subscribe, read, read);
  useEffect(() => void load(), []);
  return { isFavorite: (id: number) => current.includes(id), toggleFavorite };
}
