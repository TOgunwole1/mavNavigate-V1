import { useRouter } from 'expo-router';

import { MembersOnly } from '@/components/members-only';
import { MessageScreen } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { PageColors } from '@/hooks/useColors';

export default function SocialScreen() {
  const router = useRouter();
  return (
    <PageColors>
      <MembersOnly title="Social" icon="social" heading="Meet other UTA students">
        {/* TODO(step 6): the board. Account then opens from My profile. */}
        <MessageScreen title="Social" icon="social" heading="You’re signed in" body="Social isn’t ready yet.">
          <Button label="Account" onPress={() => router.navigate('/account')} />
        </MessageScreen>
      </MembersOnly>
    </PageColors>
  );
}
