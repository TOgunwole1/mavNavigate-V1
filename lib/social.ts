/** Paths on the gateway, which need the student's token. They change with the photo. */
export type PhotoLinks = { thumbUrl: string; fullUrl: string };

/** `photo`: null without one. Missing from a Social service that doesn't have profile photos yet. */
export type Author = { studentId: number; alias: string; photo?: PhotoLinks | null };

/** One post in the feed. `photos` are thumbnails, which need the student's token. */
export type FeedItem = {
  postId: number;
  author: Author;
  headline: string;
  preview: string | null;
  buildingName: string | null;
  photos: string[];
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  postedAt: string;
  /** Reported by three students. Only its author still sees it. */
  hidden: boolean;
  mine: boolean;
};

export type Post = {
  postId: number;
  author: Author;
  headline: string;
  /** All of the text, headline included. */
  body: string;
  buildingName: string | null;
  visibleTo: 'students' | 'connections';
  photos: { position: number; thumbUrl: string; fullUrl: string }[];
  likeCount: number;
  likedByMe: boolean;
  postedAt: string;
  hidden: boolean;
  mine: boolean;
};

/** The signed-in student's own profile. `hidden`: reported by enough students that others can't see it. */
export type MyProfile = {
  studentId: number;
  about: string | null;
  hidden: boolean;
  photo?: PhotoLinks | null;
};

export type Reply = {
  commentId: number;
  author: Author;
  body: string;
  postedAt: string;
  likeCount: number;
  likedByMe: boolean;
  hidden: boolean;
  mine: boolean;
};

export type Comment = Reply & { replyCount: number; replies: Reply[]; repliesCursor: string | null };

export type Page<T> = { items: T[]; nextCursor: string | null };

/** "None", "1 student". `more`: there are others that haven't been loaded. */
export const studentCount = (count: number, more = false) =>
  more ? `${count}+ students` : count === 0 ? 'None' : count === 1 ? '1 student' : `${count} students`;

type Count = { count: number; more: boolean };

/** "3 students · 1 request" */
export function connectionsText(connected: Count, requests: Count) {
  if (requests.count === 0) return studentCount(connected.count, connected.more);
  const waiting = requests.more ? `${requests.count}+ requests` : requests.count === 1 ? '1 request' : `${requests.count} requests`;
  return connected.count === 0 ? waiting : `${studentCount(connected.count, connected.more)} · ${waiting}`;
}

type Likeable = { likedByMe: boolean; likeCount: number };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "9 min", "3 h", "2 d", then the date. */
export function agoText(at: string, now: number) {
  const then = Date.parse(at);
  if (Number.isNaN(then)) return '';
  const age = now - then;
  if (age < MINUTE) return 'now';
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min`;
  if (age < DAY) return `${Math.floor(age / HOUR)} h`;
  if (age < 7 * DAY) return `${Math.floor(age / DAY)} d`;
  const date = new Date(then);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(!sameYear && { year: 'numeric' }),
  });
}

/** The post's text after its headline, which is the first line. One entry for each paragraph. */
export const paragraphs = (body: string) =>
  body
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean);

export function liked<T extends Likeable>(item: T, on: boolean): T {
  if (item.likedByMe === on) return item;
  return { ...item, likedByMe: on, likeCount: Math.max(0, item.likeCount + (on ? 1 : -1)) };
}

/** Adds newer copies and new ones, oldest first. A comment just written can also come with a later page. */
export function merge<T extends { commentId: number }>(have: T[], more: T[]): T[] {
  const byId = new Map(have.map((item) => [item.commentId, item]));
  for (const item of more) byId.set(item.commentId, item);
  return [...byId.values()].sort((a, b) => a.commentId - b.commentId);
}

export function addReplies(comments: Comment[], parentId: number, replies: Reply[], cursor?: string | null) {
  return comments.map((comment) =>
    comment.commentId === parentId
      ? {
          ...comment,
          replies: merge(comment.replies, replies),
          repliesCursor: cursor === undefined ? comment.repliesCursor : cursor,
        }
      : comment
  );
}

/** A reply the student just wrote, which the count doesn't have yet. */
export const addMyReply = (comments: Comment[], parentId: number, reply: Reply) =>
  addReplies(comments, parentId, [reply]).map((comment) =>
    comment.commentId === parentId ? { ...comment, replyCount: comment.replyCount + 1 } : comment
  );

export const likeComment = (comments: Comment[], commentId: number, on: boolean): Comment[] =>
  comments.map((comment) => {
    if (comment.commentId === commentId) return liked(comment, on);
    if (!comment.replies.some((reply) => reply.commentId === commentId)) return comment;
    return {
      ...comment,
      replies: comment.replies.map((reply) => (reply.commentId === commentId ? liked(reply, on) : reply)),
    };
  });

/** Only the feed says how many comments a post has, so count them once every page is here. */
export function commentsTitle(comments: Comment[], complete: boolean, feedCount: number | undefined) {
  const count = complete ? comments.reduce((sum, { replyCount }) => sum + 1 + replyCount, 0) : feedCount;
  if (count === undefined) return 'Comments';
  return count === 1 ? '1 comment' : `${count} comments`;
}

/** Adds a page to the feed. A post can come twice if the list was loaded again in between. */
export function addPage(items: FeedItem[], page: FeedItem[]) {
  const known = new Set(items.map(({ postId }) => postId));
  return [...items, ...page.filter(({ postId }) => !known.has(postId))];
}

/**
 * Sends likes one at a time for each post or comment, and only the last thing the student chose, so
 * quick taps can't arrive in the wrong order. `undo` gets what the service has when sending fails.
 */
export function createLikes(send: (path: string, on: boolean) => Promise<unknown>) {
  const wanted = new Map<string, boolean>();

  return async (path: string, on: boolean, undo: (on: boolean) => void) => {
    const busy = wanted.has(path);
    wanted.set(path, on);
    if (busy) return;
    let saved = !on;
    try {
      while (wanted.get(path) !== saved) {
        const next = wanted.get(path)!;
        await send(path, next);
        saved = next;
      }
    } catch {
      if (wanted.get(path) !== saved) undo(saved);
    } finally {
      wanted.delete(path);
    }
  };
}

export type Connection = 'self' | 'none' | 'sent' | 'received' | 'connected';
/** `sent`: also when they declined, which nobody is told. `closed`: only connecting opens it again. */
export type ChatState = 'none' | 'sent' | 'received' | 'open' | 'closed';
export type Student = Author & {
  about: string | null;
  connection: Connection;
  /** Null on the student's own profile. */
  chat: { state: ChatState; chatId: number | null } | null;
};
export type FoundStudent = Author & { connection: Connection };

/** How the signed-in student stands with another. */
export const CONNECTION_TEXT: Partial<Record<Connection, string>> = {
  sent: 'Asked to connect',
  received: 'Wants to connect',
  connected: 'Connected',
};

/** What to look for, or nothing yet: one letter would match half the board. */
export function searchWords(text: string) {
  const words = text.trim().replace(/\s+/g, ' ');
  return words.length < 2 ? '' : words;
}

export type Connected = { student: Author; at: string };
export type Chat = { chatId: number; other: Author; lastMessageAt: string; open: boolean; request: 'sent' | null };
/** Someone's first message, waiting for an answer. */
export type ChatRequest = { chatId: number; other: Author; body: string; sentAt: string };
export type Message = { messageId: number; mine: boolean; body: string; sentAt: string };
/** `sent` is mine, and `received` waits for my answer. */
export type RequestState = 'sent' | 'received' | null;
/** Newest first. When it isn't `open`, it can only be read. */
export type Messages = Page<Message> & { other: Author; open: boolean; request: RequestState };

const clock = (date: Date) => date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** Rounded, because a day is 23 or 25 hours long when the clocks change. */
const daysAgo = (at: number, now: number) => Math.round((midnight(now) - midnight(at)) / DAY);

/** For the list of chats: "2:14 PM" today, "Wed" this week, then "Dec 3". */
export function chatTime(at: string, now: number) {
  const date = new Date(at);
  const days = daysAgo(date.getTime(), now);
  if (days <= 0) return clock(date);
  if (days < 7) return date.toLocaleDateString('en-US', { weekday: 'short' });
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Above messages: "Today, 2:08 PM", "Yesterday, 9:15 AM", "Dec 3, 4:00 PM". */
export function messageTime(at: string, now: number) {
  const date = new Date(at);
  const days = daysAgo(date.getTime(), now);
  const day =
    days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${day}, ${clock(date)}`;
}

/** Whether the time shows above a message: it's the first one, or it came after a pause. */
export const startsAfterPause = (message: Message, before: Message | undefined, pauseMs: number) =>
  !before || Date.parse(message.sentAt) - Date.parse(before.sentAt) > pauseMs;

type Thread = { items: Message[]; nextCursor: string | null };

/** Puts the newest page on top of what's here. If they don't meet, some were missed, so start again from it. */
export function addNewest(have: Thread, newest: Thread): Thread {
  if (have.items.length === 0) return newest;
  const known = new Set(newest.items.map(({ messageId }) => messageId));
  if (newest.nextCursor && !have.items.some(({ messageId }) => known.has(messageId))) return newest;
  const oldest = newest.items.at(-1)?.messageId ?? Infinity;
  // A message that is gone from the page was reported, so it goes here too. One just sent stays.
  const newestId = newest.items[0]?.messageId ?? 0;
  const kept = have.items.filter(({ messageId }) => !known.has(messageId) && (messageId < oldest || messageId > newestId));
  return { items: sorted([...newest.items, ...kept]), nextCursor: have.nextCursor };
}

export function addOlder(have: Thread, older: Thread): Thread {
  const known = new Set(have.items.map(({ messageId }) => messageId));
  return {
    items: sorted([...have.items, ...older.items.filter(({ messageId }) => !known.has(messageId))]),
    nextCursor: older.nextCursor,
  };
}

const sorted = (items: Message[]) => items.sort((a, b) => b.messageId - a.messageId);

/** What can be reported, and why, as the service names them. */
export type Kind = 'post' | 'comment' | 'profile' | 'message' | 'chat';
export type Reason = 'harassment' | 'sexual_or_violent' | 'spam' | 'other';

/** `items` are "post:12". */
export type Hidden = {
  items: ReadonlySet<string>;
  students: ReadonlySet<number>;
  /** Chats deleted or reported, each with the time of its last message then, if known. */
  chats: ReadonlyMap<number, { at: string | null }>;
};
export const NOTHING_HIDDEN: Hidden = { items: new Set(), students: new Set(), chats: new Map() };

export const isHidden = (hidden: Hidden, kind: Kind, id: number, studentId?: number) =>
  hidden.items.has(`${kind}:${id}`) || (studentId !== undefined && isGone(hidden, studentId));

/** Blocked, or their profile was reported. */
export const isGone = (hidden: Hidden, studentId: number) =>
  hidden.students.has(studentId) || hidden.items.has(`profile:${studentId}`);

/** Deleted or reported, with nothing newer: another message brings a chat back. `lastAt` is its last message's time. */
export function isChatRemoved(hidden: Hidden, chatId: number, lastAt: string) {
  const at = hidden.chats.get(chatId)?.at;
  return at != null && Date.parse(lastAt) <= Date.parse(at);
}

/** Leaves out hidden comments and replies, and takes them off the counts. */
export function withoutHidden(comments: Comment[], hidden: Hidden): Comment[] {
  const shown = ({ commentId, author }: Reply) => !isHidden(hidden, 'comment', commentId, author.studentId);
  return comments.filter(shown).map((comment) => {
    const replies = comment.replies.filter(shown);
    const gone = comment.replies.length - replies.length;
    return gone === 0 ? comment : { ...comment, replies, replyCount: comment.replyCount - gone };
  });
}

/** What was read on this phone. `since`: anything older counts as read. `chats`: the last message seen in each.
 * `requests`: when the newest message request seen was sent. */
export type ReadMarks = { since: string | null; chats: Readonly<Record<number, number>>; requests: string | null };
export const NOTHING_READ: ReadMarks = { since: null, chats: {}, requests: null };

/** The latest time in a list of chats, or the beginning of time when there are none. */
export const newestAt = (chats: Pick<Chat, 'lastMessageAt'>[]) =>
  new Date(Math.max(0, ...chats.map(({ lastMessageAt }) => Date.parse(lastMessageAt)))).toISOString();

export function isUnread(chatId: number, message: Message | null, { since, chats }: ReadMarks) {
  if (!message || message.mine || since === null) return false;
  const seen = chats[chatId];
  return seen === undefined ? Date.parse(message.sentAt) > Date.parse(since) : message.messageId > seen;
}

/** Whether a message request came after the last ones the student saw in the list. */
export const isNewRequest = ({ sentAt }: Pick<ChatRequest, 'sentAt'>, { requests }: ReadMarks) =>
  requests === null || Date.parse(sentAt) > Date.parse(requests);

export const oneLine = (text: string) => text.trim().replace(/\s+/g, ' ');

/** For the list of chats. */
export const previewText = ({ mine, body }: Message) => `${mine ? 'You: ' : ''}${oneLine(body)}`;
