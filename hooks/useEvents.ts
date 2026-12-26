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

type State = { status: 'loading' | 'ready' | 'failed'; events: Event[] };
let state: State = { status: 'loading', events: [] };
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

function loadEvents() {
  request ??= (async () => {
    if (state.status === 'failed') set({ status: 'loading', events: [] });
    try {
      // A repeating event comes once for each date, so ask for the most the calendar allows.
      const { events } = await calendar<{ events: { event: CalendarEvent }[] }>(
        '/events?days=30&pp=100'
      );
      const items = events.map(({ event }) => event);
      set({ status: 'ready', events: toEvents(items, Date.now()) });
    } catch {
      set({ status: 'failed', events: [] });
    } finally {
      request = undefined;
    }
  })();
}

/** Events in the next 30 days. */
export function useEvents() {
  const current = useSyncExternalStore(subscribe, read, read);
  useEffect(() => {
    if (read().status !== 'ready') loadEvents();
  }, []);
  return { ...current, retry: loadEvents };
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
