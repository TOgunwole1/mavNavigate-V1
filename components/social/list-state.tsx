import { ActivityIndicator } from 'react-native';

import { Message } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import type { IconName } from '@/components/ui/icon-names';
import { useColors } from '@/hooks/useColors';

type Props = {
  status: 'loading' | 'failed';
  icon?: IconName;
  /** What didn't load, to start a sentence. */
  what?: string;
  onRetry: () => void;
};

/** In place of a list that is still loading, or that didn't load. */
export function ListState({ status, icon = 'social', what = 'The list', onRetry }: Props) {
  const colors = useColors();
  if (status === 'loading')
    return (
      <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={{ marginTop: 80 }} />
    );
  return (
    <Message icon={icon} heading={`${what} didn’t load`} body="Check your connection.">
      <Button label="Try again" onPress={onRetry} />
    </Message>
  );
}

export function ShowMore({ more, onPress }: { more: 'idle' | 'loading' | 'failed'; onPress: () => void }) {
  return (
    <Button
      label={more === 'loading' ? 'Loading…' : more === 'failed' ? 'Try again' : 'Show more'}
      kind="secondary"
      disabled={more === 'loading'}
      onPress={onPress}
    />
  );
}
