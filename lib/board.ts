import { useSyncExternalStore } from 'react';

import { api, ApiError } from '@/lib/api';
import { failureText } from '@/lib/account';
import { hideItem } from '@/lib/hidden';
import { chatRemoved } from '@/lib/unread';
import {
  addPage,
  createLikes,
  liked,
  type Comment,
  type FeedItem,
  type Kind,
  type Page,
  type Post,
  type Reason,
  type Reply,
} from '@/lib/social';

const SOCIAL = '/mavnav/social';

export type Tab = 'everyone' | 'connections';

export type Feed = {
  status: 'loading' | 'ready' | 'failed';
  items: FeedItem[];
  next: string | null;
  /** The page after `items`. */
  more: 'idle' | 'loading' | 'failed';
  /** The last refresh failed, so `items` is the list from before it. */
  refreshFailed: boolean;
};

const NEW: Feed = { status: 'loading', items: [], next: null, more: 'idle', refreshFailed: false };
const EMPTY: Record<Tab, Feed> = { everyone: NEW, connections: NEW };

let feeds = EMPTY;
/** Counts loads of each list, so an answer to an earlier one is dropped. */
const loads: Record<Tab, number> = { everyone: 0, connections: 0 };
const listeners = new Set<() => void>();

function set(next: Record<Tab, Feed>) {
  feeds = next;
  listeners.forEach((listener) => listener());
}

const change = (tab: Tab, part: Partial<Feed>) => set({ ...feeds, [tab]: { ...feeds[tab], ...part } });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => feeds;

/** Both lists. The feed and a post's page share them, so a like shows in both. */
export const useFeeds = () => useSyncExternalStore(subscribe, read, read);

/** Forgets every post, for when the student signs out. */
export function clearFeeds() {
  loads.everyone++;
  loads.connections++;
  set(EMPTY);
}

const page = (tab: Tab, before?: string) =>
  api<Page<FeedItem>>(
    `${SOCIAL}/feed?tab=${tab}${before ? `&before=${encodeURIComponent(before)}` : ''}`,
    { auth: true }
  );

/** Loads the newest posts. A list that's already showing stays until they arrive. */
export async function loadFeed(tab: Tab) {
  const load = ++loads[tab];
  try {
    const { items, nextCursor } = await page(tab);
    if (load === loads[tab]) change(tab, { ...NEW, status: 'ready', items, next: nextCursor });
  } catch {
    if (load !== loads[tab]) return;
    change(tab, feeds[tab].status === 'ready' ? { more: 'idle', refreshFailed: true } : { status: 'failed' });
  }
}

/** Shows the list as loading again, and the board then loads it. */
export const retryFeed = (tab: Tab) => change(tab, NEW);

/** The next page. After a failure, only `again` asks again. */
export async function loadMore(tab: Tab, again = false) {
  const { status, next, more } = feeds[tab];
  if (status !== 'ready' || !next || more === 'loading' || (more === 'failed' && !again)) return;
  const load = loads[tab];
  change(tab, { more: 'loading' });
  try {
    const { items, nextCursor } = await page(tab, next);
    if (load === loads[tab])
      change(tab, { items: addPage(feeds[tab].items, items), next: nextCursor, more: 'idle' });
  } catch {
    if (load === loads[tab]) change(tab, { more: 'failed' });
  }
}

/** Changes one post wherever the lists have it. */
export function changePost(postId: number, update: (item: FeedItem) => FeedItem) {
  const inFeed = (feed: Feed): Feed =>
    feed.items.some((item) => item.postId === postId)
      ? { ...feed, items: feed.items.map((item) => (item.postId === postId ? update(item) : item)) }
      : feed;
  set({ everyone: inFeed(feeds.everyone), connections: inFeed(feeds.connections) });
}

const sendLike = createLikes((path, on) => api(path, { method: on ? 'PUT' : 'DELETE', auth: true }));

/** Shows at once, and goes back if it couldn't be sent. `show` is for a page that has its own copy. */
export function likePost(postId: number, on: boolean, show?: (on: boolean) => void) {
  const both = (value: boolean) => {
    changePost(postId, (item) => liked(item, value));
    show?.(value);
  };
  both(on);
  void sendLike(`${SOCIAL}/posts/${postId}/like`, on, both);
}

export function likeCommentById(commentId: number, on: boolean, show: (on: boolean) => void) {
  show(on);
  void sendLike(`${SOCIAL}/comments/${commentId}/like`, on, show);
}

export const getPost = (postId: number, signal: AbortSignal) =>
  api<Post>(`${SOCIAL}/posts/${postId}`, { auth: true, signal });

const after = (cursor?: string) => (cursor ? `?before=${encodeURIComponent(cursor)}` : '');

export const getComments = (postId: number, cursor?: string, signal?: AbortSignal) =>
  api<Page<Comment>>(`${SOCIAL}/posts/${postId}/comments${after(cursor)}`, { auth: true, signal });

export const getReplies = (commentId: number, cursor: string) =>
  api<Page<Reply>>(`${SOCIAL}/comments/${commentId}/replies${after(cursor)}`, { auth: true });

export const writeComment = (postId: number, body: string, parentCommentId?: number) =>
  api<{ commentId: number }>(`${SOCIAL}/posts/${postId}/comments`, {
    method: 'POST',
    json: { body, parentCommentId },
    auth: true,
  });

export async function deletePost(postId: number) {
  await api(`${SOCIAL}/posts/${postId}`, { method: 'DELETE', auth: true });
  hideItem('post', postId);
}

/** `count` is the comment and its replies. */
export async function deleteComment(postId: number, commentId: number, count: number) {
  await api(`${SOCIAL}/comments/${commentId}`, { method: 'DELETE', auth: true });
  hideItem('comment', commentId);
  changePost(postId, (item) => ({ ...item, commentCount: Math.max(0, item.commentCount - count) }));
}

export async function report(kind: Kind, id: number, reason: Reason) {
  await api(`${SOCIAL}/reports`, { method: 'POST', json: { kind, id, reason }, auth: true }).catch((error) => {
    // It went away while the sheet was open, which is what the student wanted.
    if (!(error instanceof ApiError && error.status === 404 && error.code.endsWith('_not_found'))) throw error;
  });
  if (kind === 'chat') chatRemoved(id);
  else hideItem(kind, id);
}

/** What to show for a failed request. */
export const socialFailure = (error: unknown) =>
  // A new alias takes a moment to reach Social, and it's too early to say "Choose an alias first".
  error instanceof ApiError && error.code === 'profile_missing'
    ? 'Your profile isn’t ready yet. Try again in a moment.'
    : failureText(error);
