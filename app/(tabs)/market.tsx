import { useRouter } from 'expo-router';

import { MembersOnly } from '@/components/members-only';
import { MessageScreen } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { PageColors } from '@/hooks/useColors';

export default function MarketScreen() {
  const router = useRouter();
  return (
    <PageColors>
      <MembersOnly title="Marketplace" icon="market" heading="Buy and sell with UTA students">
        {/* TODO(step 7): the listings. Account then opens from My profile. */}
        <MessageScreen title="Marketplace" icon="market" heading="You’re signed in" body="Marketplace isn’t ready yet.">
          <Button label="Account" onPress={() => router.navigate('/account')} />
        </MessageScreen>
      </MembersOnly>
    </PageColors>
  );
}
