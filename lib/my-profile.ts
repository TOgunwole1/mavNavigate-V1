import { useSyncExternalStore } from 'react';

import { api } from '@/lib/api';
import type { MyProfile } from '@/lib/social';

const PROFILE = '/mavnav/social/profile';

type State = { status: 'loading' | 'failed' } | { status: 'ready'; profile: MyProfile };

/** Shared by My profile and Edit profile. The alias comes from the account: Social hears of a new one later. */
let state: State = { status: 'loading' };
/** Counts changes, so an answer to an earlier request is dropped. */
let version = 0;
const listeners = new Set<() => void>();

function set(next: State) {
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

export const useMyProfile = () => useSyncExternalStore(subscribe, read, read);

export async function loadMyProfile() {
  const at = ++version;
  if (state.status === 'failed') set({ status: 'loading' });
  try {
    const profile = await api<MyProfile>(PROFILE, { auth: true });
    if (at === version) set({ status: 'ready', profile });
  } catch {
    // A profile that's already showing stays.
    if (at === version && state.status !== 'ready') set({ status: 'failed' });
  }
}

export async function saveMyProfile(about: string, visibleTo: MyProfile['visibleTo']) {
  const at = ++version;
  const profile = await api<MyProfile>(PROFILE, { method: 'PUT', json: { about: about.trim(), visibleTo }, auth: true });
  if (at === version) set({ status: 'ready', profile });
}

/** For when the student signs out. */
export function clearMyProfile() {
  version++;
  set({ status: 'loading' });
}
