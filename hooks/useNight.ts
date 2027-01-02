import { useSegments } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { Settings } from '@/constants/settings';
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

/** Whether the app shows its night look: after sunset on campus, whatever the phone's own theme is. */
export const useNight = () => useSyncExternalStore(subscribe, () => night, () => night);

/** Whether the screen in sight is dark, for what sits around it: the tab bar and the status bar. */
export function useDarkScreen() {
  const [root, tab] = useSegments();
  const night = useNight();
  // Routes show on the street map, which stays light.
  const streets = Boolean(useTrip()?.streets);
  if (isLightVeil(root)) return false;
  const onMap = root === '(tabs)' ? tab === 'map' : isSheet(root);
  return night && !(onMap && streets);
}

const SHEETS = [
  'building',
  'directions',
  'location',
  'right-now',
  'layers',
  'condition',
  'shuttle',
  'search',
  'start',
  'steps',
  'add-classes',
  'classes',
  'class',
  'class-building',
];
// On Android the report menu lies on a light veil.
if (Platform.OS === 'ios') SHEETS.push('report');

/** The screens that lie over the map and take its day or night colors. */
export const isSheet = (route: string) => SHEETS.includes(route);

/** Android's report menu, which stays light at night. */
export const isLightVeil = (route: string) => route === 'report' && !isSheet(route);

/** Whether sheets show their night colors: when the map under them does, or is about to. */
export function useDarkSheets() {
  const night = useNight();
  const trip = useTrip();
  // The street map comes once there is a start. Waiting for it would change the sheet's color while it's open.
  const streets = trip !== null && (trip.streets || Settings.route.streetsOnCampus);
  return night && !streets;
}

/** Development builds only: switches between day and night to look at both. */
export function flipNight() {
  chosen = !night;
  check();
}
