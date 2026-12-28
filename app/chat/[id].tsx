import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { MembersOnly } from '@/components/members-only';
import { Message as Notice } from '@/components/message-screen';
import { CommentBox } from '@/components/social/comment-box';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useChat } from '@/hooks/useChat';
import { useMinute } from '@/hooks/useMinute';
import { useHidden } from '@/lib/hidden';
import { isGone, isHidden, messageTime, startsAfterPause } from '@/lib/social';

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
  const { status, other, open, items: all, nextCursor, older, retry, loadOlder, send } = useChat(chatId);
  const hidden = useHidden();
  const items = all.filter(({ messageId }) => !isHidden(hidden, 'message', messageId));
  const gone = other !== null && isGone(hidden, other.studentId);
  // Blocked or reported, once the sheet is closed.
  useFocusEffect(
    useCallback(() => {
      if (gone) router.back();
    }, [gone, router])
  );

  const reportOrBlock = (kind: 'message' | 'profile', id: number) => {
    if (!other) return;
    router.navigate({
      pathname: '/report-or-block',
      params: { kind, id: `${id}`, studentId: `${other.studentId}`, alias: other.alias, from: 'chat' },
    });
  };

  return (
    // Android already shrinks the window for the keyboard. Padding too would squash the page.
    <KeyboardAvoidingView behavior={android ? undefined : 'padding'} style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
        <View style={!android && styles.raised}>
          <RoundButton icon="back" label="Back" plain={android} onPress={() => router.back()} />
        </View>
        {other && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${other.alias}’s profile`}
            onPress={() => router.navigate(`/student/${other.studentId}`)}
            style={styles.other}>
            <Avatar alias={other.alias} size={36} studentId={other.studentId} photo={other.photo} />
            <View style={styles.names}>
              <Text numberOfLines={1} style={styles.alias}>
                {other.alias}
              </Text>
              {open && <Text style={styles.small}>Connected</Text>}
            </View>
          </Pressable>
        )}
        {other && (
          <RoundButton icon="more" label="Report or block" plain onPress={() => reportOrBlock('profile', other.studentId)} />
        )}
      </View>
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
                    onLongPress={() => reportOrBlock('message', item.messageId)}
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
              ) : nextCursor ? undefined : (
                <Text style={styles.privacy}>
                  Only the two of you can open this chat in the app. Share personal details only if you want to.
                </Text>
              )
            }
          />
          {open ? (
            <CommentBox placeholder="Message" most={messageMost} stayOpen onSend={send} />
          ) : (
            <View style={[styles.closed, { marginBottom: Math.max(insets.bottom, 16) }]}>
              <Icon name="social" size={24} color="heading" filled />
              <Text style={styles.closedText}>You’re no longer connected, so you can’t send new messages.</Text>
            </View>
          )}
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  top: {
    paddingHorizontal: android ? 8 : 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  // White on white, so its edge needs a shadow.
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  other: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  names: { flexShrink: 1 },
  alias: { fontSize: 17, fontWeight: '700', color: colors.text },
  small: { fontSize: 13, color: colors.textSecondary },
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
  closedText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
}));
