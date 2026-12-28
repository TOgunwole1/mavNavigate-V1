import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { api } from '@/lib/api';
import { CHATS, getMessages } from '@/lib/chats';
import {
  isGone,
  isUnread,
  newestAt,
  NOTHING_READ,
  type Chat,
  type Hidden,
  type Message,
  type Page,
  type ReadMarks,
} from '@/lib/social';

/**
 * Which chats have messages the student hasn't opened on this phone. The service doesn't know, so the
 * phone remembers the last message seen in each chat: numbers and times, never the words.
 */
const STORAGE_KEY = '@mavNavigate_readChats';
/** So a long list doesn't ask for everything at once. */
const AT_ONCE = 4;

type Latest = {
  studentId: number;
  /** The chat's `lastMessageAt` when `message` was read, to tell when there is something newer. */
  at: string;
  message: Message | null;
};
type State = { latest: Readonly<Record<number, Latest>>; marks: ReadMarks };

const EMPTY: State = { latest: {}, marks: NOTHING_READ };
let state = EMPTY;
let loading: Promise<void> | undefined;
/** Counts sign-outs, so an answer about an earlier student is dropped. */
let visit = 0;
const asking = new Set<number>();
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

function load() {
  const at = visit;
  loading ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((saved) => {
      if (saved && at === visit) set({ ...state, marks: { ...NOTHING_READ, ...(JSON.parse(saved) as ReadMarks) } });
    })
    .catch(() => {});
  return loading;
}

function setMarks(marks: ReadMarks) {
  set({ ...state, marks });
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(marks)).catch(() => {});
}

const setLatest = (chatId: number, latest: Latest) =>
  set({ ...state, latest: { ...state.latest, [chatId]: latest } });

async function lookAtOne({ chatId, other, lastMessageAt }: Chat) {
  const at = visit;
  asking.add(chatId);
  try {
    const { items } = await getMessages(chatId);
    if (at === visit) setLatest(chatId, { studentId: other.studentId, at: lastMessageAt, message: items[0] ?? null });
  } catch {
    // What was known stays, and the next look tries again.
  } finally {
    asking.delete(chatId);
  }
}

/** Reads the last message of each chat that has changed. */
export async function lookAt(chats: Chat[]) {
  const at = visit;
  await load();
  if (at !== visit) return;
  // The first time on this phone, what's there already counts as read.
  if (state.marks.since === null) setMarks({ ...state.marks, since: newestAt(chats) });
  const changed = chats.filter(({ chatId, lastMessageAt }) => state.latest[chatId]?.at !== lastMessageAt && !asking.has(chatId));
  while (changed.length > 0 && at === visit) await Promise.all(changed.splice(0, AT_ONCE).map(lookAtOne));
}

/** For the dot on Social: looks at the most recent chats. */
export async function checkChats() {
  const at = visit;
  const page = await api<Page<Chat>>(CHATS, { auth: true }).catch(() => null);
  if (page && at === visit) await lookAt(page.items);
}

/** `message` is the newest one on the screen of an open chat. */
export async function markRead(chatId: number, studentId: number, message: Message) {
  const at = visit;
  await load();
  if (at !== visit) return;
  const known = state.latest[chatId];
  if (known?.message?.messageId !== message.messageId)
    setLatest(chatId, { studentId, at: message.sentAt, message });
  if ((state.marks.chats[chatId] ?? 0) < message.messageId)
    setMarks({ ...state.marks, chats: { ...state.marks.chats, [chatId]: message.messageId } });
}

/** Forgets the messages. What was read stays, for a student who only has to confirm their email again. */
export function clearLatest() {
  visit++;
  set({ ...state, latest: {} });
}

/** For when the student signs out: the next one may be someone else. */
export async function forgetRead() {
  visit++;
  loading = undefined;
  set(EMPTY);
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}

const useUnread = () => useSyncExternalStore(subscribe, read, read);

/** The last message of a chat, once it's known, and whether the student has yet to see it. */
export function useLatest() {
  const { latest, marks } = useUnread();
  return (chatId: number) => {
    const message = latest[chatId]?.message ?? null;
    return { message, unread: isUnread(chatId, message, marks) };
  };
}

export function useAnyUnread(hidden: Hidden) {
  const { latest, marks } = useUnread();
  return Object.entries(latest).some(
    ([chatId, { studentId, message }]) => !isGone(hidden, studentId) && isUnread(Number(chatId), message, marks)
  );
}
