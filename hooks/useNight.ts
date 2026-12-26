import { useSegments } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { isDark } from '@/lib/daylight';
import { useTrip } from '@/lib/trip';

const listeners = new Set<() => void>();
let night = isDark(new Date());
let timer: ReturnType<typeof setInterval> | undefined;
/** Development builds only: the look chosen by hand. */
let chosen: boolean | null = null;

function check() {
  const now = chosen ?? isDark(new Date());
  if (now === night) return;
  night = now;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(check, 60_000);
  check();
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearInterval(timer);
    timer = undefined;
  };
}

/** Whether the map shows its night look: after sunset on campus, whatever the phone's own theme is. */
export const useNight = () => useSyncExternalStore(subscribe, () => night, () => night);

/** Whether the dark map is on the screen, for what sits around it: the tab bar and the status bar. */
export function useDarkMap() {
  const [root, tab] = useSegments();
  const night = useNight();
  // Routes show on the street map, which stays light.
  const streets = Boolean(useTrip()?.streets);
  // These sheets leave the map in sight.
  const inSight =
    root === '(tabs)'
      ? tab === 'map'
      : root === 'building' || root === 'location' || root === 'right-now' || root === 'layers' || root === 'condition';
  return night && inSight && !streets;
}

/** Development builds only: switches between day and night to look at both. */
export function flipNight() {
  chosen = !night;
  check();
}
