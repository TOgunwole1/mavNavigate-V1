import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, type ReactNode } from 'react';

import { MessageScreen } from '@/components/message-screen';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { Button } from '@/components/ui/button';
import type { IconName } from '@/components/ui/icon-names';
import { checkAccount, retryAccount, useAccount } from '@/lib/account';

type Props = {
  title: string;
  icon: IconName;
  /** What a student gets by signing in. */
  heading: string;
  children: ReactNode;
};

/** Shows a tab only to someone who is signed in and has answered every sign-up question. */
export function MembersOnly({ title, icon, heading, children }: Props) {
  const router = useRouter();
  const { status } = useAccount();
  // On opening the tab, not when the app starts: the rest of the app needs no account.
  useFocusEffect(useCallback(() => checkAccount(), []));

  if (status === 'in') return children;
  if (status === 'checking') return <MessageScreen title={title} icon={icon} heading="Checking…" />;
  if (status === 'failed') {
    return (
      <MessageScreen title={title} icon={icon} heading="Your account didn’t load" body="Check your connection.">
        <Button label="Try again" onPress={() => void retryAccount()} />
        <Button label="Back to the map" kind="secondary" onPress={() => router.navigate('/map')} />
      </MessageScreen>
    );
  }
  return (
    <SignInPrompt title={title} icon={icon} heading={heading} onSignIn={() => router.navigate('/sign-in')} />
  );
}
