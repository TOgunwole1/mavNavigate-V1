import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { api } from '@/lib/api';
import { CHAT_REQUESTS, CHATS, getMessages } from '@/lib/chats';
import { hideChat } from '@/lib/hidden';
import {
  isGone,
  isNewRequest,
  isUnread,
  newestAt,
  NOTHING_READ,
  type Chat,
  type ChatRequest,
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
/** Message requests waiting for an answer, without their words. */
type Waiting = { studentId: number; sentAt: string };
type State = { latest: Readonly<Record<number, Latest>>; waiting: readonly Waiting[]; marks: ReadMarks };

const EMPTY: State = { latest: {}, waiting: [], marks: NOTHING_READ };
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
  const [page, requests] = await Promise.all([
    api<Page<Chat>>(CHATS, { auth: true }).catch(() => null),
    api<Page<ChatRequest>>(CHAT_REQUESTS, { auth: true }).catch(() => null),
  ]);
  if (requests && at === visit) setWaiting(requests.items);
  if (page && at === visit) await lookAt(page.items);
}

const setWaiting = (requests: ChatRequest[]) =>
  set({ ...state, waiting: requests.map(({ other, sentAt }) => ({ studentId: other.studentId, sentAt })) });

/** The student has these in front of them, so the dot on Social goes. */
export async function seeRequests(requests: ChatRequest[]) {
  const at = visit;
  await load();
  if (at !== visit) return;
  setWaiting(requests);
  const unseen = requests.filter((request) => isNewRequest(request, state.marks));
  if (unseen.length > 0)
    setMarks({ ...state.marks, requests: unseen.reduce((a, b) => (Date.parse(a.sentAt) > Date.parse(b.sentAt) ? a : b)).sentAt });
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

/** Once a chat was deleted or reported. Its old message must not show if a new one brings it back. */
export function chatRemoved(chatId: number) {
  const { [chatId]: removed, ...latest } = state.latest;
  set({ ...state, latest });
  hideChat(chatId, removed?.at ?? null);
}

/** Forgets the messages. What was read stays, for a student who only has to confirm their email again. */
export function clearLatest() {
  visit++;
  set({ ...state, latest: {}, waiting: [] });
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
  const { latest, waiting, marks } = useUnread();
  return (
    waiting.some((request) => !isGone(hidden, request.studentId) && isNewRequest(request, marks)) ||
    Object.entries(latest).some(
      ([chatId, { studentId, message }]) => !isGone(hidden, studentId) && isUnread(Number(chatId), message, marks)
    )
  );
}
