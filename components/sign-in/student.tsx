import { useState } from 'react';

import { FormPage } from '@/components/form-page';
import { Button } from '@/components/ui/button';
import { useSubmit } from '@/hooks/useSubmit';
import { confirmStudent, signOut } from '@/lib/account';

type Props = { onClose: () => void; onMap: () => void };

/** Any email can sign in, so the student says it themselves. */
export function StudentStep({ onClose, onMap }: Props) {
  const [no, setNo] = useState(false);
  const { busy, error, submit } = useSubmit();
  if (no) {
    const leave = () => {
      onMap();
      void signOut();
    };
    return (
      <FormPage
        title="For UTA students only"
        intro="Social and Market are for UTA students. The map, directions, events and live conditions work without an account."
        leave="back"
        onLeave={() => setNo(false)}
        footer={<Button label="Back to the map" onPress={leave} />}
      />
    );
  }
  return (
    <FormPage
      title="Are you a UTA student?"
      intro="Social and Market are for UTA students."
      leave="close"
      onLeave={onClose}
      error={error}
      footer={
        <>
          <Button label="Yes, I’m a UTA student" disabled={busy} onPress={() => submit(confirmStudent)} />
          <Button label="No" kind="secondary" disabled={busy} onPress={() => setNo(true)} />
        </>
      }
    />
  );
}
