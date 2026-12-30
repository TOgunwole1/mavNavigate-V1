import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Platform, Text, View } from 'react-native';

import { FormPage } from '@/components/form-page';
import { ItemPhoto } from '@/components/market/item-photo';
import { MarketOnly } from '@/components/market/market-only';
import { StatusPill } from '@/components/market/status-pill';
import { Message } from '@/components/message-screen';
import { Row, Rows } from '@/components/pulse/sheet';
import { ListState, ShowMore } from '@/components/social/list-state';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles } from '@/hooks/useColors';
import { usePages } from '@/hooks/usePages';
import { useAccount } from '@/lib/account';
import { useHidden } from '@/lib/hidden';
import { MY_LISTINGS } from '@/lib/listings';
import { isListingHidden, priceText, type MyListing } from '@/lib/market';
import { forgetListed, useNewListing } from '@/lib/new-listing';

export default function MyListingsScreen() {
  const router = useRouter();
  const signedOut = useAccount().status === 'out';
  // Signed out in Account, on top of this. Marketplace then asks to sign in.
  useFocusEffect(
    useCallback(() => {
      if (signedOut) router.dismissTo('/market');
    }, [router, signedOut])
  );
  return (
    <MarketOnly>
      <Mine />
    </MarketOnly>
  );
}

function Mine() {
  const styles = useStyles();
  const router = useRouter();
  const { status, items: all, next, more, retry, loadMore } = usePages<MyListing>(MY_LISTINGS);
  const hidden = useHidden();
  const items = all.filter(({ listingId }) => !isListingHidden(hidden, listingId));
  const { posted } = useNewListing();
  // "Your listing is up" stays until the student leaves.
  useFocusEffect(useCallback(() => forgetListed, []));

  const sell = () => router.navigate('/new-listing');
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/market'));

  return (
    <FormPage
      title="My listings"
      leave="back"
      onLeave={leave}
      end={
        <RoundButton
          icon="settings"
          label="Account"
          plain={Platform.OS === 'android'}
          onPress={() => router.navigate('/account')}
        />
      }
      footer={
        status === 'ready' && items.length > 0 ? (
          <Button label="Sell something else" kind="secondary" icon="add" onPress={sell} />
        ) : undefined
      }>
      {posted !== null && (
        <View accessible accessibilityLiveRegion="polite" style={styles.posted}>
          <Icon name="clear" size={26} color="clear" filled />
          <View>
            <Text style={styles.postedTitle}>Your listing is up</Text>
            <Text style={styles.postedText}>Students can see it now.</Text>
          </View>
        </View>
      )}
      {status !== 'ready' ? (
        <ListState status={status} emoji="market" what="Your listings" onRetry={retry} />
      ) : items.length === 0 && !next ? (
        <Message emoji="market" heading="Nothing here yet" body="What you sell shows here.">
          <Button label="Sell" icon="add" onPress={sell} />
        </Message>
      ) : (
        <>
          <Rows>
            {items.map(({ listingId, title, price, thumbnail, status: state }, index) => (
              <Row
                key={listingId}
                first={index === 0}
                start={<ItemPhoto path={thumbnail} size={56} />}
                title={title}
                lines={[state === 'hidden' ? 'Reported by students' : priceText(price)]}
                end={<StatusPill status={state} />}
                onPress={() => router.navigate(`/listing/${listingId}`)}
              />
            ))}
          </Rows>
          {next && <ShowMore more={more} onPress={() => void loadMore()} />}
        </>
      )}
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  posted: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 22,
    backgroundColor: colors.clearSoft,
  },
  postedTitle: { fontSize: 17, fontWeight: '700', color: colors.onBright },
  postedText: { fontSize: 15, color: colors.onBright },
}));
