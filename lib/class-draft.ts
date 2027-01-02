import { useSyncExternalStore } from 'react';

import { formFor, type ClassForm, type MyClass } from '@/lib/my-schedule';

/** The class being typed or changed. It's here because the building is chosen on a screen of its own. */
let draft: ClassForm = formFor(null);
const listeners = new Set<() => void>();

function set(next: ClassForm) {
  draft = next;
  listeners.forEach((listener) => listener());
}

/** Call it before opening the Class screen. Null starts a new class. */
export const startDraft = (one: MyClass | null) => set(formFor(one));
export const changeDraft = (to: Partial<ClassForm>) => set({ ...draft, ...to });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const read = () => draft;
export const useDraft = () => useSyncExternalStore(subscribe, read, read);
