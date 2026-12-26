import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { isAliasFree, saveAlias } from '@/lib/account';
import { isAlias } from '@/lib/sign-up';

const FORMAT = '3 to 30 letters, numbers and hyphens.';

export function AliasStep({ onClose }: { onClose: () => void }) {
  const styles = useStyles();
  const [alias, setAlias] = useState('');
  /** The last answer from Accounts, and which alias it was about. */
  const [checked, setChecked] = useState<{ alias: string; free: boolean } | null>(null);
  const { busy, error, submit, clearError } = useSubmit();
  const valid = isAlias(alias);

  useEffect(() => {
    if (!valid) return;
    const request = new AbortController();
    const timer = setTimeout(() => {
      isAliasFree(alias, request.signal).then(
        (free) => {
          if (!request.signal.aborted) setChecked({ alias, free });
        },
        // Without an answer nothing shows, and Finish still finds out.
        () => {}
      );
    }, Settings.signIn.aliasPauseMs);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [alias, valid]);

  const free = checked?.alias === alias ? checked.free : undefined;
  const finish = () => {
    if (valid && free !== false) void submit(() => saveAlias(alias));
  };
  return (
    <FormPage
      title="Choose an alias"
      intro="This is the name other students see. It doesn’t have to be anything like your real one."
      leave="close"
      onLeave={onClose}
      footer={<Button label="Finish" disabled={busy || !valid || free === false} onPress={finish} />}>
      <View style={styles.avatar}>
        <Avatar alias={alias} size={92} />
      </View>
      <TextField
        label="Alias"
        hint={FORMAT}
        error={error ?? (valid && free === false ? 'Someone already uses that alias. Try another.' : null)}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        maxLength={30}
        returnKeyType="done"
        textContentType="none"
        end={
          valid &&
          free && (
            <View accessible accessibilityLiveRegion="polite" style={styles.available}>
              <Icon name="clear" size={18} color="clearText" filled />
              <Text style={styles.availableText}>Available</Text>
            </View>
          )
        }
        onChangeText={(text) => {
          setAlias(text.trim());
          clearError();
        }}
        onSubmitEditing={finish}
      />
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  avatar: { alignItems: 'center' },
  available: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  availableText: { fontSize: 15, fontWeight: '600', color: colors.clearText },
}));
