import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MembersOnly } from '@/components/members-only';
import { Message } from '@/components/message-screen';
import { CommentBox, type ReplyTo } from '@/components/social/comment-box';
import { CommentRow } from '@/components/social/comment-row';
import { MoreButton } from '@/components/social/more-button';
import { PhotoStrip } from '@/components/social/photo-strip';
import { PlaceCard } from '@/components/social/place-card';
import { Byline, LikePill } from '@/components/social/post-parts';
import { Button } from '@/components/ui/button';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { usePost } from '@/hooks/usePost';
import { useAccount } from '@/lib/account';
import { deletePost } from '@/lib/board';
import { paragraphs, type Post } from '@/lib/social';

const android = Platform.OS === 'android';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
      <PostPage key={id} postId={Number(id)} />
    </MembersOnly>
  );
}

function PostPage({ postId }: { postId: number }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const account = useAccount();
  const alias = (account.status === 'in' && account.account.alias) || '';
  const page = usePost(postId, alias);
  const { found, gone, retry, comments, retryComments, moreComments, repliesOf, moreReplies, title } = page;
  const { like, likeOne, removeOne, write } = page;
  const [replyTo, setReplyTo] = useState<ReplyTo | null>(null);

  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/social')), [router]);
  // Once the sheet or the question is closed.
  useFocusEffect(
    useCallback(() => {
      if (gone) leave();
    }, [gone, leave])
  );

  const top = (
    <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
      <View style={!android && styles.raised}>
        <RoundButton
          icon="back"
          label="Back"
          plain={android}
          onPress={leave}
        />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        Post
      </Text>
    </View>
  );

  if (gone) return <View style={styles.screen}>{top}</View>;
  if (found.status !== 'ready') {
    return (
      <View style={styles.screen}>
        {top}
        <View style={styles.message}>
          {found.status === 'loading' && (
            <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />
          )}
          {found.status === 'missing' && <Message emoji="noMatch" heading="That post isn’t available" />}
          {found.status === 'failed' && (
            <Message emoji="friends" heading="The post didn’t load" body="Check your connection.">
              <Button label="Try again" onPress={retry} />
            </Message>
          )}
        </View>
      </View>
    );
  }

  const { post } = found;
  const send = async (text: string) => {
    const failure = await write(text, replyTo?.parentId);
    if (!failure) setReplyTo(null);
    return failure;
  };

  return (
    // Android already shrinks the window for the keyboard. Padding too would squash the page.
    <KeyboardAvoidingView behavior={android ? undefined : 'padding'} style={styles.screen}>
      {top}
      <FlatList
        data={comments.items}
        keyExtractor={({ commentId }) => `${commentId}`}
        renderItem={({ item }) => (
          <View style={styles.comment}>
            <CommentRow
              comment={item}
              post={post}
              now={now}
              loadingReplies={repliesOf === item.commentId}
              onMoreReplies={() => void moreReplies(item)}
              onLike={likeOne}
              onDelete={removeOne}
              onReply={(parentId, name) => setReplyTo({ parentId, alias: name })}
            />
          </View>
        )}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={styles.content}
        onEndReachedThreshold={0.6}
        onEndReached={() => void moreComments()}
        ListHeaderComponent={
          <>
            <Article post={post} now={now} onLike={like} />
            <Text accessibilityRole="header" style={styles.commentsTitle}>
              {title}
            </Text>
          </>
        }
        ListFooterComponent={
          comments.status === 'loading' || comments.more === 'loading' ? (
            <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} style={styles.more} />
          ) : comments.status === 'failed' || comments.more === 'failed' ? (
            <View style={styles.failed}>
              <Text accessibilityRole="alert" style={styles.failedText}>
                Comments didn’t load.
              </Text>
              <Button
                label="Try again"
                kind="secondary"
                onPress={() => (comments.status === 'failed' ? retryComments() : void moreComments(true))}
              />
            </View>
          ) : undefined
        }
      />
      <CommentBox replyTo={replyTo} onCancelReply={() => setReplyTo(null)} onSend={send} />
    </KeyboardAvoidingView>
  );
}

function Article({ post, now, onLike }: { post: Post; now: number; onLike: () => void }) {
  const styles = useStyles();
  const router = useRouter();
  return (
    <View style={styles.article}>
      <Byline
        author={post.author}
        postedAt={post.postedAt}
        now={now}
        mine={post.mine}
        hidden={post.hidden}
        visibleTo={post.visibleTo}
        more={
          <MoreButton
            kind="post"
            id={post.postId}
            author={post.author}
            onDelete={post.mine ? () => deletePost(post.postId) : undefined}
          />
        }
        onPress={post.mine ? undefined : () => router.push(`/student/${post.author.studentId}`)}
      />
      <View style={styles.words}>
        <Text accessibilityRole="header" selectable style={styles.headline}>
          {post.headline}
        </Text>
        {paragraphs(post.body).map((text, index) => (
          <Text key={index} selectable style={styles.paragraph}>
            {text}
          </Text>
        ))}
      </View>
      {post.photos.length > 0 && (
        <View style={styles.photos}>
          <PhotoStrip paths={post.photos.map(({ fullUrl }) => fullUrl)} height={260} />
        </View>
      )}
      {post.buildingName !== null && <PlaceCard name={post.buildingName} />}
      <View style={styles.pills}>
        <LikePill count={post.likeCount} on={post.likedByMe} onPress={onLike} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  top: {
    paddingHorizontal: android ? 8 : 16,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: android ? 6 : 12,
  },
  // White on white, so its edge needs a shadow.
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  title: { fontSize: android ? 22 : 19, fontWeight: android ? '600' : '700', color: colors.text },
  message: { paddingHorizontal: 18 },
  loading: { marginTop: 80 },
  content: { paddingBottom: 20 },
  article: {
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  words: { paddingTop: 6, paddingBottom: 11, gap: 9 },
  headline: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: colors.text },
  paragraph: { fontSize: 17, lineHeight: 25, color: colors.text },
  photos: { marginHorizontal: -16, marginBottom: 12 },
  pills: { flexDirection: 'row' },
  commentsTitle: { paddingTop: 14, paddingHorizontal: 16, fontSize: 17, fontWeight: '700', color: colors.text },
  comment: { paddingHorizontal: 16 },
  more: { marginVertical: 24 },
  failed: { paddingVertical: 20, paddingHorizontal: 16, gap: 12 },
  failedText: { fontSize: 15, textAlign: 'center', color: colors.textSecondary },
}));
