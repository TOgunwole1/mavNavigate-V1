import { useRouter } from 'expo-router';
import { Text } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { MembersOnly } from '@/components/members-only';
import { Message } from '@/components/message-screen';
import { Row, Rows } from '@/components/pulse/sheet';
import { ListState, ShowMore } from '@/components/social/list-state';
import { makeStyles } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { usePages } from '@/hooks/usePages';
import { CHAT_REQUESTS } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { chatTime, isChatRemoved, isGone, oneLine, type ChatRequest } from '@/lib/social';

export default function ChatRequestsScreen() {
  return (
    <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
      <ChatRequests />
    </MembersOnly>
  );
}

function ChatRequests() {
  const styles = useStyles();
  const router = useRouter();
  const now = useMinute();
  const { status, items: all, next, more, retry, loadMore } = usePages<ChatRequest>(CHAT_REQUESTS);
  const hidden = useHidden();
  const items = all.filter(
    ({ chatId, other, sentAt }) => !isGone(hidden, other.studentId) && !isChatRemoved(hidden, chatId, sentAt)
  );

  return (
    <FormPage title="Message requests" leave="back" onLeave={() => router.back()}>
      {status !== 'ready' ? (
        <ListState status={status} onRetry={retry} />
      ) : items.length === 0 && !next ? (
        <Message emoji="message" heading="Nothing here yet" body="Messages from new students wait here until you accept them." />
      ) : (
        <>
          <Rows>
            {items.map(({ chatId, other, body, sentAt }, index) => (
              <Row
                key={chatId}
                first={index === 0}
                start={<Avatar alias={other.alias} size={44} studentId={other.studentId} photo={other.photo} />}
                title={other.alias}
                end={<Text style={styles.time}>{chatTime(sentAt, now)}</Text>}
                onPress={() => router.navigate(`/chat/${chatId}`)}>
                <Text numberOfLines={1} style={styles.preview}>
                  {oneLine(body)}
                </Text>
              </Row>
            ))}
          </Rows>
          {next && <ShowMore more={more} onPress={() => void loadMore()} />}
          <Text style={styles.note}>Open a request to accept or decline it. They aren’t told if you decline.</Text>
        </>
      )}
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  time: { fontSize: 14, color: colors.textSecondary },
  preview: { fontSize: 14, lineHeight: 19, color: colors.textSecondary },
  note: { marginTop: -8, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
}));
