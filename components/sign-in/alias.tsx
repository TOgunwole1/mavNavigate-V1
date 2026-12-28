import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { AliasField, useAlias } from '@/components/sign-in/alias-field';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { saveAlias } from '@/lib/account';

type Props = {
  /** The alias being changed. Without one, this is the last question at sign-up. */
  saved?: string | null;
  onClose: () => void;
};

export function AliasStep({ saved = null, onClose }: Props) {
  const styles = useStyles();
  const field = useAlias(saved);
  const { busy, error, submit, clearError } = useSubmit();

  const finish = async () => {
    if (!field.canSave) return;
    // At sign-up the account is now ready, which closes the screen.
    if ((await submit(() => saveAlias(field.alias))) && saved !== null) onClose();
  };
  return (
    <FormPage
      title={saved === null ? 'Choose an alias' : 'Change alias'}
      intro={
        saved === null
          ? 'This is the name other students see. It doesn’t have to be anything like your real one.'
          : 'This is the name other students see. Your posts and comments will show the new one.'
      }
      leave={saved === null ? 'close' : 'back'}
      onLeave={onClose}
      footer={<Button label={saved === null ? 'Finish' : 'Save'} disabled={busy || !field.canSave} onPress={finish} />}>
      <View style={styles.avatar}>
        <Avatar alias={field.alias} size={92} />
      </View>
      <AliasField
        field={field}
        saved={saved}
        hint="3 to 30 letters, numbers and hyphens."
        error={error}
        onEdit={clearError}
        onDone={finish}
      />
    </FormPage>
  );
}

const useStyles = makeStyles(() => ({ avatar: { alignItems: 'center' } }));
