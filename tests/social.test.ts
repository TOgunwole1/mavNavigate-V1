import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addMyReply,
  addNewest,
  addOlder,
  addPage,
  addReplies,
  agoText,
  chatTime,
  commentsTitle,
  createLikes,
  liked,
  likeComment,
  connectionsText,
  isHidden,
  merge,
  messageTime,
  paragraphs,
  startsAfterPause,
  withoutHidden,
  NOTHING_HIDDEN,
  NOTHING_READ,
  isNewRequest,
  isChatRemoved,
  isUnread,
  newestAt,
  previewText,
  searchWords,
  studentCount,
  type Comment,
  type FeedItem,
  type Message,
  type Reply,
} from '../lib/social.ts';

const NOW = Date.parse('2026-12-27T18:00:00Z');
const ago = (ms: number) => agoText(new Date(NOW - ms).toISOString(), NOW);
const MINUTE = 60_000;

const reply = (commentId: number): Reply => ({
  commentId,
  author: { studentId: 7, alias: 'study-owl' },
  body: 'Hello',
  postedAt: '2026-12-27T17:00:00Z',
  likeCount: 2,
  likedByMe: false,
  hidden: false,
  mine: false,
});
const comment = (commentId: number, replies: Reply[] = [], replyCount = replies.length): Comment => ({
  ...reply(commentId),
  replies,
  replyCount,
  repliesCursor: replyCount > replies.length ? 'more' : null,
});
const ids = (items: { commentId: number }[]) => items.map(({ commentId }) => commentId);

test('says how long ago in the designs’ words', () => {
  assert.equal(ago(20_000), 'now');
  assert.equal(ago(-5 * MINUTE), 'now', 'a phone clock that is behind');
  assert.equal(ago(9 * MINUTE), '9 min');
  assert.equal(ago(59.9 * MINUTE), '59 min');
  assert.equal(ago(3 * 60 * MINUTE), '3 h');
  assert.equal(ago(48 * 60 * MINUTE), '2 d');
  assert.equal(ago(10 * 24 * 60 * MINUTE), 'Dec 17');
  assert.equal(ago(400 * 24 * 60 * MINUTE), 'Nov 22, 2025');
  assert.equal(agoText('?', NOW), '');
});

test('leaves the headline out of the paragraphs', () => {
  assert.deepEqual(paragraphs('Volleyball\nAll levels.\n\n  Bring water. '), ['All levels.', 'Bring water.']);
  assert.deepEqual(paragraphs('Only a headline'), []);
});

test('a like counts once', () => {
  const once = liked(reply(1), true);
  assert.deepEqual([once.likeCount, once.likedByMe], [3, true]);
  assert.equal(liked(once, true), once);
  assert.equal(liked(once, false).likeCount, 2);
});

test('likes a comment or a reply', () => {
  const list = [comment(1, [reply(2)]), comment(3)];
  assert.equal(likeComment(list, 3, true)[1].likeCount, 3);
  const changed = likeComment(list, 2, true);
  assert.equal(changed[0].replies[0].likeCount, 3);
  assert.equal(changed[0].likeCount, 2);
});

test('a comment just written isn’t shown twice when its page comes', () => {
  const list = merge([comment(1), comment(9)], [comment(4), comment(9)]);
  assert.deepEqual(ids(list), [1, 4, 9]);
});

test('counts a reply just written, and keeps the way to the rest', () => {
  const list = addMyReply([comment(1, [reply(2)], 5)], 1, reply(20));
  assert.equal(list[0].replyCount, 6);
  assert.equal(list[0].repliesCursor, 'more');
  const rest = addReplies(list, 1, [reply(3), reply(20)], null);
  assert.deepEqual(ids(rest[0].replies), [2, 3, 20]);
  assert.equal(rest[0].replyCount, 6);
  assert.equal(rest[0].repliesCursor, null);
});

test('titles the comments only with a count it knows', () => {
  assert.equal(commentsTitle([comment(1, [reply(2)]), comment(3)], true, 99), '3 comments');
  assert.equal(commentsTitle([comment(1)], true, undefined), '1 comment');
  assert.equal(commentsTitle([], true, undefined), '0 comments');
  assert.equal(commentsTitle([comment(1)], false, 41), '41 comments');
  assert.equal(commentsTitle([comment(1)], false, undefined), 'Comments');
});

test('a post isn’t listed twice', () => {
  const item = (postId: number) => ({ postId }) as FeedItem;
  assert.deepEqual(
    addPage([item(5), item(4)], [item(4), item(3)]).map(({ postId }) => postId),
    [5, 4, 3]
  );
});

test('quick taps send only the last choice, one at a time', async () => {
  const sent: boolean[] = [];
  let release = () => {};
  const like = createLikes((_, on) => {
    sent.push(on);
    return new Promise<void>((resolve) => (release = resolve));
  });
  const undo = () => assert.fail('nothing failed');
  const first = like('a', true, undo);
  void like('a', false, undo);
  void like('a', true, undo);
  release();
  await first;
  assert.deepEqual(sent, [true]);
});

test('a like that fails goes back to what the service has', async () => {
  const undone: boolean[] = [];
  const like = createLikes(() => Promise.reject(new Error('offline')));
  await like('a', true, (on) => undone.push(on));
  assert.deepEqual(undone, [false]);
  await like('a', true, (on) => undone.push(on));
  assert.deepEqual(undone, [false, false], 'and can be tried again');
});

test('a count of students never sounds complete when more are left', () => {
  assert.equal(studentCount(0), 'None');
  assert.equal(studentCount(1), '1 student');
  assert.equal(studentCount(3), '3 students');
  assert.equal(studentCount(20, true), '20+ students');
  assert.equal(studentCount(1, true), '1+ students');
});

const message = (messageId: number, sentAt = '2026-12-27T17:00:00Z'): Message => ({ messageId, mine: false, body: 'Hi', sentAt });
const thread = (messageIds: number[], nextCursor: string | null = null) => ({
  items: messageIds.map((id) => message(id)),
  nextCursor,
});
const messageIds = ({ items }: { items: Message[] }) => items.map(({ messageId }) => messageId);

test('new messages join the ones already here, and older pages keep their place', () => {
  const joined = addNewest(thread([5, 4, 3, 2, 1], 'older'), thread([7, 6, 5, 4], 'newer'));
  assert.deepEqual(messageIds(joined), [7, 6, 5, 4, 3, 2, 1]);
  assert.equal(joined.nextCursor, 'older');
});

test('a chat that missed a whole page starts again, so no gap is hidden', () => {
  const again = addNewest(thread([3, 2, 1]), thread([30, 29, 28], 'more'));
  assert.deepEqual(messageIds(again), [30, 29, 28]);
  assert.equal(again.nextCursor, 'more');
});

test('a message just sent stays when an earlier answer arrives, and a reported one goes', () => {
  assert.deepEqual(messageIds(addNewest(thread([6, 5, 4, 3]), thread([5, 3]))), [6, 5, 3]);
});

test('older messages go under the others once', () => {
  const all = addOlder(thread([5, 4], 'x'), thread([4, 3, 2]));
  assert.deepEqual(messageIds(all), [5, 4, 3, 2]);
  assert.equal(all.nextCursor, null);
});

test('chat times name the day a person would', () => {
  const now = new Date(2026, 11, 27, 18, 0).getTime();
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 8).toISOString();
  assert.equal(chatTime(at(27, 14), now), '2:08 PM');
  assert.equal(chatTime(at(26, 23), now), 'Sat');
  assert.equal(chatTime(at(3, 14), now), 'Dec 3');
  assert.equal(messageTime(at(27, 14), now), 'Today, 2:08 PM');
  assert.equal(messageTime(at(26, 23), now), 'Yesterday, 11:08 PM');
  assert.equal(messageTime(at(3, 14), now), 'Dec 3, 2:08 PM');
});

test('the time shows on the first message and after a pause', () => {
  const first = message(1, '2026-12-27T17:00:00Z');
  assert.equal(startsAfterPause(first, undefined, 3_600_000), true);
  assert.equal(startsAfterPause(message(2, '2026-12-27T17:30:00Z'), first, 3_600_000), false);
  assert.equal(startsAfterPause(message(3, '2026-12-27T18:30:00Z'), first, 3_600_000), true);
});

test('hiding a comment, a reply or a student takes them off the list and the count', () => {
  const replies = [reply(2), { ...reply(3), author: { studentId: 9, alias: 'loud-tuba' } }];
  const comments = [comment(1, replies, 5), comment(4)];
  const hide = (items: string[], students: number[] = []) => ({ ...NOTHING_HIDDEN, items: new Set(items), students: new Set(students) });
  assert.deepEqual(withoutHidden(comments, NOTHING_HIDDEN), comments);
  assert.deepEqual(ids(withoutHidden(comments, hide(['comment:4']))), [1]);
  const [first] = withoutHidden(comments, hide(['comment:2'], [9]));
  assert.deepEqual([ids(first.replies), first.replyCount], [[], 3]);
  assert.equal(commentsTitle(withoutHidden(comments, hide([], [9])), true, undefined), '6 comments');
});

test('a post is hidden by itself, with its blocked author, or with a reported profile', () => {
  const hidden = { ...NOTHING_HIDDEN, items: new Set(['post:1', 'profile:8']), students: new Set([9]) };
  assert.equal(isHidden(hidden, 'post', 1, 7), true);
  assert.equal(isHidden(hidden, 'comment', 1, 7), false);
  assert.equal(isHidden(hidden, 'post', 2, 8), true);
  assert.equal(isHidden(hidden, 'post', 2, 9), true);
  assert.equal(isHidden(hidden, 'post', 2, 7), false);
});

test('a deleted chat stays away until there is a newer message', () => {
  const hidden = {
    ...NOTHING_HIDDEN,
    chats: new Map([
      [1, { at: '2026-12-28T10:00:00.5Z' }],
      [2, { at: null }],
    ]),
  };
  assert.equal(isChatRemoved(hidden, 1, '2026-12-28T10:00:00.5Z'), true);
  assert.equal(isChatRemoved(hidden, 1, '2026-12-28T10:00:01Z'), false);
  assert.equal(isChatRemoved(hidden, 2, '2026-12-28T10:00:00Z'), false);
  assert.equal(isChatRemoved(hidden, 3, '2026-12-28T10:00:00Z'), false);
});

test('connections are summed up with the requests that wait', () => {
  const some = (count: number, more = false) => ({ count, more });
  assert.equal(connectionsText(some(3), some(1)), '3 students · 1 request');
  assert.equal(connectionsText(some(1), some(0)), '1 student');
  assert.equal(connectionsText(some(0), some(2)), '2 requests');
  assert.equal(connectionsText(some(0), some(0)), 'None');
  assert.equal(connectionsText(some(20, true), some(20, true)), '20+ students · 20+ requests');
});

test('a search waits for two letters and ignores extra spaces', () => {
  assert.equal(searchWords(' s '), '');
  assert.equal(searchWords('  study   group '), 'study group');
});

test('only a message from the other student, after the last one seen, is unread', () => {
  const from = (messageId: number, mine: boolean, sentAt: string) => ({ messageId, mine, body: 'Hi', sentAt });
  const since = newestAt([{ lastMessageAt: '2026-12-01T10:00:00.123456Z' }, { lastMessageAt: '2026-11-01T10:00:00Z' }]);
  const marks = { ...NOTHING_READ, since, chats: { 7: 50 } };
  assert.equal(isUnread(7, from(51, false, '2026-12-02T10:00:00Z'), marks), true);
  assert.equal(isUnread(7, from(50, false, '2026-12-02T10:00:00Z'), marks), false);
  assert.equal(isUnread(7, from(51, true, '2026-12-02T10:00:00Z'), marks), false);
  // A chat never opened on this phone: read if it was there before, new after that.
  assert.equal(isUnread(8, from(40, false, '2026-12-01T10:00:00.123456Z'), marks), false);
  assert.equal(isUnread(8, from(60, false, '2026-12-02T10:00:00Z'), marks), true);
  assert.equal(isUnread(8, null, marks), false);
  assert.equal(isUnread(8, from(60, false, '2026-12-02T10:00:00Z'), NOTHING_READ), false);
  assert.equal(newestAt([]), '1970-01-01T00:00:00.000Z');
});

test('a message request is new until the list was seen', () => {
  const request = { sentAt: '2026-12-28T10:00:00.5Z' };
  assert.equal(isNewRequest(request, NOTHING_READ), true);
  assert.equal(isNewRequest(request, { ...NOTHING_READ, requests: '2026-12-28T10:00:00Z' }), true);
  assert.equal(isNewRequest(request, { ...NOTHING_READ, requests: request.sentAt }), false);
});

test('a preview is one line and says when it is mine', () => {
  const message = { messageId: 1, mine: true, body: ' See you\n\nthere! ', sentAt: '' };
  assert.equal(previewText(message), 'You: See you there!');
  assert.equal(previewText({ ...message, mine: false }), 'See you there!');
});
