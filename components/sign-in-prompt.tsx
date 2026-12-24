import { useRouter } from 'expo-router';

import { MessageScreen } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import type { IconName } from '@/components/ui/icon-names';

type Props = {
  title: string;
  icon: IconName;
  heading: string;
  /** Left out until the sign-in screens exist, so there's no button that does nothing. */
  onSignIn?: () => void;
};

/** What Market and Social show to someone who isn't signed in. */
export function SignInPrompt({ title, icon, heading, onSignIn }: Props) {
  const router = useRouter();
  return (
    <MessageScreen
      title={title}
      icon={icon}
      heading={heading}
      body="Sign in with your email. You pick an alias, so nobody sees your name or email.">
      {onSignIn && <Button label="Sign in" onPress={onSignIn} />}
      <Button label="Back to the map" kind="secondary" onPress={() => router.navigate('/map')} />
    </MessageScreen>
  );
}
