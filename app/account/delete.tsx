import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { FormPage } from '@/components/form-page';
import { Row, Rows } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { makeStyles } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { deleteAccount } from '@/lib/account';

const DELETED: { icon: IconName; title: string }[] = [
  { icon: 'profile', title: 'Your profile and alias' },
  { icon: 'comments', title: 'Your posts and listings' },
  { icon: 'social', title: 'Your connections and chats' },
];

export default function DeleteAccountScreen() {
  const router = useRouter();
  const styles = useStyles();
  const { busy, error, submit } = useSubmit();
  return (
    <FormPage
      title="Delete account"
      leave="back"
      onLeave={() => router.back()}
      error={error}
      footer={
        <>
          <Button label="Delete my account" kind="danger" disabled={busy} onPress={() => submit(deleteAccount)} />
          <Button label="Keep my account" kind="secondary" disabled={busy} onPress={() => router.back()} />
        </>
      }>
      <View style={styles.warning}>
        <Icon name="closedPath" size={24} color="dangerText" filled />
        <Text style={styles.warningText}>This can’t be undone.</Text>
      </View>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          What gets deleted
        </Text>
        <Rows>
          {DELETED.map(({ icon, title }, index) => (
            <Row
              key={title}
              first={index === 0}
              icon={{ name: icon, circle: 'dangerSoft', on: 'dangerText' }}
              title={title}
            />
          ))}
        </Rows>
        <Text style={styles.note}>The map and live conditions keep working without an account.</Text>
      </View>
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  warning: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.dangerSoft,
  },
  warningText: { flex: 1, fontSize: 16, color: colors.dangerText },
  title: { marginHorizontal: 4, marginBottom: 8, fontSize: 15, fontWeight: '700', color: colors.text },
  note: { marginTop: 10, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
}));
