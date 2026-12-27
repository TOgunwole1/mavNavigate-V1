import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { Row, Rows } from '@/components/pulse/sheet';
import { GraduationStep } from '@/components/sign-in/graduation';
import { Button } from '@/components/ui/button';
import { signOut, useAccount } from '@/lib/account';
import { semesterName } from '@/lib/sign-up';

/** The student's own account: the only place that shows their email. */
export default function AccountScreen() {
  const router = useRouter();
  const state = useAccount();
  const [editing, setEditing] = useState(false);
  const signedIn = state.status === 'in';

  // Signed out here, or by Accounts while this was open.
  useEffect(() => {
    if (!signedIn) router.back();
  }, [router, signedIn]);

  if (state.status !== 'in') return null;
  const { alias, email, graduation } = state.account;
  if (editing) {
    const done = () => setEditing(false);
    return <GraduationStep saved={graduation} leave="back" onLeave={done} onSaved={done} />;
  }
  return (
    <FormPage
      title="Account"
      leave="back"
      onLeave={() => router.back()}
      footer={<Button label="Sign out" kind="secondary" onPress={() => void signOut()} />}>
      <Rows>
        <Row first start={<Avatar alias={alias ?? ''} size={44} />} title={alias ?? ''} lines={[email]} />
      </Rows>
      <Rows>
        <Row
          first
          icon={{ name: 'event', circle: 'tint', on: 'heading' }}
          title="Graduation"
          lines={graduation ? [`${semesterName(graduation.semester)} ${graduation.year}`] : []}
          onPress={() => setEditing(true)}
        />
      </Rows>
    </FormPage>
  );
}
