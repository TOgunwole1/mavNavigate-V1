import { useSyncExternalStore } from 'react';

import { api } from '@/lib/api';
import { hideStudent, showStudent } from '@/lib/hidden';
import type { Page } from '@/lib/social';

const BLOCKS = '/mavnav/account/blocks';

export type Blocked = { studentId: number; alias: string | null; blockedAt: string };
type Blocks = { status: 'loading' | 'ready' | 'failed'; items: Blocked[]; next: string | null };

const NEW: Blocks = { status: 'loading', items: [], next: null };

let blocks = NEW;
/** Counts changes to the list, so an answer from before one is dropped. */
let version = 0;
const listeners = new Set<() => void>();

function set(next: Blocks) {
  blocks = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => blocks;

/** The students this one has blocked, newest first. Account counts them and Blocked students lists them. */
export const useBlocks = () => useSyncExternalStore(subscribe, read, read);

export function clearBlocks() {
  version++;
  set(NEW);
}

/** Loads the list again. One that's already showing stays until the answer, and if there is none. */
export async function loadBlocks() {
  const at = ++version;
  try {
    const { items, nextCursor } = await api<Page<Blocked>>(BLOCKS, { auth: true });
    if (at === version) set({ status: 'ready', items, next: nextCursor });
  } catch {
    if (at === version && blocks.status !== 'ready') set({ ...NEW, status: 'failed' });
  }
}

export async function moreBlocks() {
  if (!blocks.next) return;
  const at = version;
  const { items, nextCursor } = await api<Page<Blocked>>(
    `${BLOCKS}?before=${encodeURIComponent(blocks.next)}`,
    { auth: true }
  );
  if (at === version) set({ status: 'ready', items: [...blocks.items, ...items], next: nextCursor });
}

/** They no longer see each other. Any connection stays, for if this is undone. */
export async function block(studentId: number) {
  await api(BLOCKS, { method: 'POST', json: { studentId }, auth: true });
  hideStudent(studentId);
}

export async function unblock(studentId: number) {
  await api(`${BLOCKS}/${studentId}`, { method: 'DELETE', auth: true });
  showStudent(studentId);
  version++;
  set({ ...blocks, items: blocks.items.filter((student) => student.studentId !== studentId) });
}
