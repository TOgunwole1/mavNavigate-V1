import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { Message } from '@/components/message-screen';
import { Row, Rows } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { loadBlocks, moreBlocks, unblock, useBlocks } from '@/lib/blocks';

export default function BlockedScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const { status, items, next } = useBlocks();
  const { busy, error, submit } = useSubmit();
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    await loadBlocks();
    setRetrying(false);
  };

  return (
    <FormPage title="Blocked students" leave="back" onLeave={() => router.back()} error={error}>
      {status === 'loading' || retrying ? (
        <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />
      ) : status === 'failed' ? (
        <Message emoji="friends" heading="The list didn’t load" body="Check your connection.">
          <Button label="Try again" onPress={() => void retry()} />
        </Message>
      ) : items.length === 0 && !next ? (
        <Message emoji="friends" heading="You haven’t blocked anyone" />
      ) : (
        <>
          <Rows>
            {items.map(({ studentId, alias }, index) => (
              <Row
                key={studentId}
                first={index === 0}
                start={<Avatar alias={alias ?? ''} size={44} tone="avatarGray" />}
                title={alias ?? 'Student'}
                end={
                  <Button
                    small
                    label="Unblock"
                    spoken={`Unblock ${alias ?? 'student'}`}
                    kind="secondary"
                    disabled={busy}
                    onPress={() => submit(() => unblock(studentId))}
                  />
                }
              />
            ))}
          </Rows>
          <Text style={styles.note}>You don’t see each other’s posts, listings or messages.</Text>
          {next && <Button label="Show more" kind="secondary" disabled={busy} onPress={() => submit(moreBlocks)} />}
        </>
      )}
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  loading: { marginTop: 80 },
  note: { marginTop: -12, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
}));
