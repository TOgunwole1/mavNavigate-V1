import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { MembersOnly } from '@/components/members-only';
import { Message as Notice } from '@/components/message-screen';
import { ChatTop } from '@/components/social/chat-top';
import { CommentBox } from '@/components/social/comment-box';
import { Button } from '@/components/ui/button';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { ApiError } from '@/lib/api';
import { socialFailure } from '@/lib/board';
import { getStudent, sendRequest } from '@/lib/chats';
import type { Student } from '@/lib/social';

/** The first message to a student who isn't a connection. `id` is the student's. */
export default function FirstMessageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MembersOnly title="Social" emoji="friends" heading="Meet other UTA students">
      <FirstMessage key={id} studentId={Number(id)} />
    </MembersOnly>
  );
}

function FirstMessage({ studentId }: { studentId: number }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading');

  const load = useCallback(
    () =>
      getStudent(studentId).then(
        (answer) => {
          setStudent(answer);
          setStatus('ready');
        },
        (error: unknown) =>
          setStatus(error instanceof ApiError && error.code === 'student_not_found' ? 'missing' : 'failed')
      ),
    [studentId]
  );
  useEffect(() => void load(), [load]);

  const send = async (text: string) => {
    try {
      const chatId = await sendRequest(studentId, text.trim());
      router.replace(`/chat/${chatId}`);
      return null;
    } catch (error) {
      return socialFailure(error);
    }
  };

  return (
    // Android already shrinks the window for the keyboard. Padding too would squash the page.
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? undefined : 'padding'} style={styles.screen}>
      <ChatTop other={student} />
      {!student ? (
        <View style={styles.message}>
          {status === 'loading' && (
            <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />
          )}
          {status === 'missing' && <Notice emoji="noMatch" heading="That student isn’t available" />}
          {status === 'failed' && (
            <Notice emoji="friends" heading="The profile didn’t load" body="Check your connection.">
              <Button
                label="Try again"
                onPress={() => {
                  setStatus('loading');
                  void load();
                }}
              />
            </Notice>
          )}
        </View>
      ) : (
        <>
          <ScrollView keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.thread}>
            <Text style={styles.note}>
              {student.alias} gets this as a message request. You can send one message until they accept.
            </Text>
          </ScrollView>
          <CommentBox placeholder="Message" most={Settings.social.messageMost} onSend={send} />
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  message: { flex: 1, paddingHorizontal: 18 },
  loading: { marginTop: 80 },
  thread: { flexGrow: 1, justifyContent: 'flex-end', paddingVertical: 12, paddingHorizontal: 34 },
  note: { fontSize: 14, lineHeight: 20, textAlign: 'center', color: colors.textSecondary },
}));
