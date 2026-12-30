import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { MembersOnly } from '@/components/members-only';
import { Message } from '@/components/message-screen';
import { ShowMore } from '@/components/social/list-state';
import { MoreButton } from '@/components/social/more-button';
import { PostRow } from '@/components/social/post-row';
import { Button } from '@/components/ui/button';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { usePages } from '@/hooks/usePages';
import { useSubmit } from '@/hooks/useSubmit';
import { ApiError } from '@/lib/api';
import { socialFailure } from '@/lib/board';
import { acceptRequest, connect, getStudent, openChat, postsOf, removeConnection } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { CONNECTION_TEXT, isGone, isHidden, liked, type FeedItem, type Student } from '@/lib/social';

const android = Platform.OS === 'android';

export default function StudentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
      <Profile key={id} studentId={Number(id)} />
    </MembersOnly>
  );
}

type Found = { status: 'loading' | 'missing' | 'failed' } | { status: 'ready'; student: Student };

function Profile({ studentId }: { studentId: number }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const [found, setFound] = useState<Found>({ status: 'loading' });
  const student = found.status === 'ready' ? found.student : null;
  const posts = usePages<FeedItem>(student ? postsOf(studentId) : null);

  const hidden = useHidden();
  const gone = isGone(hidden, studentId);
  const shown = posts.items.filter(({ postId }) => !isHidden(hidden, 'post', postId));
  // Blocked or reported, once the sheet is closed.
  useFocusEffect(
    useCallback(() => {
      if (gone) router.back();
    }, [gone, router])
  );

  const load = useCallback(
    () =>
      getStudent(studentId).then(
        (answer) => setFound({ status: 'ready', student: answer }),
        (error: unknown) => {
          const missing = error instanceof ApiError && error.code === 'student_not_found';
          setFound((before) =>
            before.status === 'ready' && !missing ? before : { status: missing ? 'missing' : 'failed' }
          );
        }
      ),
    [studentId]
  );
  useFocusEffect(useCallback(() => void load(), [load]));

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 4 }]}>
      <View style={styles.top}>
        <View style={!android && styles.raised}>
          <RoundButton icon="back" label="Back" plain={android} onPress={() => router.back()} />
        </View>
        {student && student.connection !== 'self' && (
          <MoreButton kind="profile" id={studentId} author={student} />
        )}
      </View>
      {gone ? null : !student ? (
        <View style={styles.message}>
          {found.status === 'loading' && (
            <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />
          )}
          {found.status === 'missing' && <Message emoji="noMatch" heading="That student isn’t available" />}
          {found.status === 'failed' && (
            <Message emoji="friends" heading="The profile didn’t load" body="Check your connection.">
              <Button
                label="Try again"
                onPress={() => {
                  setFound({ status: 'loading' });
                  void load();
                }}
              />
            </Message>
          )}
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={({ postId }) => `${postId}`}
          renderItem={({ item }) => (
            <PostRow
              item={item}
              now={now}
              onLiked={(on) =>
                posts.change((items) => items.map((post) => (post.postId === item.postId ? liked(post, on) : post)))
              }
            />
          )}
          initialNumToRender={4}
          windowSize={3}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          ListHeaderComponent={
            <>
              <View style={styles.about}>
                <Avatar alias={student.alias} size={92} studentId={studentId} photo={student.photo} />
                <Text accessibilityRole="header" style={styles.alias}>
                  {student.alias}
                </Text>
                {CONNECTION_TEXT[student.connection] && (
                  <Text style={styles.status}>{CONNECTION_TEXT[student.connection]}</Text>
                )}
                {student.about && <Text style={styles.words}>{student.about}</Text>}
              </View>
              <Actions student={student} onChanged={load} />
              {shown.length > 0 && (
                <Text accessibilityRole="header" style={styles.posts}>
                  Posts
                </Text>
              )}
            </>
          }
          ListEmptyComponent={
            posts.status === 'loading' ? (
              <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} style={styles.more} />
            ) : posts.status === 'failed' ? (
              <View style={styles.more}>
                <Text accessibilityRole="alert" style={styles.status}>
                  Posts didn’t load.
                </Text>
                <Button label="Try again" kind="secondary" onPress={posts.retry} />
              </View>
            ) : undefined
          }
          ListFooterComponent={
            posts.next ? (
              <View style={styles.more}>
                <ShowMore more={posts.more} onPress={() => void posts.loadMore()} />
              </View>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

function Actions({ student, onChanged }: { student: Student; onChanged: () => Promise<void> }) {
  const styles = useStyles();
  const router = useRouter();
  const { busy, error, submit } = useSubmit(socialFailure);
  const { studentId, alias, connection, chat } = student;

  /** Whatever the answer, the profile then says how things stand: they may have asked at the same moment. */
  const change = async (work: () => Promise<unknown>) => {
    await submit(work);
    await onChanged();
  };
  const askToEnd = () =>
    Alert.alert(`End your connection with ${alias}?`, 'You won’t be able to send each other messages.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'End connection', style: 'destructive', onPress: () => void change(() => removeConnection(studentId)) },
    ]);

  /** Before they're connected: a first message, or the chat it opened. Connecting is another way in. */
  const toChat = () => {
    if (chat?.chatId) router.navigate(`/chat/${chat.chatId}`);
  };
  // Their request to connect waits for an answer, so that stands out.
  const kind = connection === 'received' ? 'secondary' : 'primary';
  const message =
    connection === 'connected' || !chat ? null : chat.state === 'none' ? (
      <Button
        label="Message"
        icon="chat"
        kind={kind}
        disabled={busy}
        onPress={() => router.navigate(`/message/${studentId}`)}
      />
    ) : chat.state === 'sent' ? (
      <Button label="Request sent" icon="time" kind="secondary" disabled={busy} onPress={toChat} />
    ) : chat.state === 'received' ? (
      <Button label="Open request" icon="chat" kind={kind} disabled={busy} onPress={toChat} />
    ) : chat.state === 'open' ? (
      <Button label="Chat" icon="chat" kind={kind} disabled={busy} onPress={toChat} />
    ) : null;

  if (connection === 'self') return null;
  return (
    <View style={styles.actions}>
      <View style={styles.buttons}>
        {connection !== 'received' && message && <View style={styles.half}>{message}</View>}
        {connection === 'none' && (
          <View style={styles.half}>
            <Button
              label="Connect"
              // Only one of the two stands out.
              kind={message ? 'secondary' : 'primary'}
              icon={message ? undefined : 'connect'}
              disabled={busy}
              onPress={() => void change(() => connect(studentId))}
            />
          </View>
        )}
        {connection === 'sent' && (
          <View style={styles.half}>
            <Button
              label="Cancel request"
              kind="secondary"
              disabled={busy}
              onPress={() => void change(() => removeConnection(studentId))}
            />
          </View>
        )}
        {connection === 'received' && (
          <>
            <View style={styles.half}>
              <Button label="Accept" disabled={busy} onPress={() => void change(() => acceptRequest(studentId))} />
            </View>
            <View style={styles.half}>
              <Button
                label="Decline"
                kind="secondary"
                disabled={busy}
                onPress={() => void change(() => removeConnection(studentId))}
              />
            </View>
          </>
        )}
        {connection === 'connected' && (
          <>
            <View style={styles.half}>
              <Button
                label="Chat"
                icon="chat"
                disabled={busy}
                onPress={() =>
                  void submit(async () => {
                    const chatId = await openChat(studentId);
                    router.navigate(`/chat/${chatId}`);
                  })
                }
              />
            </View>
            <View style={styles.half}>
              <Button label="Connected" icon="clear" kind="secondary" disabled={busy} onPress={askToEnd} />
            </View>
          </>
        )}
      </View>
      {/* Beside Accept and Decline there's no room. */}
      {connection === 'received' && message}
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  top: { paddingHorizontal: android ? 8 : 16, paddingBottom: 6, flexDirection: 'row', justifyContent: 'space-between' },
  // White on white, so its edge needs a shadow.
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  message: { paddingHorizontal: 18 },
  loading: { marginTop: 80 },
  about: { paddingHorizontal: 32, alignItems: 'center', gap: 6 },
  alias: { marginTop: 8, fontSize: 25, fontWeight: '700', color: colors.text },
  status: { fontSize: 15, textAlign: 'center', color: colors.textSecondary },
  words: { fontSize: 17, lineHeight: 24, textAlign: 'center', color: colors.text },
  actions: { paddingTop: 18, paddingBottom: 10, paddingHorizontal: 16, gap: 10 },
  buttons: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  error: { fontSize: 15, lineHeight: 21, textAlign: 'center', color: colors.errorText },
  posts: { paddingTop: 12, paddingHorizontal: 20, fontSize: 17, fontWeight: '700', color: colors.text },
  more: { paddingVertical: 20, paddingHorizontal: 16, gap: 12 },
}));
