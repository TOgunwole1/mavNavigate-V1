import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { MembersOnly } from '@/components/members-only';
import { Message } from '@/components/message-screen';
import { Row, Rows } from '@/components/pulse/sheet';
import { ListState, ShowMore } from '@/components/social/list-state';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { usePages } from '@/hooks/usePages';
import { useRegularly } from '@/hooks/useRegularly';
import { CHAT_REQUESTS, CHATS } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { chatTime, isChatRemoved, isGone, previewText, type Chat, type ChatRequest } from '@/lib/social';
import { lookAt, seeRequests, useLatest } from '@/lib/unread';

export default function ChatsScreen() {
  return (
    <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
      <Chats />
    </MembersOnly>
  );
}

function Chats() {
  const styles = useStyles();
  const router = useRouter();
  const now = useMinute();
  const { status, items: all, next, more, reload, retry, loadMore } = usePages<Chat>(CHATS);
  const requests = usePages<ChatRequest>(CHAT_REQUESTS);
  const latestOf = useLatest();
  useEffect(() => {
    if (status === 'ready') void lookAt(all);
  }, [all, status]);
  useEffect(() => {
    if (requests.status === 'ready') void seeRequests(requests.items);
  }, [requests.items, requests.status]);
  useRegularly(() => {
    // Reloading goes back to the first page, so not once the student has asked for more.
    if (all.length <= Settings.social.pageSize) void reload();
    void requests.reload();
  }, Settings.social.chatsEveryMs);
  const hidden = useHidden();
  const shows = (chatId: number, studentId: number, lastAt: string) =>
    !isGone(hidden, studentId) && !isChatRemoved(hidden, chatId, lastAt);
  const items = all.filter(({ chatId, other, lastMessageAt }) => shows(chatId, other.studentId, lastMessageAt));
  const waiting = requests.items.filter(({ chatId, other, sentAt }) => shows(chatId, other.studentId, sentAt)).length;
  const newChat = () => router.navigate({ pathname: '/connections', params: { chat: '1' } });

  return (
    <FormPage
      title="Chats"
      leave="back"
      onLeave={() => router.back()}
      end={<RoundButton icon="add" label="New chat" plain={Platform.OS === 'android'} onPress={newChat} />}>
      {/* Never "none" when they couldn't be read. */}
      {(waiting > 0 || requests.status === 'failed') && (
        <Rows>
          <Row
            first
            arrow
            start={
              <View style={styles.icon}>
                <Icon name="requests" size={27} color="heading" />
              </View>
            }
            title="Message requests"
            lines={[waiting > 0 ? 'From new students' : 'Couldn’t load']}
            end={
              waiting > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.count}>{`${waiting}${requests.next ? '+' : ''}`}</Text>
                </View>
              )
            }
            onPress={() => router.navigate('/chat-requests')}
          />
        </Rows>
      )}
      {status !== 'ready' ? (
        <ListState status={status} onRetry={retry} />
      ) : items.length === 0 ? (
        <Message emoji="message" heading="Nothing here yet" body="Open a student’s profile, then tap Message.">
          <Button label="New chat" icon="add" onPress={newChat} />
          <Button label="Connections" kind="secondary" onPress={() => router.navigate('/connections')} />
        </Message>
      ) : (
        <>
          <Rows>
            {items.map(({ chatId, other, lastMessageAt, open, request }, index) => {
              const { message, unread } = latestOf(chatId);
              return (
                <Row
                  key={chatId}
                  first={index === 0}
                  start={<Avatar alias={other.alias} size={44} studentId={other.studentId} photo={other.photo} />}
                  title={other.alias}
                  end={
                    <View style={styles.end}>
                      <Text style={[styles.time, unread && styles.newTime]}>
                        {request ? 'Request sent' : chatTime(lastMessageAt, now)}
                      </Text>
                      {unread && <View accessible accessibilityLabel="New message" style={styles.dot} />}
                    </View>
                  }
                  onPress={() => router.navigate(`/chat/${chatId}`)}>
                  {message && (
                    <Text numberOfLines={1} style={styles.preview}>
                      {previewText(message)}
                    </Text>
                  )}
                  {!open && !request && <Text style={styles.preview}>Chat ended</Text>}
                </Row>
              );
            })}
          </Rows>
          {next && <ShowMore more={more} onPress={() => void loadMore()} />}
          <Text style={styles.note}>
            Marketplace messages are in the Market tab.
          </Text>
          <Button label="Connections" kind="secondary" onPress={() => router.navigate('/connections')} />
        </>
      )}
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  end: { alignSelf: 'stretch', paddingTop: 4, alignItems: 'flex-end', gap: 6 },
  time: { fontSize: 14, color: colors.textSecondary },
  newTime: { fontWeight: '600', color: colors.accent },
  icon: { width: 44, alignItems: 'center' },
  badge: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 8,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blue,
  },
  count: { fontSize: 14, fontWeight: '700', color: colors.white },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent },
  preview: { fontSize: 14, lineHeight: 19, color: colors.textSecondary },
  note: { marginTop: -8, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
}));
