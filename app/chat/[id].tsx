import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MembersOnly } from '@/components/members-only';
import { Message as Notice } from '@/components/message-screen';
import { ChatMenu } from '@/components/social/chat-menu';
import { ChatTop } from '@/components/social/chat-top';
import { CommentBox } from '@/components/social/comment-box';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useChat } from '@/hooks/useChat';
import { useMinute } from '@/hooks/useMinute';
import { useSubmit } from '@/hooks/useSubmit';
import { socialFailure } from '@/lib/board';
import { block } from '@/lib/blocks';
import { declineChat, deleteChat } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { isGone, isHidden, messageTime, startsAfterPause } from '@/lib/social';
import { chatRemoved } from '@/lib/unread';

const android = Platform.OS === 'android';
const { chatPauseMs, messageMost } = Settings.social;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MembersOnly title="Social" icon="social" heading="Meet other UTA students">
      <ChatPage key={id} chatId={Number(id)} />
    </MembersOnly>
  );
}

function ChatPage({ chatId }: { chatId: number }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const bottom = Math.max(insets.bottom, 16);
  const { status, other, open, request, items: all, nextCursor, older, retry, loadOlder, send, accept } = useChat(chatId);
  const hidden = useHidden();
  const items = all.filter(({ messageId }) => !isHidden(hidden, 'message', messageId));
  // Deleted or reported while this is open. One removed earlier can be opened again from a profile.
  const removal = hidden.chats.get(chatId);
  const [earlier] = useState(removal);
  const gone = removal !== earlier || (other !== null && isGone(hidden, other.studentId));
  // Blocked or reported, once the sheet is closed.
  useFocusEffect(
    useCallback(() => {
      if (gone) router.back();
    }, [gone, router])
  );

  const { busy, error, submit } = useSubmit(socialFailure);
  const decline = async () => {
    if (await submit(() => declineChat(chatId))) router.back();
  };

  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  /** The page closes by itself once it worked. */
  const confirm = (title: string, body: string, action: string, failed: string, work: () => Promise<unknown>) =>
    Alert.alert(title, body, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action,
        style: 'destructive',
        onPress: () => void work().catch((failure) => Alert.alert(failed, socialFailure(failure))),
      },
    ]);
  const name = other?.alias ?? 'The other student';
  const askDelete = () =>
    confirm(
      'Delete this chat?',
      `It goes from your chats, and you can’t get it back. ${name} keeps their copy.`,
      'Delete',
      'It wasn’t deleted',
      () => deleteChat(chatId).then(() => chatRemoved(chatId))
    );
  const askBlock = () => {
    if (!other) return;
    confirm(
      `Block ${other.alias}?`,
      'You won’t see each other’s posts, profiles or messages. They aren’t told. You can unblock them in Account.',
      'Block',
      'They weren’t blocked',
      () => block(other.studentId)
    );
  };

  const report = (kind: 'message' | 'chat', id: number) => {
    if (!other) return;
    router.navigate({
      pathname: '/report-or-block',
      params: { kind, id: `${id}`, studentId: `${other.studentId}`, alias: other.alias },
    });
  };

  return (
    // Android already shrinks the window for the keyboard. Padding too would squash the page.
    <KeyboardAvoidingView behavior={android ? undefined : 'padding'} style={styles.screen}>
      <ChatTop
        other={other}
        small={request === 'sent' ? 'Request sent' : request === 'received' ? 'Wants to message you' : undefined}>
        {other && (
          <RoundButton icon="more" label="More" plain onPress={() => setMenu(true)} />
        )}
      </ChatTop>
      {gone ? null : status !== 'ready' ? (
        <View style={styles.message}>
          {status === 'loading' && (
            <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />
          )}
          {status === 'missing' && <Notice icon="chat" heading="That chat isn’t available" />}
          {status === 'failed' && (
            <Notice icon="chat" heading="The chat didn’t load" body="Check your connection.">
              <Button label="Try again" onPress={retry} />
            </Notice>
          )}
        </View>
      ) : (
        <>
          <FlatList
            inverted
            data={items}
            keyExtractor={({ messageId }) => `${messageId}`}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.thread}
            onEndReachedThreshold={0.4}
            onEndReached={() => void loadOlder()}
            renderItem={({ item, index }) => {
              const before = items[index + 1];
              // The oldest one here isn't the first of the chat while there are more to load.
              const timed = (before || !nextCursor) && startsAfterPause(item, before, chatPauseMs);
              return (
                <View>
                  {timed && <Text style={styles.time}>{messageTime(item.sentAt, now)}</Text>}
                  <Pressable
                    accessible
                    // Their words can be reported, and mine can be selected to copy.
                    disabled={item.mine}
                    accessibilityHint={item.mine ? undefined : 'Touch and hold to report it'}
                    onLongPress={() => report('message', item.messageId)}
                    accessibilityLabel={`${item.mine ? 'You' : (other?.alias ?? '')}: ${item.body}`}
                    style={[styles.bubble, item.mine ? styles.mine : styles.theirs]}>
                    <Text selectable={item.mine} style={[styles.words, item.mine && styles.myWords]}>
                      {item.body}
                    </Text>
                  </Pressable>
                </View>
              );
            }}
            // Upside down like the list, so this is at the top.
            ListFooterComponent={
              older === 'loading' ? (
                <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} style={styles.older} />
              ) : older === 'failed' ? (
                <View style={styles.older}>
                  <Button label="Load older messages" kind="secondary" onPress={() => void loadOlder(true)} />
                </View>
              ) : nextCursor || request ? undefined : (
                <Text style={styles.privacy}>
                  Only the two of you can open this chat in the app. Share personal details only if you want to.
                </Text>
              )
            }
          />
          {open ? (
            <CommentBox placeholder="Message" most={messageMost} stayOpen onSend={send} />
          ) : request === 'received' ? (
            <View style={[styles.answer, { marginBottom: bottom }]}>
              <Text style={styles.closedText}>
                If you accept, you can message each other. If you decline, they aren’t told.
              </Text>
              {error && (
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
              )}
              <View style={styles.buttons}>
                <View style={styles.half}>
                  <Button label="Decline" kind="secondary" disabled={busy} onPress={() => void decline()} />
                </View>
                <View style={styles.half}>
                  <Button label="Accept" disabled={busy} onPress={() => void submit(accept)} />
                </View>
              </View>
            </View>
          ) : (
            <View style={[styles.closed, { marginBottom: bottom }]}>
              <Icon name={request ? 'time' : 'chat'} size={24} color="heading" />
              <Text style={styles.closedText}>
                {request ? (
                  <>
                    <Text style={styles.strong}>Request sent.</Text>
                    {` You can send more once ${other?.alias ?? 'they'} accept${other ? 's' : ''}.`}
                  </>
                ) : (
                  'This chat has ended, so you can’t send new messages.'
                )}
              </Text>
            </View>
          )}
        </>
      )}
      {menu && !gone && (
        <ChatMenu onDelete={askDelete} onBlock={askBlock} onReport={() => report('chat', chatId)} onClose={closeMenu} />
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  message: { flex: 1, paddingHorizontal: 18 },
  loading: { marginTop: 80 },
  thread: { paddingVertical: 10, paddingHorizontal: 14 },
  time: { marginTop: 18, marginBottom: 8, fontSize: 13, fontWeight: '600', textAlign: 'center', color: colors.textSecondary },
  bubble: { maxWidth: '80%', marginTop: 6, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 22 },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: 6, backgroundColor: colors.blue },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: 6, backgroundColor: colors.fill },
  words: { fontSize: 17, lineHeight: 23, color: colors.text },
  myWords: { color: colors.white },
  older: { paddingVertical: 16 },
  privacy: { paddingVertical: 16, paddingHorizontal: 30, fontSize: 14, lineHeight: 20, textAlign: 'center', color: colors.textSecondary },
  closed: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.tint,
  },
  answer: { marginHorizontal: 16, marginTop: 8, padding: 16, gap: 14, borderRadius: 22, backgroundColor: colors.fill },
  buttons: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  error: { fontSize: 15, lineHeight: 21, color: colors.errorText },
  strong: { fontWeight: '700' },
  closedText: { flexShrink: 1, fontSize: 15, lineHeight: 21, color: colors.text },
}));
