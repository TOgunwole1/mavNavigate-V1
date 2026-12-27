import { useState } from 'react';

import { FormPage } from '@/components/form-page';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { useSubmit } from '@/hooks/useSubmit';
import { sendCode } from '@/lib/account';

type Props = {
  email: string;
  /** The address was confirmed too long ago and needs a new code. */
  again: boolean;
  onSent: (email: string) => void;
  onClose: () => void;
};

export function EmailStep({ email: known, again, onSent, onClose }: Props) {
  const [email, setEmail] = useState(known);
  const { busy, error, submit, clearError } = useSubmit();
  const address = email.trim();
  const send = async () => {
    if (address !== '' && (await submit(() => sendCode(address)))) onSent(address);
  };
  return (
    <FormPage
      title={again ? 'Confirm your email' : 'Sign in'}
      intro={
        again
          ? 'We check your email once a semester. We’ll send you a code.'
          : 'Use a personal email, not your UTA one. We’ll send you a code.'
      }
      leave="close"
      onLeave={onClose}
      footer={<Button label={busy ? 'Sending…' : 'Send code'} disabled={busy || address === ''} onPress={send} />}>
      <TextField
        label="Email"
        hint="Other students never see your email."
        error={error}
        defaultValue={known}
        autoFocus
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        inputMode="email"
        maxLength={254}
        returnKeyType="send"
        textContentType="emailAddress"
        onChangeText={(text) => {
          setEmail(text);
          clearError();
        }}
        onSubmitEditing={send}
      />
    </FormPage>
  );
}
