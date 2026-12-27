import { useEffect, useState, useSyncExternalStore } from 'react';

import { Settings } from '@/constants/settings';
import { createClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { toEvent, toEvents, type CalendarEvent, type Event } from '@/lib/events';

export type { Event };

/** UTA's public calendar, called straight from the phone. */
const calendar = createClient({
  baseUrl: 'https://events.uta.edu/api/2',
  timeoutMs: Settings.requestTimeoutMs,
  uploadTimeoutMs: Settings.uploadTimeoutMs,
});

type State = {
  status: 'loading' | 'ready' | 'failed';
  events: Event[];
  /** The last refresh failed, so `events` is the list from before it. */
  refreshFailed: boolean;
};
let state: State = { status: 'loading', events: [], refreshFailed: false };
let request: Promise<void> | undefined;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

const read = () => state;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Loads the list again. One that's already showing stays until the new one arrives. */
function loadEvents() {
  request ??= (async () => {
    if (state.status === 'failed') set({ status: 'loading', events: [], refreshFailed: false });
    try {
      // A repeating event comes once for each date, so ask for the most the calendar allows.
      const { events } = await calendar<{ events: { event: CalendarEvent }[] }>(
        '/events?days=30&pp=100'
      );
      const items = events.map(({ event }) => event);
      set({ status: 'ready', events: toEvents(items, Date.now()), refreshFailed: false });
    } catch {
      set(
        state.status === 'ready'
          ? { ...state, refreshFailed: true }
          : { status: 'failed', events: [], refreshFailed: false }
      );
    } finally {
      request = undefined;
    }
  })();
  return request;
}

/** Events in the next 30 days. */
export function useEvents() {
  const current = useSyncExternalStore(subscribe, read, read);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    if (read().status !== 'ready') void loadEvents();
  }, []);

  const refresh = () => {
    setRefreshing(true);
    void loadEvents().then(() => setRefreshing(false));
  };
  return { ...current, retry: () => void loadEvents(), refresh, refreshing };
}

type EventState = { status: 'loading' | 'missing' | 'failed' } | { status: 'ready'; event: Event };

/** One event: from the list when it's there, or else from the calendar. */
export function useEvent(id: number) {
  const [attempt, setAttempt] = useState(0);
  const [found, setFound] = useState<EventState>(() => {
    const event = read().events.find((item) => item.id === id);
    return event ? { status: 'ready', event } : { status: 'loading' };
  });
  const needed = found.status === 'loading';

  useEffect(() => {
    if (!needed) return;
    const controller = new AbortController();
    calendar<{ event: CalendarEvent }>(`/events/${id}`, { signal: controller.signal }).then(
      ({ event }) => setFound({ status: 'ready', event: toEvent(event, Date.now()) }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        const missing = error instanceof ApiError && error.status === 404;
        setFound({ status: missing ? 'missing' : 'failed' });
      }
    );
    return () => controller.abort();
  }, [attempt, id, needed]);

  const retry = () => {
    setFound({ status: 'loading' });
    setAttempt((count) => count + 1);
  };
  return { found, retry };
}
