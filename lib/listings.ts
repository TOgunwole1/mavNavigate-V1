import { useSyncExternalStore } from 'react';

import { api, ApiError } from '@/lib/api';
import { hideItem } from '@/lib/hidden';
import {
  addItems,
  filterQuery,
  NO_FILTER,
  parsePrice,
  type Details,
  type Filter,
  type Listing,
  type ListingItem,
  type MarketKind,
  type MarketReason,
  type Trader,
} from '@/lib/market';
import type { Page } from '@/lib/social';

const MARKET = '/mavnav/market';
const LISTINGS = `${MARKET}/listings`;
export const MY_LISTINGS = `${LISTINGS}/mine`;

type Browse = {
  filter: Filter;
  status: 'loading' | 'ready' | 'failed';
  items: ListingItem[];
  next: string | null;
  /** The page after `items`. */
  more: 'idle' | 'loading' | 'failed';
  /** The last refresh failed, so `items` is the list from before it. */
  refreshFailed: boolean;
};

const NEW: Browse = { filter: NO_FILTER, status: 'loading', items: [], next: null, more: 'idle', refreshFailed: false };

let browse = NEW;
/** Counts loads, so an answer to an earlier one is dropped. */
let loads = 0;
/** Who sells what, as far as the student has seen: the grid doesn't say, and a block must take the items off it. */
const sellers = new Map<number, number>();
const listeners = new Set<() => void>();

function set(next: Browse) {
  browse = next;
  listeners.forEach((listener) => listener());
}

const change = (part: Partial<Browse>) => set({ ...browse, ...part });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => browse;

/** The items for sale. It stays while a listing is open, so the grid keeps its place. */
export const useBrowse = () => useSyncExternalStore(subscribe, read, read);

export const sellerOf = (listingId: number) => sellers.get(listingId);
export const noteSeller = (listingId: number, { studentId }: Trader) => void sellers.set(listingId, studentId);

const page = (filter: Filter, before?: string) =>
  api<Page<ListingItem>>(`${LISTINGS}${filterQuery(filter, before)}`, { auth: true });

/** Loads the newest items. A list that's already showing stays until they arrive. */
export async function loadListings() {
  const load = ++loads;
  try {
    const { items, nextCursor } = await page(browse.filter);
    if (load === loads) set({ ...NEW, filter: browse.filter, status: 'ready', items, next: nextCursor });
  } catch {
    if (load !== loads) return;
    change(browse.status === 'ready' ? { more: 'idle', refreshFailed: true } : { status: 'failed' });
  }
}

/** Starts the list over, so an answer never shows under another filter. */
export function filterListings(filter: Filter) {
  set({ ...NEW, filter });
  void loadListings();
}

/** The next page. After a failure, only `again` asks again. */
export async function moreListings(again = false) {
  const { filter, status, next, more } = browse;
  if (status !== 'ready' || !next || more === 'loading' || (more === 'failed' && !again)) return;
  const load = loads;
  change({ more: 'loading' });
  try {
    const { items, nextCursor } = await page(filter, next);
    if (load === loads) change({ items: addItems(browse.items, items), next: nextCursor, more: 'idle' });
  } catch {
    if (load === loads) change({ more: 'failed' });
  }
}

/** Forgets every item, for when the student signs out. */
export function clearListings() {
  loads++;
  sellers.clear();
  set(NEW);
}

export async function getListing(listingId: number, signal?: AbortSignal) {
  const listing = await api<Listing>(`${LISTINGS}/${listingId}`, { auth: true, signal });
  noteSeller(listingId, listing.seller);
  return listing;
}

/** Resolves to its number. `form` already has the photos. */
export async function sendListing(form: FormData) {
  const { listingId } = await api<{ listingId: number }>(LISTINGS, { method: 'POST', form, auth: true });
  return listingId;
}

/** Replaces every detail. The photos stay. */
export async function editListing(listingId: number, { title, price, category, condition, description }: Details) {
  await api(`${LISTINGS}/${listingId}`, {
    method: 'PUT',
    json: { title: title.trim(), price: parsePrice(price), category, condition, description: description.trim() },
    auth: true,
  });
  void loadListings();
}

/** Can't be undone. */
export async function markSold(listingId: number) {
  await api(`${LISTINGS}/${listingId}/sold`, { method: 'POST', auth: true });
  change({ items: browse.items.filter((item) => item.listingId !== listingId) });
}

/** Its photos and conversations go too, for the buyers as well. */
export async function removeListing(listingId: number) {
  await api(`${LISTINGS}/${listingId}`, { method: 'DELETE', auth: true });
  hideItem('listing', listingId);
}

export async function reportInMarket(kind: MarketKind, id: number, reason: MarketReason) {
  await api(`${MARKET}/reports`, {
    method: 'POST',
    json: { kind: kind === 'listing' ? 'listing' : 'message', id, reason },
    auth: true,
  }).catch((error) => {
    // It went away while the sheet was open, which is what the student wanted.
    if (!(error instanceof ApiError && error.status === 404 && error.code.endsWith('_not_found'))) throw error;
  });
  hideItem(kind, id);
}
