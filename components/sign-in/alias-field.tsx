import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { isAliasFree } from '@/lib/account';
import { isAlias } from '@/lib/sign-up';

/** What's typed as an alias, and whether it can be saved. `saved` is the one they have now. */
export function useAlias(saved: string | null) {
  const [alias, setAlias] = useState(saved ?? '');
  /** The last answer from Accounts, and which alias it was about. */
  const [checked, setChecked] = useState<{ alias: string; free: boolean } | null>(null);
  const changed = alias !== saved;
  const asked = changed && isAlias(alias);

  useEffect(() => {
    if (!asked) return;
    const request = new AbortController();
    const timer = setTimeout(() => {
      isAliasFree(alias, request.signal).then(
        (free) => {
          if (!request.signal.aborted) setChecked({ alias, free });
        },
        // Without an answer nothing shows, and saving still finds out.
        () => {}
      );
    }, Settings.signIn.aliasPauseMs);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [alias, asked]);

  const free = asked && checked?.alias === alias ? checked.free : undefined;
  return { alias, setAlias, changed, free, canSave: asked && free !== false };
}

type Props = {
  field: ReturnType<typeof useAlias>;
  saved: string | null;
  hint: string;
  error?: string | null;
  onEdit: () => void;
  onDone?: () => void;
};

export function AliasField({ field, saved, hint, error, onEdit, onDone }: Props) {
  const styles = useStyles();
  return (
    <TextField
      label="Alias"
      hint={hint}
      defaultValue={saved ?? undefined}
      error={error ?? (field.free === false ? 'Someone already uses that alias. Try another.' : null)}
      autoCapitalize="none"
      autoComplete="off"
      autoCorrect={false}
      maxLength={30}
      returnKeyType="done"
      textContentType="none"
      end={
        // Someone may have taken it since.
        !error &&
        field.free && (
          <View accessible accessibilityLiveRegion="polite" style={styles.available}>
            <Icon name="clear" size={18} color="clearText" filled />
            <Text style={styles.availableText}>Available</Text>
          </View>
        )
      }
      onChangeText={(text) => {
        field.setAlias(text.trim());
        onEdit();
      }}
      onSubmitEditing={onDone}
    />
  );
}

const useStyles = makeStyles((colors) => ({
  available: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  availableText: { fontSize: 15, fontWeight: '600', color: colors.clearText },
}));
