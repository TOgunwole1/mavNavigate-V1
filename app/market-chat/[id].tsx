import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MarketOnly } from '@/components/market/market-only';
import { TalkItemCard } from '@/components/market/talk-item';
import { Message as Notice } from '@/components/message-screen';
import { ChatMenu } from '@/components/social/chat-menu';
import { ChatTop } from '@/components/social/chat-top';
import { CommentBox } from '@/components/social/comment-box';
import { Thread } from '@/components/social/thread';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useTalk } from '@/hooks/useTalk';
import { failureText } from '@/lib/account';
import { block } from '@/lib/blocks';
import { useHidden } from '@/lib/hidden';
import { asAuthor, closedText, type MarketKind } from '@/lib/market';

export default function MarketChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MarketOnly>
      <TalkPage key={id} conversationId={Number(id)} />
    </MarketOnly>
  );
}

function TalkPage({ conversationId }: { conversationId: number }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, retry, loadOlder, send } = useTalk(conversationId);
  const talk = state.status === 'ready' ? state.talk : null;
  const other = talk && asAuthor(talk.other);
  const hidden = useHidden();
  const items = talk?.items.filter(({ messageId }) => !hidden.items.has(`marketMessage:${messageId}`)) ?? [];
  const gone = other !== null && hidden.students.has(other.studentId);
  // Blocked, once the sheet is closed.
  useFocusEffect(
    useCallback(() => {
      if (gone) router.back();
    }, [gone, router])
  );

  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const askBlock = () => {
    if (!other) return;
    Alert.alert(
      `Block ${other.alias}?`,
      'You won’t see each other’s posts, listings or messages. They aren’t told. You can unblock them in Account.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () =>
            void block(other.studentId).catch((error) => Alert.alert('They weren’t blocked', failureText(error))),
        },
      ]
    );
  };
  const report = (kind: MarketKind, id: number) => {
    if (!other) return;
    router.navigate({
      pathname: '/report-or-block',
      params: { kind, id: `${id}`, studentId: `${other.studentId}`, alias: other.alias },
    });
  };
  // Only the buyer can report the listing, and only while it can be opened.
  const canReport =
    talk !== null &&
    !talk.selling &&
    talk.listing.status !== 'unavailable' &&
    !hidden.items.has(`listing:${talk.listing.listingId}`);

  return (
    // Android already shrinks the window for the keyboard. Padding too would squash the page.
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? undefined : 'padding'} style={styles.screen}>
      <ChatTop other={other} small={talk?.selling ? 'Buyer' : 'Seller'}>
        {other && <RoundButton icon="more" label="More" plain onPress={() => setMenu(true)} />}
      </ChatTop>
      {gone ? null : !talk ? (
        <View style={styles.message}>
          {state.status === 'loading' && (
            <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />
          )}
          {state.status === 'missing' && <Notice emoji="noMatch" heading="That conversation isn’t available" />}
          {state.status === 'failed' && (
            <Notice emoji="message" heading="The messages didn’t load" body="Check your connection.">
              <Button label="Try again" onPress={retry} />
            </Notice>
          )}
        </View>
      ) : (
        <>
          <TalkItemCard item={talk.listing} />
          <Thread
            items={items}
            alias={other?.alias ?? ''}
            nextCursor={talk.nextCursor}
            older={state.status === 'ready' ? state.older : 'idle'}
            onOlder={(again) => void loadOlder(again)}
            onReport={(messageId) => report('marketMessage', messageId)}
          />
          {talk.open ? (
            <CommentBox placeholder="Message" most={Settings.market.messageMost} stayOpen onSend={send} />
          ) : (
            <View style={[styles.closed, { marginBottom: Math.max(insets.bottom, 16) }]}>
              <Icon name="chat" size={24} color="heading" />
              <Text style={styles.closedText}>{closedText(talk.listing.status)}</Text>
            </View>
          )}
        </>
      )}
      {menu && talk && !gone && (
        <ChatMenu
          onBlock={askBlock}
          reportLabel="Report listing"
          onReport={canReport ? () => report('listing', talk.listing.listingId) : undefined}
          onClose={closeMenu}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  message: { flex: 1, paddingHorizontal: 18 },
  loading: { marginTop: 80 },
  closed: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.tint,
  },
  closedText: { flexShrink: 1, fontSize: 15, lineHeight: 21, color: colors.text },
}));
