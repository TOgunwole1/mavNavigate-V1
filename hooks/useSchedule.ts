import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import { BUILDINGS } from '@/lib/buildings';
import { dayOf, firstDay, fromSaved, toSaved, type MyClass, type Schedule } from '@/lib/my-schedule';
import type { FoundClass } from '@/lib/schedule';

const STORAGE_KEY = '@mavNavigate_schedule';

/** A chosen day counts only on the date it was chosen. */
type State = Schedule & { chosen: { day: number; date: string } | null };

let state: State = { classes: [], on: false, chosen: null };
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

const read = () => state;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function load() {
  loading ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((saved) => set(fromSaved(saved, BUILDINGS) ?? {}))
    .catch(() => {});
  return loading;
}

/** Waits for the saved schedule first, so that it can't replace a newer one. Never log any of it. */
async function change(next: (now: Schedule) => Partial<Schedule>) {
  await load();
  set(next(state));
  const { classes, on } = state;
  await (classes.length === 0
    ? AsyncStorage.removeItem(STORAGE_KEY)
    : AsyncStorage.setItem(STORAGE_KEY, toSaved({ classes, on }, BUILDINGS))
  ).catch(() => {});
}

export const showSchedule = (on: boolean) => change(() => ({ on }));

export const addClasses = (found: FoundClass[]) =>
  change(({ classes }) => {
    const next = Math.max(0, ...classes.map(({ id }) => id)) + 1;
    return { classes: [...classes, ...found.map((one, index) => ({ ...one, id: next + index }))] };
  });

export const changeClass = (id: number, to: Partial<FoundClass>) =>
  change(({ classes }) => ({ classes: classes.map((one) => (one.id === id ? { ...one, ...to } : one)) }));

/** Without its last class, there is nothing left to show. */
export const removeClass = (id: number) =>
  change(({ classes, on }) => {
    const left = classes.filter((one) => one.id !== id);
    return { classes: left, on: on && left.length > 0 };
  });

export const removeSchedule = () => change(() => ({ classes: [], on: false }));

const dateNow = () => new Date().toDateString();
/** Looks each minute, so that an app left open moves on to the next day. */
const everyMinute = (look: () => void) => {
  const timer = setInterval(look, 60_000);
  return () => clearInterval(timer);
};

const chooseDay = (day: number) => set({ chosen: { day, date: dateNow() } });

export type MySchedule = {
  classes: MyClass[];
  /** Whether the map shows it. */
  on: boolean;
  /** The day it shows, from Monday, which is 0. */
  day: number;
  today: number;
  chooseDay: (day: number) => void;
};

/** The student's classes, kept on this phone only. */
export function useSchedule(): MySchedule {
  const { classes, on, chosen } = useSyncExternalStore(subscribe, read, read);
  useEffect(() => void load(), []);
  const date = useSyncExternalStore(everyMinute, dateNow, dateNow);
  const today = dayOf(new Date(date));
  const wanted = chosen?.date === date ? chosen.day : today;
  return { classes, on, day: firstDay(classes, wanted), today, chooseDay };
}
