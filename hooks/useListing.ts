import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { ApiError } from '@/lib/api';
import { getListing } from '@/lib/listings';
import type { Listing } from '@/lib/market';

type Found = { status: 'loading' | 'missing' | 'failed' } | { status: 'ready'; listing: Listing };

/** One listing, loaded each time its screen comes into sight: it may have been changed or sold. */
export function useListing(listingId: number) {
  const [found, setFound] = useState<Found>({ status: 'loading' });
  /** Counts loads, so an answer to an earlier one is dropped. */
  const loads = useRef(0);

  const load = useCallback(async () => {
    const at = ++loads.current;
    try {
      const listing = await getListing(listingId);
      if (at === loads.current) setFound({ status: 'ready', listing });
    } catch (error) {
      if (at !== loads.current) return;
      const missing = error instanceof ApiError && error.code === 'listing_not_found';
      // One that's already showing stays when it can't be asked for again.
      setFound((now) => (now.status === 'ready' && !missing ? now : { status: missing ? 'missing' : 'failed' }));
    }
  }, [listingId]);

  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        loads.current++;
      };
    }, [load])
  );

  const retry = () => {
    setFound({ status: 'loading' });
    void load();
  };
  return { found, load, retry };
}
