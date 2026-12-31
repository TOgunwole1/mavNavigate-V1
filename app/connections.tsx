import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { MembersOnly } from '@/components/members-only';
import { Message } from '@/components/message-screen';
import { Row, Rows } from '@/components/pulse/sheet';
import { ListState, ShowMore } from '@/components/social/list-state';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/hooks/useColors';
import { usePages } from '@/hooks/usePages';
import { useSubmit } from '@/hooks/useSubmit';
import { socialFailure } from '@/lib/board';
import { acceptRequest, CONNECTIONS, openChat, removeConnection, REQUESTS } from '@/lib/chats';
import { useHidden } from '@/lib/hidden';
import { isGone, studentCount, type Connected } from '@/lib/social';

export default function ConnectionsScreen() {
  const { chat } = useLocalSearchParams<{ chat?: string }>();
  return (
    <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
      <Connections forChat={chat === '1'} />
    </MembersOnly>
  );
}

/** Requests waiting for an answer, then everyone connected. For a new chat, tapping someone opens it. */
function Connections({ forChat }: { forChat: boolean }) {
  const styles = useStyles();
  const router = useRouter();
  const hidden = useHidden();
  const shown = (items: Connected[]) => items.filter(({ student }) => !isGone(hidden, student.studentId));
  const allRequests = usePages<Connected>(REQUESTS);
  const allConnected = usePages<Connected>(CONNECTIONS);
  const requests = { ...allRequests, items: shown(allRequests.items) };
  const connected = { ...allConnected, items: shown(allConnected.items) };
  const { busy, error, submit } = useSubmit(socialFailure);

  const answer = async (studentId: number, work: () => Promise<unknown>) => {
    if (!(await submit(work))) return;
    requests.change((items) => items.filter(({ student }) => student.studentId !== studentId));
    void connected.reload();
  };
  const chatWith = (studentId: number) =>
    submit(async () => {
      const chatId = await openChat(studentId);
      router.replace(`/chat/${chatId}`);
    });

  const nobody = connected.items.length === 0 && requests.items.length === 0;
  return (
    <FormPage title={forChat ? 'New chat' : 'Connections'} leave="back" onLeave={() => router.back()} error={error}>
      {connected.status !== 'ready' ? (
        <ListState
          status={connected.status}
          onRetry={() => {
            connected.retry();
            requests.retry();
          }}
        />
      ) : nobody && requests.status === 'ready' ? (
        <Message
          emoji="friends"
          heading="No connections yet"
          body="Find a student, then tap Connect. You can chat once they accept.">
          <Button label="Find students" onPress={() => router.navigate('/find')} />
        </Message>
      ) : (
        <>
          {/* Never "no requests" when they couldn't be read. */}
          {requests.status === 'failed' && (
            <View style={styles.failed}>
              <Text accessibilityRole="alert" style={styles.note}>
                Requests didn’t load.
              </Text>
              <Button label="Try again" kind="secondary" onPress={requests.retry} />
            </View>
          )}
          {requests.items.length > 0 && (
            <View>
              <Text accessibilityRole="header" style={styles.title}>
                Requests
              </Text>
              <Rows>
                {requests.items.map(({ student }, index) => (
                  <View key={student.studentId} style={index > 0 && styles.divided}>
                    <Row
                      first
                      start={<Avatar alias={student.alias} size={44} studentId={student.studentId} photo={student.photo} />}
                      title={student.alias}
                      lines={['Wants to connect']}
                      onPress={() => router.navigate(`/student/${student.studentId}`)}
                    />
                    <View style={styles.answers}>
                      <View style={styles.half}>
                        <Button
                          small
                          label="Accept"
                          spoken={`Accept ${student.alias}`}
                          disabled={busy}
                          onPress={() => void answer(student.studentId, () => acceptRequest(student.studentId))}
                        />
                      </View>
                      <View style={styles.half}>
                        <Button
                          small
                          label="Decline"
                          spoken={`Decline ${student.alias}`}
                          kind="secondary"
                          disabled={busy}
                          onPress={() => void answer(student.studentId, () => removeConnection(student.studentId))}
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </Rows>
              <Text style={[styles.note, styles.under]}>If you decline, they aren’t told.</Text>
              {requests.next && <ShowMore more={requests.more} onPress={() => void requests.loadMore()} />}
            </View>
          )}
          {connected.items.length > 0 && (
            <View>
              <Text accessibilityRole="header" style={styles.title}>
                Connected <Text style={styles.count}>{studentCount(connected.items.length, connected.next !== null)}</Text>
              </Text>
              <Rows>
                {connected.items.map(({ student }, index) => (
                  <Row
                    key={student.studentId}
                    first={index === 0}
                    arrow
                    start={<Avatar alias={student.alias} size={44} studentId={student.studentId} photo={student.photo} />}
                    title={student.alias}
                    onPress={() => {
                      if (!forChat) router.navigate(`/student/${student.studentId}`);
                      else if (!busy) void chatWith(student.studentId);
                    }}
                  />
                ))}
              </Rows>
            </View>
          )}
          {connected.next && <ShowMore more={connected.more} onPress={() => void connected.loadMore()} />}
        </>
      )}
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  title: { marginHorizontal: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  count: { fontSize: 14, fontWeight: '400', color: colors.textSecondary },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  answers: { paddingHorizontal: 14, paddingBottom: 14, flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  failed: { gap: 10 },
  note: { marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  under: { marginTop: 10 },
}));
