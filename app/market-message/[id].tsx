import { useLocalSearchParams, useRouter } from 'expo-router';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MarketOnly } from '@/components/market/market-only';
import { TalkItemCard } from '@/components/market/talk-item';
import { Message } from '@/components/message-screen';
import { ChatTop } from '@/components/social/chat-top';
import { CommentBox } from '@/components/social/comment-box';
import { ListState } from '@/components/social/list-state';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { useListing } from '@/hooks/useListing';
import { failureText } from '@/lib/account';
import { asAuthor, closedText } from '@/lib/market';
import { startTalk } from '@/lib/talks';

/** The first message to a seller. `id` is the listing's. */
export default function FirstMarketMessageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MarketOnly>
      <FirstMessage key={id} listingId={Number(id)} />
    </MarketOnly>
  );
}

function FirstMessage({ listingId }: { listingId: number }) {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { found, retry } = useListing(listingId);
  const listing = found.status === 'ready' ? found.listing : null;

  const send = async (text: string) => {
    try {
      const conversationId = await startTalk(listingId, text.trim());
      router.replace(`/market-chat/${conversationId}`);
      return null;
    } catch (error) {
      return failureText(error);
    }
  };

  return (
    // Android already shrinks the window for the keyboard. Padding too would squash the page.
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? undefined : 'padding'} style={styles.screen}>
      <ChatTop other={listing && asAuthor(listing.seller)} small="Seller" />
      {listing ? (
        <>
          <TalkItemCard item={{ ...listing, thumbnail: listing.photos[0]?.thumbUrl ?? null }} />
          <View style={styles.space} />
          {listing.status === 'available' ? (
            <CommentBox placeholder="Message" most={Settings.market.messageMost} onSend={send} />
          ) : (
            <Text style={[styles.closed, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              {closedText(listing.status)}
            </Text>
          )}
        </>
      ) : (
        <View style={styles.message}>
          {found.status === 'missing' ? (
            <Message emoji="noMatch" heading="That listing isn’t available" />
          ) : (
            <ListState
              status={found.status === 'failed' ? 'failed' : 'loading'}
              emoji="market"
              what="The listing"
              onRetry={retry}
            />
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  space: { flex: 1 },
  message: { flex: 1, paddingHorizontal: 18 },
  closed: { paddingHorizontal: 24, fontSize: 15, lineHeight: 21, textAlign: 'center', color: colors.text },
}));
