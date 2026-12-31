import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { FormPage } from '@/components/form-page';
import { MarketOnly } from '@/components/market/market-only';
import { StatusPill } from '@/components/market/status-pill';
import { Message } from '@/components/message-screen';
import { PhotoStrip } from '@/components/social/photo-strip';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useListing } from '@/hooks/useListing';
import { useMinute } from '@/hooks/useMinute';
import { useSubmit } from '@/hooks/useSubmit';
import { useHidden } from '@/lib/hidden';
import { markSold, removeListing } from '@/lib/listings';
import { asAuthor, closedText, isListingHidden, postedAgo, postedDay, priceText, type Listing } from '@/lib/market';

const android = Platform.OS === 'android';
/** Beside the seller's own photos. */
const SIDE = 16;

export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <MarketOnly>
      <ListingPage key={id} listingId={Number(id)} />
    </MarketOnly>
  );
}

function ListingPage({ listingId }: { listingId: number }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const { found, load, retry } = useListing(listingId);
  const sellerId = found.status === 'ready' ? found.listing.seller.studentId : undefined;
  const gone = isListingHidden(useHidden(), listingId, sellerId);

  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/market')), [router]);
  // Removed, reported or blocked, once the sheet or the question is closed.
  useFocusEffect(
    useCallback(() => {
      if (gone) leave();
    }, [gone, leave])
  );

  if (!gone && found.status === 'ready')
    return found.listing.mine ? (
      <Manage listing={found.listing} onChanged={load} onLeave={leave} />
    ) : (
      <ForSale listing={found.listing} onLeave={leave} />
    );
  return (
    <FormPage title="Listing" leave="back" onLeave={leave}>
      {!gone && found.status === 'loading' && (
        <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />
      )}
      {!gone && found.status === 'missing' && <Message emoji="noMatch" heading="That listing isn’t available" />}
      {!gone && found.status === 'failed' && (
        <Message emoji="market" heading="The listing didn’t load" body="Check your connection.">
          <Button label="Try again" onPress={retry} />
        </Message>
      )}
    </FormPage>
  );
}

/** What a buyer sees. */
function ForSale({ listing, onLeave }: { listing: Listing; onLeave: () => void }) {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const { width, height } = useWindowDimensions();
  const { listingId, title, description, price, category, condition, photos, postedAt, status, conversationId } = listing;
  const seller = asAuthor(listing.seller);
  const sold = status !== 'available';

  return (
    <View style={styles.page}>
      <ScrollView contentInsetAdjustmentBehavior="never" contentContainerStyle={styles.forSale}>
        {photos.length > 0 ? (
          <PhotoStrip paths={photos.map(({ fullUrl }) => fullUrl)} height={Math.min(width, height * 0.46)} countBelow />
        ) : (
          <View style={[styles.noPhoto, { height: height * 0.3 }]}>
            <Icon name="market" size={64} color="textSecondary" />
          </View>
        )}
        <View style={styles.words}>
          <Text style={styles.price}>{priceText(price)}</Text>
          <Text accessibilityRole="header" selectable style={styles.title}>
            {title}
          </Text>
          <Text style={styles.small}>{`${category} · ${condition} condition · ${postedAgo(postedAt, now)}`}</Text>
          {description !== '' && (
            <Text selectable style={styles.description}>
              {description}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Seller, ${seller.alias}`}
            accessibilityHint="Opens their profile"
            onPress={() => router.push(`/student/${seller.studentId}`)}
            style={({ pressed }) => [styles.seller, pressed && styles.pressed]}>
            <Avatar alias={seller.alias} size={44} studentId={seller.studentId} />
            <View>
              <Text style={styles.alias}>{seller.alias}</Text>
              <Text style={styles.small}>Seller</Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>
      <View pointerEvents="box-none" style={[styles.over, { top: insets.top + 4 }]}>
        <View style={styles.raised}>
          <RoundButton icon="back" label="Back" onPress={onLeave} />
        </View>
        <View style={styles.raised}>
          <RoundButton
            icon="more"
            label="Report or block"
            onPress={() =>
              router.navigate({
                pathname: '/report-or-block',
                params: { kind: 'listing', id: `${listingId}`, studentId: `${seller.studentId}`, alias: seller.alias },
              })
            }
          />
        </View>
      </View>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {sold && <Text style={styles.closed}>{closedText(status)}</Text>}
        {(!sold || conversationId !== null) && (
          <Button
            label={sold ? 'Messages' : 'Message seller'}
            icon="chat"
            onPress={() =>
              conversationId === null
                ? router.navigate(`/market-message/${listingId}`)
                : router.navigate(`/market-chat/${conversationId}`)
            }
          />
        )}
      </View>
    </View>
  );
}

type ManageProps = { listing: Listing; onChanged: () => Promise<void>; onLeave: () => void };

/** What its seller sees. */
function Manage({ listing, onChanged, onLeave }: ManageProps) {
  const styles = useStyles();
  const router = useRouter();
  const now = useMinute();
  const { width } = useWindowDimensions();
  const { listingId, title, price, photos, postedAt, status } = listing;
  const { busy, error, submit } = useSubmit();

  const ask = (question: string, body: string, action: string, danger: boolean, work: () => Promise<unknown>) =>
    Alert.alert(question, body, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, style: danger ? 'destructive' : 'default', onPress: () => void submit(work) },
    ]);
  const askSold = () =>
    ask(
      'Mark as sold?',
      'It leaves Marketplace, and nobody can send new messages about it. This can’t be undone.',
      'Mark as sold',
      false,
      () => markSold(listingId).then(onChanged)
    );
  const askRemove = () =>
    ask(
      'Remove this listing?',
      'Its photos and messages go too, for you and for the buyers. This can’t be undone.',
      'Remove',
      true,
      // The page closes by itself once it's gone.
      () => removeListing(listingId)
    );

  return (
    <FormPage
      title={title}
      leave="back"
      onLeave={onLeave}
      error={error}
      footer={<Button label="Remove listing" kind="softDanger" disabled={busy} onPress={askRemove} />}>
      <View>
        {photos.length > 0 && (
          <View style={styles.card}>
            <PhotoStrip paths={photos.map(({ fullUrl }) => fullUrl)} width={width - 2 * SIDE} height={260} />
          </View>
        )}
        <View style={styles.priceRow}>
          <Text style={[styles.price, styles.grow]}>{priceText(price)}</Text>
          <StatusPill status={status} />
        </View>
        <Text style={[styles.small, styles.posted]}>
          {status === 'hidden' ? 'Reported by students' : postedDay(postedAt, now)}
        </Text>
        {status === 'available' && (
          <View style={styles.actions}>
            <Button label="Mark as sold" icon="clear" disabled={busy} onPress={askSold} />
            <Button
              label="Edit"
              kind="secondary"
              disabled={busy}
              onPress={() => router.navigate(`/edit-listing/${listingId}`)}
            />
          </View>
        )}
      </View>
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  loading: { marginTop: 80 },
  page: { flex: 1, backgroundColor: colors.page },
  forSale: { paddingBottom: 20 },
  noPhoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  words: { paddingTop: 18, paddingHorizontal: 20 },
  price: { fontSize: 30, lineHeight: 36, fontWeight: '700', color: colors.text },
  title: { marginTop: 4, fontSize: 23, lineHeight: 29, fontWeight: '700', color: colors.text },
  small: { marginTop: 3, fontSize: 15, lineHeight: 20, color: colors.textSecondary },
  description: { marginTop: 12, fontSize: 17, lineHeight: 25, color: colors.text },
  seller: {
    marginTop: 18,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.fill,
  },
  pressed: { opacity: 0.6 },
  alias: { fontSize: 17, fontWeight: '700', color: colors.text },
  over: {
    position: 'absolute',
    left: android ? 12 : 16,
    right: android ? 12 : 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  footer: { paddingTop: 8, paddingHorizontal: 16, gap: 10 },
  closed: { fontSize: 15, lineHeight: 21, textAlign: 'center', color: colors.text },
  card: { borderRadius: 26, overflow: 'hidden' },
  priceRow: { marginTop: 18, marginHorizontal: 4, flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  posted: { marginHorizontal: 4 },
  actions: { marginTop: 18, gap: 10 },
}));
