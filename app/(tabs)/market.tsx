import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from 'react-native-screens/experimental';

import { Chip } from '@/components/market/chip';
import { ItemPhoto } from '@/components/market/item-photo';
import { MarketOnly } from '@/components/market/market-only';
import { Message } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, PageColors, useColors } from '@/hooks/useColors';
import { clearHidden, useHidden } from '@/lib/hidden';
import { clearListings, filterListings, loadListings, moreListings, sellerOf, useBrowse } from '@/lib/listings';
import { CATEGORIES, filterParts, isFiltered, isListingHidden, isOnlyCategory, NO_FILTER, noMatchText, priceText, type ListingItem } from '@/lib/market';
import { clearNewListing } from '@/lib/new-listing';

const android = Platform.OS === 'android';
/** Beside the grid, and between its two columns. */
const SIDE = 10;
const GAP = 8;

export default function MarketScreen() {
  return (
    <PageColors>
      <MarketOnly>
        <Marketplace />
      </MarketOnly>
    </PageColors>
  );
}

function Marketplace() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { filter, status, items: all, refreshFailed } = useBrowse();
  const hidden = useHidden();
  const items = all.filter(({ listingId }) => !isListingHidden(hidden, listingId, sellerOf(listingId)));
  const [refreshing, setRefreshing] = useState(false);
  // A category alone shows in its own row.
  const searched = isFiltered({ ...filter, category: null });

  // The page goes away when the student signs out, and the items and the draft with it.
  useEffect(() => {
    void loadListings();
    return () => {
      clearListings();
      clearNewListing();
      clearHidden();
    };
  }, []);

  const refresh = () => {
    setRefreshing(true);
    void loadListings().then(() => setRefreshing(false));
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 6 }]}>
      <View style={styles.top}>
        <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1} style={styles.title}>
          Marketplace
        </Text>
        <TopButton icon="search" label="Find an item" onPress={() => router.navigate('/find-item')} />
        <TopButton icon="chat" label="Messages" onPress={() => router.navigate('/market-chats')} />
        <TopButton icon="profile" label="My listings" onPress={() => router.navigate('/my-listings')} />
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip
            label="All"
            on={filter.category === null}
            onPress={() => filter.category !== null && filterListings({ ...filter, category: null })}
          />
          {CATEGORIES.map((category) => (
            <Chip
              key={category}
              label={category}
              on={filter.category === category}
              onPress={() => filter.category !== category && filterListings({ ...filter, category })}
            />
          ))}
        </ScrollView>
      </View>
      {searched && (
        <View style={styles.filter}>
          <Text numberOfLines={2} style={styles.filterText}>
            {filterParts(filter).join(' · ')}
          </Text>
          <Button
            small
            kind="secondary"
            label="Clear"
            spoken="Clear filters"
            onPress={() => filterListings(NO_FILTER)}
          />
        </View>
      )}
      <FlatList
        data={items}
        numColumns={2}
        keyExtractor={({ listingId }) => `${listingId}`}
        renderItem={({ item }) => <Tile item={item} onPress={() => router.navigate(`/listing/${item.listingId}`)} />}
        // Photos load when their item does, so keep little beyond the screen.
        initialNumToRender={4}
        windowSize={3}
        contentInsetAdjustmentBehavior="never"
        columnWrapperStyle={styles.columns}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 160 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.blue]} />
        }
        onEndReachedThreshold={0.6}
        onEndReached={() => void moreListings()}
        ListHeaderComponent={
          refreshFailed ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.notUpdated}>
              Items didn’t update. Check your connection.
            </Text>
          ) : undefined
        }
        ListEmptyComponent={<NoItems />}
        ListFooterComponent={<More />}
      />
      {/* This SafeAreaView knows about the native tab bar. Android already ends the screen above it. */}
      {status === 'ready' && (
        <SafeAreaView edges={{ bottom: !android }} pointerEvents="box-none" style={styles.float}>
          <Pressable
            accessibilityRole="button"
            android_ripple={{ color: colors.soft }}
            onPress={() => router.navigate('/new-listing')}
            style={({ pressed }) => [styles.sell, pressed && !android && styles.pressed]}>
            <Icon name="add" size={24} color={android ? 'heading' : 'white'} />
            <Text style={styles.sellText}>Sell</Text>
          </Pressable>
        </SafeAreaView>
      )}
    </View>
  );
}

function TopButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <View style={!android && styles.raised}>
      <RoundButton icon={icon} label={label} plain={android} onPress={onPress} />
    </View>
  );
}

function Tile({ item, onPress }: { item: ListingItem; onPress: () => void }) {
  const styles = useStyles();
  const { title, price, thumbnail, mine } = item;
  // Set, so an odd one at the end is as wide as the others.
  const width = (useWindowDimensions().width - 2 * SIDE - GAP) / 2;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${priceText(price)}${mine ? ', your listing' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}>
      <ItemPhoto path={thumbnail} />
      <Text numberOfLines={1} style={styles.name}>
        <Text style={styles.price}>{priceText(price)}</Text>
        {` · ${title}`}
      </Text>
    </Pressable>
  );
}

function NoItems() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const { status, filter, next } = useBrowse();
  if (status === 'loading')
    return <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.accent} style={styles.loading} />;
  // What was here is hidden, and there are more to come.
  if (next) return null;
  return (
    <View style={styles.message}>
      {status === 'failed' ? (
        <Message emoji="market" heading="Items didn’t load" body="Check your connection. The map still works offline.">
          <Button label="Try again" onPress={() => filterListings(filter)} />
        </Message>
      ) : isFiltered(filter) ? (
        <Message emoji={isOnlyCategory(filter) ? 'market' : 'noMatch'} heading={noMatchText(filter)}>
          <Button label="Clear filters" onPress={() => filterListings(NO_FILTER)} />
        </Message>
      ) : (
        <Message emoji="market" heading="Nothing here yet" body="Sell the first item.">
          <Button label="Sell" icon="add" onPress={() => router.navigate('/new-listing')} />
        </Message>
      )}
    </View>
  );
}

function More() {
  const colors = useColors();
  const styles = useStyles();
  const { more } = useBrowse();
  if (more === 'loading') return <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} style={styles.more} />;
  if (more === 'idle') return null;
  return (
    <View style={styles.moreFailed}>
      <Text accessibilityRole="alert" style={styles.moreText}>
        More items didn’t load.
      </Text>
      <Button label="Try again" kind="secondary" onPress={() => void moreListings(true)} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  top: {
    paddingLeft: 20,
    paddingRight: android ? 8 : 16,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: android ? 0 : 8,
  },
  title: {
    flex: 1,
    fontSize: android ? 36 : 30,
    fontWeight: android ? '600' : '700',
    color: colors.text,
  },
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  filter: { paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  filterText: { flex: 1, fontSize: 15, lineHeight: 20, color: colors.text },
  notUpdated: { paddingBottom: 12, paddingHorizontal: 20, fontSize: 15, color: colors.errorText },
  columns: { gap: GAP, paddingHorizontal: SIDE, paddingBottom: 12 },
  pressed: { opacity: 0.7 },
  name: { paddingTop: 8, paddingHorizontal: 8, fontSize: android ? 16 : 15, color: colors.text },
  price: { fontWeight: '700' },
  loading: { marginTop: 80 },
  message: { paddingHorizontal: 18 },
  more: { marginVertical: 24 },
  moreFailed: { paddingVertical: 20, paddingHorizontal: 16, gap: 12 },
  moreText: { fontSize: 15, textAlign: 'center', color: colors.textSecondary },
  float: { position: 'absolute', right: 0, bottom: 0, paddingRight: 16, paddingBottom: 16 },
  sell: {
    minHeight: android ? 64 : 54,
    paddingLeft: android ? 22 : 17,
    paddingRight: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: android ? 11 : 7,
    borderRadius: android ? 20 : 27,
    overflow: android ? 'hidden' : undefined,
    backgroundColor: android ? colors.tint : colors.blue,
    boxShadow: '0 4px 14px rgba(6, 31, 51, 0.28)',
  },
  sellText: { fontSize: android ? 18 : 17, fontWeight: '600', color: android ? colors.heading : colors.white },
}));
