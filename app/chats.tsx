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
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { usePages } from '@/hooks/usePages';
import { useRegularly } from '@/hooks/useRegularly';
import { CHATS } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { chatTime, isGone, previewText, type Chat } from '@/lib/social';
import { lookAt, useLatest } from '@/lib/unread';

export default function ChatsScreen() {
  return (
    <MembersOnly title="Social" icon="social" heading="Meet other UTA students">
      <Chats />
    </MembersOnly>
  );
}

function Chats() {
  const styles = useStyles();
  const router = useRouter();
  const now = useMinute();
  const { status, items: all, next, more, reload, retry, loadMore } = usePages<Chat>(CHATS);
  const latestOf = useLatest();
  useEffect(() => {
    if (status === 'ready') void lookAt(all);
  }, [all, status]);
  useRegularly(() => {
    // Reloading goes back to the first page, so not once the student has asked for more.
    if (all.length <= Settings.social.pageSize) void reload();
  }, Settings.social.chatsEveryMs);
  const hidden = useHidden();
  const items = all.filter(({ other }) => !isGone(hidden, other.studentId));
  const newChat = () => router.navigate({ pathname: '/connections', params: { chat: '1' } });

  return (
    <FormPage
      title="Chats"
      leave="back"
      onLeave={() => router.back()}
      end={<RoundButton icon="add" label="New chat" plain={Platform.OS === 'android'} onPress={newChat} />}>
      {status !== 'ready' ? (
        <ListState status={status} onRetry={retry} />
      ) : items.length === 0 ? (
        <Message icon="chat" heading="Nothing here yet" body="You can chat with students you’re connected to.">
          <Button label="New chat" icon="add" onPress={newChat} />
          <Button label="Connections" kind="secondary" onPress={() => router.navigate('/connections')} />
        </Message>
      ) : (
        <>
          <Rows>
            {items.map(({ chatId, other, lastMessageAt, open }, index) => {
              const { message, unread } = latestOf(chatId);
              return (
                <Row
                  key={chatId}
                  first={index === 0}
                  start={<Avatar alias={other.alias} size={44} studentId={other.studentId} photo={other.photo} />}
                  title={other.alias}
                  end={
                    <View style={styles.end}>
                      <Text style={[styles.time, unread && styles.newTime]}>{chatTime(lastMessageAt, now)}</Text>
                      {unread && <View accessible accessibilityLabel="New message" style={styles.dot} />}
                    </View>
                  }
                  onPress={() => router.navigate(`/chat/${chatId}`)}>
                  {message && (
                    <Text numberOfLines={1} style={styles.preview}>
                      {previewText(message)}
                    </Text>
                  )}
                  {!open && <Text style={styles.preview}>No longer connected</Text>}
                </Row>
              );
            })}
          </Rows>
          {next && <ShowMore more={more} onPress={() => void loadMore()} />}
          <Text style={styles.note}>
            You can chat with students you’re connected to. Marketplace messages are in the Market tab.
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
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent },
  preview: { fontSize: 14, lineHeight: 19, color: colors.textSecondary },
  note: { marginTop: -8, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
}));
