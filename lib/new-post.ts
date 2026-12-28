import { useSyncExternalStore } from 'react';

import { api, ApiError } from '@/lib/api';
import { addToForm, type Photo } from '@/lib/photos';
import type { Post } from '@/lib/social';

type Draft = {
  body: string;
  photos: Photo[];
  buildingName: string | null;
  visibleTo: Post['visibleTo'];
};
type NewPost = {
  /** Kept when the screen closes or sending fails, until it's posted or the student signs out. */
  draft: Draft;
  /** The photo the service refused, counted from 1. */
  refused: number | null;
  /** Who can see the post that just went up, while the feed says so. */
  posted: Post['visibleTo'] | null;
};

const NEW: NewPost = {
  draft: { body: '', photos: [], buildingName: null, visibleTo: 'connections' },
  refused: null,
  posted: null,
};

let state = NEW;
const listeners = new Set<() => void>();

function set(next: NewPost) {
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

export const useNewPost = () => useSyncExternalStore(subscribe, read, read);

export const changeDraft = (part: Partial<Draft>) => set({ ...state, draft: { ...state.draft, ...part } });

export const addPhotos = (photos: Photo[]) => changeDraft({ photos: [...state.draft.photos, ...photos] });

export function removePhoto(id: string) {
  // The others move up, so the number no longer fits.
  set({ ...state, refused: null });
  changeDraft({ photos: state.draft.photos.filter((photo) => photo.id !== id) });
}

/** Takes "Your post is up" off the feed. */
export const forgetPosted = () => {
  if (state.posted) set({ ...state, posted: null });
};

export const clearNewPost = () => set(NEW);

export async function publish() {
  const { body, photos, buildingName, visibleTo } = state.draft;
  set({ ...state, refused: null });
  const form = new FormData();
  form.append('body', body.trim());
  form.append('visibleTo', visibleTo);
  if (buildingName) form.append('buildingName', buildingName);
  addToForm(form, photos);
  try {
    await api('/mavnav/social/posts', { method: 'POST', form, auth: true });
  } catch (error) {
    if (error instanceof ApiError && error.code === 'photo_refused' && typeof error.details.position === 'number')
      set({ ...state, refused: error.details.position });
    throw error;
  }
  set({ ...NEW, posted: visibleTo });
}
