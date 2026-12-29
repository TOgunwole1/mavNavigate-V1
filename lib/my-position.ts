import {
  Accuracy,
  getCurrentPositionAsync,
  getForegroundPermissionsAsync,
  getLastKnownPositionAsync,
  hasServicesEnabledAsync,
  watchPositionAsync,
} from 'expo-location';
import { useEffect, useSyncExternalStore } from 'react';

import { Settings } from '@/constants/settings';
import { metersOffCampus, toGround } from '@/lib/campus-coordinates';
import type { Ground } from '@/lib/map-camera';

/** Stays on the phone. Never log it or send it, except as the start of a route the student asked for. */
export type MyPosition =
  | { status: 'off' | 'finding' | 'failed' }
  | {
      status: 'on';
      ground: Ground;
      /** 0 on campus. */
      metersAway: number;
      /** When the phone said so. */
      seenAt: number;
      /** Moves the map here: the first time, and when the student asks again. */
      center: boolean;
    };

let position: MyPosition = { status: 'off' };
const listeners = new Set<() => void>();

function set(next: MyPosition) {
  position = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => position;

/** Call it once the student has allowed location. */
export function showMyPosition() {
  // A copied ground is a new place to the map, so it moves there even if the phone hasn't.
  if (position.status === 'on') set({ ...position, ground: { ...position.ground }, center: true });
  else if (position.status !== 'finding') set({ status: 'finding' });
}

export const hideMyPosition = () => set({ status: 'off' });

/** Follows the phone until the returned function is called. */
function watch() {
  let stopped = false;
  let stopWatching: (() => void) | undefined;
  const fail = () => {
    if (!stopped && position.status === 'finding') set({ status: 'failed' });
  };
  const timer = setTimeout(fail, Settings.position.giveUpMs);

  const start = async () => {
    // Android would also ask to share location data with Google, and give no position to someone who
    // refuses. GPS works without it, so let Android ask only when location is off altogether.
    const mayShowUserSettingsDialog = !(await hasServicesEnabledAsync());
    return watchPositionAsync(
      {
        accuracy: Accuracy.High,
        distanceInterval: Settings.position.everyMeters,
        mayShowUserSettingsDialog,
      },
      ({ coords }) => {
        if (stopped) return;
        const ground = toGround(coords);
        const metersAway = metersOffCampus(ground, Settings.map.limits);
        const center = position.status === 'finding';
        set({ status: 'on', ground, metersAway, seenAt: Date.now(), center });
      }
    );
  };
  start().then((subscription) => {
    if (stopped) subscription.remove();
    else stopWatching = () => subscription.remove();
  }, fail);

  return () => {
    stopped = true;
    clearTimeout(timer);
    stopWatching?.();
  };
}

/** The phone's position. It's followed only after `showMyPosition`, while `visible` is true. */
export function useMyPosition(visible: boolean): MyPosition {
  const current = useSyncExternalStore(subscribe, read, read);
  const following = visible && (current.status === 'finding' || current.status === 'on');
  useEffect(() => (following ? watch() : undefined), [following]);
  return current;
}

/**
 * Where the phone is, for sorting a list on the phone. It never asks for anything: null without
 * permission, with location off, away from campus, or when the phone can't say soon enough.
 */
export async function groundOnCampus(): Promise<Ground | null> {
  const { recentMs, listWaitMs } = Settings.position;
  const find = async () => {
    if (!(await getForegroundPermissionsAsync()).granted || !(await hasServicesEnabledAsync())) return null;
    const { coords } =
      (await getLastKnownPositionAsync({ maxAge: recentMs })) ??
      (await getCurrentPositionAsync({ accuracy: Accuracy.Balanced, mayShowUserSettingsDialog: false }));
    const ground = toGround(coords);
    return metersOffCampus(ground, Settings.map.limits) === 0 ? ground : null;
  };
  const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), listWaitMs));
  return Promise.race([find().catch(() => null), late]);
}
