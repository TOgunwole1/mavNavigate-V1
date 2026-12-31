import { useRouter } from 'expo-router';

import { MessageScreen, type MessageEmoji } from '@/components/message-screen';
import { Button } from '@/components/ui/button';

type Props = {
  title: string;
  emoji: MessageEmoji;
  heading: string;
  onSignIn: () => void;
};

/** What Market and Social show to someone who isn't signed in. */
export function SignInPrompt({ title, emoji, heading, onSignIn }: Props) {
  const router = useRouter();
  return (
    <MessageScreen
      title={title}
      emoji={emoji}
      heading={heading}
      body="Sign in with your email. You pick an alias, so nobody sees your name or email.">
      <Button label="Sign in" onPress={onSignIn} />
      <Button label="Back to the map" kind="secondary" onPress={() => router.navigate('/map')} />
    </MessageScreen>
  );
}
