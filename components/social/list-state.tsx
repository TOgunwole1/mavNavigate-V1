import { ActivityIndicator } from 'react-native';

import { Message } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { useColors } from '@/hooks/useColors';

/** In place of a list from Social that is still loading, or that didn't load. */
export function ListState({ status, onRetry }: { status: 'loading' | 'failed'; onRetry: () => void }) {
  const colors = useColors();
  if (status === 'loading')
    return (
      <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={{ marginTop: 80 }} />
    );
  return (
    <Message icon="social" heading="The list didn’t load" body="Check your connection.">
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
