import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MembersOnly } from '@/components/members-only';
import { Message as Notice } from '@/components/message-screen';
import { ChatMenu } from '@/components/social/chat-menu';
import { ChatTop } from '@/components/social/chat-top';
import { CommentBox } from '@/components/social/comment-box';
import { Thread } from '@/components/social/thread';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useChat } from '@/hooks/useChat';
import { useSubmit } from '@/hooks/useSubmit';
import { socialFailure } from '@/lib/board';
import { block } from '@/lib/blocks';
import { declineChat, deleteChat } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { isGone, isHidden } from '@/lib/social';
import { chatRemoved } from '@/lib/unread';

const android = Platform.OS === 'android';
const { messageMost } = Settings.social;

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
      <ChatPage key={id} chatId={Number(id)} />
    </MembersOnly>
  );
}

function ChatPage({ chatId }: { chatId: number }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
          {status === 'missing' && <Notice emoji="noMatch" heading="That chat isn’t available" />}
          {status === 'failed' && (
            <Notice emoji="message" heading="The chat didn’t load" body="Check your connection.">
              <Button label="Try again" onPress={retry} />
            </Notice>
          )}
        </View>
      ) : (
        <>
          <Thread
            items={items}
            alias={other?.alias ?? ''}
            nextCursor={nextCursor}
            older={older}
            onOlder={(again) => void loadOlder(again)}
            onReport={(messageId) => report('message', messageId)}
            note={
              request
                ? undefined
                : 'Only the two of you can open this chat in the app. Share personal details only if you want to.'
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
