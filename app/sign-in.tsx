import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { FormPage } from '@/components/form-page';
import { Message } from '@/components/message-screen';
import { AliasStep } from '@/components/sign-in/alias';
import { CodeStep } from '@/components/sign-in/code';
import { EmailStep } from '@/components/sign-in/email';
import { GraduationStep } from '@/components/sign-in/graduation';
import { StudentStep } from '@/components/sign-in/student';
import { TermsStep } from '@/components/sign-in/terms';
import { Button } from '@/components/ui/button';
import { retryAccount, useAccount } from '@/lib/account';
import { nextStep } from '@/lib/sign-up';

/**
 * Sign-in, one question at a time. After the code, the account itself says what's left to ask, so
 * someone who stopped halfway goes on from there without a new code.
 */
export default function SignInScreen() {
  const router = useRouter();
  const account = useAccount();
  const known = account.status === 'recheck' ? (account.email ?? '') : '';
  const [email, setEmail] = useState(known);
  const [codeSent, setCodeSent] = useState(false);
  const { status } = account;
  const askingCode = codeSent && (status === 'out' || status === 'recheck');

  useEffect(() => {
    if (status === 'in') router.back();
  }, [router, status]);

  const close = () => router.back();
  const toMap = () => router.dismissTo('/map');

  if (askingCode) return <CodeStep email={email} onBack={() => setCodeSent(false)} />;
  if (status === 'out' || status === 'recheck') {
    return (
      <EmailStep
        email={email}
        again={status === 'recheck'}
        onSent={(address) => {
          setEmail(address);
          setCodeSent(true);
        }}
        onClose={close}
      />
    );
  }
  if (status === 'failed') {
    return (
      <FormPage title="Sign in" leave="close" onLeave={close}>
        <Message emoji="friends" heading="Your account didn’t load" body="Check your connection.">
          <Button label="Try again" onPress={() => void retryAccount()} />
        </Message>
      </FormPage>
    );
  }
  if (status === 'unfinished') {
    const step = nextStep(account.account);
    if (step === 'student') return <StudentStep onClose={close} onMap={toMap} />;
    if (step === 'terms') return <TermsStep onClose={close} onMap={toMap} />;
    if (step === 'graduation') return <GraduationStep saved={null} leave="close" onLeave={close} />;
    if (step === 'alias') return <AliasStep onClose={close} />;
  }
  return <FormPage title="Sign in" leave="close" onLeave={close} />;
}
