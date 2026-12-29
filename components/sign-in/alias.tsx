import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { AliasField, useAlias } from '@/components/sign-in/alias-field';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { saveAlias } from '@/lib/account';

/** The last question at sign-up. Edit profile changes it later. */
export function AliasStep({ onClose }: { onClose: () => void }) {
  const styles = useStyles();
  const field = useAlias(null);
  const { busy, error, submit, clearError } = useSubmit();

  const finish = async () => {
    if (!field.canSave) return;
    // At sign-up the account is now ready, which closes the screen.
    await submit(() => saveAlias(field.alias));
  };
  return (
    <FormPage
      title="Choose an alias"
      intro="This is the name other students see. It doesn’t have to be anything like your real one."
      leave="close"
      onLeave={onClose}
      footer={<Button label="Finish" disabled={busy || !field.canSave} onPress={finish} />}>
      <View style={styles.avatar}>
        <Avatar alias={field.alias} size={92} />
      </View>
      <AliasField
        field={field}
        saved={null}
        hint="3 to 30 letters, numbers and hyphens."
        error={error}
        onEdit={clearError}
        onDone={finish}
      />
    </FormPage>
  );
}

const useStyles = makeStyles(() => ({ avatar: { alignItems: 'center' } }));
