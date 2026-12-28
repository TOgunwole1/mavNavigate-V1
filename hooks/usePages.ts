import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { api } from '@/lib/api';
import type { Page } from '@/lib/social';

type Pages<T> = {
  status: 'loading' | 'ready' | 'failed';
  items: T[];
  next: string | null;
  /** The page after `items`. */
  more: 'idle' | 'loading' | 'failed';
};

/** A list from Social, loaded each time the screen comes into sight. Without a path, nothing loads. */
export function usePages<T>(path: string | null) {
  const [pages, setPages] = useState<Pages<T>>({ status: 'loading', items: [], next: null, more: 'idle' });
  /** Counts loads, so an answer to an earlier one is dropped. */
  const load = useRef(0);

  const reload = useCallback(async () => {
    if (!path) return;
    const at = ++load.current;
    try {
      const { items, nextCursor } = await api<Page<T>>(path, { auth: true });
      if (at === load.current) setPages({ status: 'ready', items, next: nextCursor, more: 'idle' });
    } catch {
      // A list that's already showing stays.
      if (at === load.current) setPages((now) => (now.status === 'ready' ? now : { ...now, status: 'failed' }));
    }
  }, [path]);

  useFocusEffect(
    useCallback(() => {
      void reload();
      return () => {
        load.current++;
      };
    }, [reload])
  );

  const retry = () => {
    setPages((now) => ({ ...now, status: 'loading' }));
    void reload();
  };

  const loadMore = async () => {
    if (!path || !pages.next || pages.more === 'loading') return;
    const at = load.current;
    setPages((now) => ({ ...now, more: 'loading' }));
    try {
      const { items, nextCursor } = await api<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}before=${encodeURIComponent(pages.next)}`, { auth: true });
      if (at === load.current)
        setPages((now) => ({ ...now, items: [...now.items, ...items], next: nextCursor, more: 'idle' }));
    } catch {
      if (at === load.current) setPages((now) => ({ ...now, more: 'failed' }));
    }
  };

  const change = (update: (items: T[]) => T[]) => setPages((now) => ({ ...now, items: update(now.items) }));

  return { ...pages, reload, retry, loadMore, change };
}
