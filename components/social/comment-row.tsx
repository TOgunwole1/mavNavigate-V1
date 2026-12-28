import { Pressable, Text, View } from 'react-native';

import { Avatar, MyAvatar } from '@/components/avatar';
import { MoreButton } from '@/components/social/more-button';
import { Icon } from '@/components/ui/icon';
import { makeStyles } from '@/hooks/useColors';
import { agoText, type Author, type Comment, type Reply } from '@/lib/social';

type Shared = {
  /** Who wrote the post, for "author" beside their comments. */
  post: { author: Author; mine: boolean };
  now: number;
  onLike: (commentId: number, on: boolean) => void;
  /** Replies go under the top comment, whichever of its replies was answered. */
  onReply: (parentId: number, alias: string) => void;
  onDelete: (commentId: number, count: number) => Promise<unknown>;
};

type Props = Shared & { comment: Comment; loadingReplies: boolean; onMoreReplies: () => void };

export function CommentRow({ comment, loadingReplies, onMoreReplies, ...shared }: Props) {
  const styles = useStyles();
  const left = comment.replyCount - comment.replies.length;
  return (
    <View>
      <Entry item={comment} parentId={comment.commentId} {...shared} />
      {comment.replies.map((reply) => (
        <View key={reply.commentId} style={styles.reply}>
          <Entry item={reply} parentId={comment.commentId} {...shared} />
        </View>
      ))}
      {comment.repliesCursor && (
        <Pressable accessibilityRole="button" disabled={loadingReplies} onPress={onMoreReplies} style={styles.moreReplies}>
          <Text style={styles.actionText}>
            {loadingReplies ? 'Loading…' : left === 1 ? '1 more reply' : `${left} more replies`}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

function Entry({ item, parentId, post, now, onLike, onReply, onDelete }: Shared & { item: Reply | Comment; parentId: number }) {
  const styles = useStyles();
  const { commentId, author, body, likeCount, likedByMe, mine } = item;
  const byAuthor = mine ? post.mine : author.studentId === post.author.studentId;
  return (
    <View style={styles.entry}>
      {mine ? (
        <MyAvatar alias={author.alias} size={30} photo={author.photo} />
      ) : (
        <Avatar alias={author.alias} size={30} studentId={author.studentId} photo={author.photo} />
      )}
      <View style={styles.words}>
        <Text style={styles.when}>
          <Text style={styles.alias}>{author.alias}</Text>
          {byAuthor && ' · author'} · {agoText(item.postedAt, now)}
        </Text>
        <Text style={styles.body}>{body}</Text>
        {item.hidden && <Text style={styles.hidden}>Reported by students · Hidden</Text>}
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Like, ${likeCount}`}
            accessibilityState={{ selected: likedByMe }}
            onPress={() => onLike(commentId, !likedByMe)}
            style={styles.action}>
            <Icon name="like" size={17} color="heading" filled={likedByMe} />
            <Text style={styles.actionText}>{likeCount}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reply to ${author.alias}`}
            onPress={() => onReply(parentId, author.alias)}
            style={styles.action}>
            <Text style={styles.actionText}>Reply</Text>
          </Pressable>
          <MoreButton
            kind="comment"
            id={commentId}
            author={author}
            onDelete={mine ? () => onDelete(commentId, 'replyCount' in item ? 1 + item.replyCount : 1) : undefined}
          />
        </View>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  entry: { paddingTop: 12, flexDirection: 'row', gap: 10 },
  reply: { marginLeft: 15, paddingLeft: 20, borderLeftWidth: 2, borderLeftColor: colors.tint },
  words: { flex: 1 },
  when: { fontSize: 14, color: colors.textSecondary },
  alias: { fontWeight: '600', color: colors.text },
  body: { marginTop: 3, fontSize: 16, lineHeight: 22, color: colors.text },
  hidden: { marginTop: 4, fontSize: 14, fontWeight: '600', color: colors.errorText },
  actions: { marginLeft: -10, flexDirection: 'row', gap: 6 },
  action: { minHeight: 44, minWidth: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionText: { fontSize: 14, fontWeight: '600', color: colors.heading },
  moreReplies: { alignSelf: 'flex-start', minHeight: 44, marginLeft: 15, paddingHorizontal: 20, justifyContent: 'center' },
}));
