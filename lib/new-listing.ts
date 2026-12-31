import { useSyncExternalStore } from 'react';

import { ApiError } from '@/lib/api';
import { loadListings, sendListing } from '@/lib/listings';
import { NO_DETAILS, parsePrice, type Details } from '@/lib/market';
import { addToForm, type Photo } from '@/lib/photos';

type NewListing = {
  /** Kept when the screen closes or sending fails, until it's posted or the student signs out. */
  details: Details;
  photos: Photo[];
  /** The photo the service refused, counted from 1. */
  refused: number | null;
  /** The listing that just went up, while My listings says so. */
  posted: number | null;
};

const NEW: NewListing = { details: NO_DETAILS, photos: [], refused: null, posted: null };

let state = NEW;
const listeners = new Set<() => void>();

function set(next: NewListing) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => state;

export const useNewListing = () => useSyncExternalStore(subscribe, read, read);

export const changeDetails = (part: Partial<Details>) => set({ ...state, details: { ...state.details, ...part } });

export const addListingPhotos = (photos: Photo[]) => set({ ...state, photos: [...state.photos, ...photos] });

/** The others move up, so the refused number no longer fits. */
export const removeListingPhoto = (id: string) =>
  set({ ...state, refused: null, photos: state.photos.filter((photo) => photo.id !== id) });

/** Takes "Your listing is up" off My listings. */
export const forgetListed = () => {
  if (state.posted !== null) set({ ...state, posted: null });
};

export const clearNewListing = () => set(NEW);

export async function publishListing() {
  const { details, photos } = state;
  const price = parsePrice(details.price);
  if (price === null || !details.category || !details.condition) throw new Error('listing_not_complete');
  set({ ...state, refused: null });
  const form = new FormData();
  form.append('title', details.title.trim());
  form.append('description', details.description.trim());
  form.append('price', price.toFixed(2));
  form.append('category', details.category);
  form.append('condition', details.condition);
  addToForm(form, photos);
  try {
    set({ ...NEW, posted: await sendListing(form) });
  } catch (error) {
    if (error instanceof ApiError && error.code === 'photo_refused' && typeof error.details.position === 'number')
      set({ ...state, refused: error.details.position });
    throw error;
  }
  void loadListings();
}
