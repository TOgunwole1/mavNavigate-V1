import { useEffect, useRef, useState } from 'react';

import { ApiError } from '@/lib/api';
import {
  changePost,
  deleteComment,
  getComments,
  getPost,
  getReplies,
  likeCommentById,
  likePost,
  socialFailure,
  useFeeds,
  writeComment,
} from '@/lib/board';
import { useHidden } from '@/lib/hidden';
import {
  addMyReply,
  addReplies,
  commentsTitle,
  isHidden,
  liked,
  likeComment,
  merge,
  withoutHidden,
  type Comment,
  type Post,
} from '@/lib/social';

type Found = { status: 'loading' | 'missing' | 'failed' } | { status: 'ready'; post: Post };

type Comments = {
  status: 'loading' | 'ready' | 'failed';
  items: Comment[];
  next: string | null;
  /** The page after `items`. */
  more: 'idle' | 'loading' | 'failed';
};

const NO_COMMENTS: Comments = { status: 'loading', items: [], next: null, more: 'idle' };

/** One post and its comments, which load separately: the post still shows if they don't. */
export function usePost(postId: number, alias: string) {
  const [attempt, setAttempt] = useState(0);
  const [commentsAttempt, setCommentsAttempt] = useState(0);
  const [found, setFound] = useState<Found>({ status: 'loading' });
  const [comments, setComments] = useState<Comments>(NO_COMMENTS);
  /** The comment whose replies are on their way. */
  const [repliesOf, setRepliesOf] = useState<number | null>(null);
  const busy = useRef(false);
  const feeds = useFeeds();
  const inFeed = [...feeds.everyone.items, ...feeds.connections.items].find((item) => item.postId === postId);

  useEffect(() => {
    const controller = new AbortController();
    getPost(postId, controller.signal).then(
      (post) => setFound({ status: 'ready', post }),
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setFound({ status: error instanceof ApiError && error.code === 'post_not_found' ? 'missing' : 'failed' });
      }
    );
    return () => controller.abort();
  }, [attempt, postId]);

  useEffect(() => {
    const controller = new AbortController();
    getComments(postId, undefined, controller.signal).then(
      // Keeps a comment that was written while these were on their way.
      ({ items, nextCursor }) =>
        setComments((now) => ({ ...now, status: 'ready', items: merge(now.items, items), next: nextCursor })),
      () => {
        if (!controller.signal.aborted) setComments((now) => ({ ...now, status: 'failed' }));
      }
    );
    return () => controller.abort();
  }, [commentsAttempt, postId]);

  const retryComments = () => {
    setComments((now) => ({ ...now, status: 'loading' }));
    setCommentsAttempt((count) => count + 1);
  };

  const retry = () => {
    setFound({ status: 'loading' });
    setAttempt((count) => count + 1);
    retryComments();
  };

  /** After a failure, only `again` asks again. */
  const moreComments = async (again = false) => {
    const { next, more, status } = comments;
    if (busy.current || status !== 'ready' || !next || (more === 'failed' && !again)) return;
    busy.current = true;
    setComments((now) => ({ ...now, more: 'loading' }));
    await getComments(postId, next).then(
      ({ items, nextCursor }) =>
        setComments((now) => ({ ...now, items: merge(now.items, items), next: nextCursor, more: 'idle' })),
      () => setComments((now) => ({ ...now, more: 'failed' }))
    );
    busy.current = false;
  };

  const moreReplies = async ({ commentId, repliesCursor }: Comment) => {
    if (!repliesCursor || repliesOf !== null) return;
    setRepliesOf(commentId);
    await getReplies(commentId, repliesCursor).then(
      ({ items, nextCursor }) =>
        setComments((now) => ({ ...now, items: addReplies(now.items, commentId, items, nextCursor) })),
      // The button stays, to try again.
      () => {}
    );
    setRepliesOf(null);
  };

  const like = () => {
    if (found.status !== 'ready') return;
    likePost(postId, !found.post.likedByMe, (on) =>
      setFound((now) => (now.status === 'ready' ? { ...now, post: liked(now.post, on) } : now))
    );
  };

  const likeOne = (commentId: number, on: boolean) =>
    likeCommentById(commentId, on, (value) =>
      setComments((now) => ({ ...now, items: likeComment(now.items, commentId, value) }))
    );

  /** Resolves to what to say if it failed, or null. */
  const write = async (text: string, parentId?: number): Promise<string | null> => {
    const body = text.trim();
    try {
      const { commentId } = await writeComment(postId, body, parentId);
      const mine = {
        commentId,
        author: { studentId: 0, alias },
        body,
        postedAt: new Date().toISOString(),
        likeCount: 0,
        likedByMe: false,
        hidden: false,
        mine: true,
      };
      setComments((now) => ({
        ...now,
        items: parentId
          ? addMyReply(now.items, parentId, mine)
          : merge(now.items, [{ ...mine, replyCount: 0, replies: [], repliesCursor: null }]),
      }));
      changePost(postId, (item) => ({ ...item, commentCount: item.commentCount + 1 }));
      return null;
    } catch (error) {
      return socialFailure(error);
    }
  };

  /** `count` is the comment and its replies. */
  const removeOne = (commentId: number, count: number) => deleteComment(postId, commentId, count);

  const hidden = useHidden();
  const items = withoutHidden(comments.items, hidden);
  const gone = isHidden(hidden, 'post', postId, found.status === 'ready' ? found.post.author.studentId : undefined);
  const complete = comments.status === 'ready' && comments.next === null;
  return {
    found,
    /** Deleted, reported or its author blocked, just now. */
    gone,
    retry,
    comments: { ...comments, items },
    retryComments,
    moreComments,
    repliesOf,
    moreReplies,
    title: commentsTitle(items, complete, inFeed?.commentCount),
    like,
    likeOne,
    removeOne,
    write,
  };
}
