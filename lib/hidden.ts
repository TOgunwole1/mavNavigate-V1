import { useSyncExternalStore } from 'react';

import type { MarketKind } from '@/lib/market';
import { NOTHING_HIDDEN, type Hidden, type Kind } from '@/lib/social';

/**
 * What the student reported, deleted or blocked. The services leave it out too, but a list already on
 * the phone still has it, and a new block takes them up to a minute.
 */
let hidden: Hidden = NOTHING_HIDDEN;
const listeners = new Set<() => void>();

function set(next: Hidden) {
  hidden = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => hidden;

export const useHidden = () => useSyncExternalStore(subscribe, read, read);

export const hideItem = (kind: Kind | MarketKind, id: number) =>
  set({ ...hidden, items: new Set(hidden.items).add(`${kind}:${id}`) });

export const hideStudent = (studentId: number) =>
  set({ ...hidden, students: new Set(hidden.students).add(studentId) });

export const hideChat = (chatId: number, at: string | null) =>
  set({ ...hidden, chats: new Map(hidden.chats).set(chatId, { at }) });

export function showStudent(studentId: number) {
  const students = new Set(hidden.students);
  students.delete(studentId);
  set({ ...hidden, students });
}

/** For when the student signs out. */
export const clearHidden = () => set(NOTHING_HIDDEN);
