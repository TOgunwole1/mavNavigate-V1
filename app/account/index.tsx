import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Alert, Text, View } from 'react-native';

import { MyAvatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { Row, Rows } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/hooks/useColors';
import { signOut, useMyAccount } from '@/lib/account';
import { loadBlocks, useBlocks } from '@/lib/blocks';
import { semesterName } from '@/lib/sign-up';
import { studentCount } from '@/lib/social';

const askToSignOut = () =>
  Alert.alert('Sign out?', 'You’ll need a new email code to sign in again.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Sign out', onPress: () => void signOut() },
  ]);

/** The student's own account: the only place that shows their email. */
export default function AccountScreen() {
  const router = useRouter();
  const account = useMyAccount();
  const blocks = useBlocks();
  useFocusEffect(useCallback(() => void loadBlocks(), []));

  if (!account) return null;
  const { email, graduation } = account;
  const alias = account.alias ?? '';
  return (
    <FormPage
      title="Account"
      leave="back"
      onLeave={() => router.back()}
      footer={
        <>
          <Button label="Sign out" kind="secondary" onPress={askToSignOut} />
          <Button label="Delete account" kind="softDanger" onPress={() => router.navigate('/account/delete')} />
        </>
      }>
      <Rows>
        <Row first start={<MyAvatar alias={alias} size={44} />} title={alias} lines={[email]} />
      </Rows>
      <Section title="Your account">
        <Row
          first
          icon={{ name: 'profile' }}
          title="Alias"
          lines={['The name other students see']}
          onPress={() => router.navigate('/account/alias')}
        />
        <Row
          icon={{ name: 'event' }}
          title="Graduation"
          lines={graduation ? [`${semesterName(graduation.semester)} ${graduation.year}`] : []}
          onPress={() => router.navigate('/account/graduation')}
        />
      </Section>
      {/* TODO: "Contact the developer" goes last here once there's an address. The stores require one. */}
      <Section title="Safety and help">
        <Row
          first
          icon={{ name: 'social' }}
          title="Blocked students"
          // Without an answer there's no count, never "None".
          lines={blocks.status === 'ready' ? [studentCount(blocks.items.length, blocks.next !== null)] : []}
          onPress={() => router.navigate('/account/blocked')}
        />
        <Row
          icon={{ name: 'save' }}
          title="Terms of use"
          onPress={() => router.navigate('/account/terms')}
        />
      </Section>
    </FormPage>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Rows>{children}</Rows>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  title: { marginHorizontal: 4, marginBottom: 8, fontSize: 15, fontWeight: '700', color: colors.text },
}));
