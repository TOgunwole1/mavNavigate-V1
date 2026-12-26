import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { Settings } from '@/constants/settings';
import { api } from '@/lib/api';
import type { Conditions, Shuttles } from '@/lib/pulse';

export type Live<T> = {
  /** loading: nothing yet. unreachable: no answer that is still fresh. */
  status: 'loading' | 'ready' | 'unreachable';
  /** Only while it's fresh. */
  data: T | null;
  /** The time that "3 min ago" counts from. */
  now: number;
};

/** One address, asked again and again, but only while a screen that shows it is in sight. */
function createLive<T>(path: string, { everyMs, freshMs }: { everyMs: number; freshMs: number }) {
  let state: Live<T> = { status: 'loading', data: null, now: Date.now() };
  let receivedAt = 0;
  let asking = false;
  let watching = 0;
  let stop: (() => void) | undefined;
  const listeners = new Set<() => void>();

  const set = (next: Live<T>) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  /** Drops an answer that has become too old to show. */
  const settle = (failed: boolean) => {
    const now = Date.now();
    const fresh = state.data !== null && now - receivedAt < freshMs;
    if (fresh) set({ status: 'ready', data: state.data, now });
    else set({ status: failed || state.status === 'unreachable' ? 'unreachable' : 'loading', data: null, now });
  };

  const ask = async () => {
    if (asking) return;
    asking = true;
    settle(false);
    try {
      const data = await api<T>(path);
      receivedAt = Date.now();
      set({ status: 'ready', data, now: receivedAt });
    } catch {
      settle(true);
    } finally {
      asking = false;
    }
  };

  const start = () => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const run = (active: boolean) => {
      clearInterval(timer);
      timer = undefined;
      if (!active) return;
      if (Date.now() - receivedAt >= everyMs) void ask();
      timer = setInterval(() => void ask(), everyMs);
    };
    run(AppState.currentState !== 'background');
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        if (timer === undefined) run(true);
      } else if (next === 'background') run(false);
    });
    return () => {
      run(false);
      listener.remove();
    };
  };

  const watch = () => {
    watching += 1;
    if (watching === 1) stop = start();
    return () => {
      watching -= 1;
      if (watching === 0) stop?.();
    };
  };

  const retry = () => {
    if (!asking) set({ status: 'loading', data: null, now: Date.now() });
    void ask();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const read = () => state;

  return function useLive(inSight = true) {
    const live = useSyncExternalStore(subscribe, read, read);
    useEffect(() => (inSight ? watch() : undefined), [inSight]);
    return { ...live, retry, refresh: ask };
  };
}

/** Live campus conditions. */
export const useConditions = createLive<Conditions>(
  '/mavnav/pulse/conditions',
  Settings.pulse.conditions
);

/** Where the shuttles are. Use it only on a screen that shows them. */
export const useShuttles = createLive<Shuttles>('/mavnav/pulse/shuttles', Settings.pulse.shuttles);
