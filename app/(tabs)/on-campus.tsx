import { Link, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventPhoto } from '@/components/events/event-photo';
import { Message, MessageScreen } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { Colors } from '@/constants/theme';
import { useEvents, type Event } from '@/hooks/useEvents';
import { useFavorites } from '@/hooks/useFavorites';

const FILTERS = ['Most Viewed', 'Nearby', 'Latest'];
const android = Platform.OS === 'android';
const CARD_GAP = android ? 12 : 20;

export default function OnCampusScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const input = useRef<TextInputInstance>(null);
  const { status, events, retry } = useEvents();
  const [filter, setFilter] = useState(FILTERS[0]);
  const [searching, setSearching] = useState(false);
  const [text, setText] = useState('');

  const stopSearching = () => {
    input.current?.blur();
    setText('');
    setSearching(false);
  };

  useEffect(() => {
    if (!searching) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setText('');
      setSearching(false);
      return true;
    });
    return () => back.remove();
  }, [searching]);

  if (status === 'failed') {
    return (
      <MessageScreen
        title="Weekly Events"
        icon="event"
        heading="Events didn’t load"
        body="Check your connection. The map still works offline.">
        <Button label="Try again" onPress={retry} />
        <Button label="Open the map" kind="secondary" onPress={() => router.navigate('/map')} />
      </MessageScreen>
    );
  }

  const query = text.trim().toLowerCase();
  const results = events.filter(({ title, place }) =>
    `${title}\n${place}`.toLowerCase().includes(query)
  );

  const noMatch = searching && status === 'ready' && results.length === 0;

  return (
    <ScrollView
      style={[styles.screen, noMatch && styles.screenNoMatch]}
      contentInsetAdjustmentBehavior="never"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 100 }}>
      {!searching && (
        <Text accessibilityRole="header" style={styles.title}>
          Weekly Events
        </Text>
      )}
      <View style={styles.searchRow}>
        {searching && (
          <View style={!android && styles.back}>
            <RoundButton icon="back" label="Back" plain={android} onPress={stopSearching} />
          </View>
        )}
        <View style={[styles.field, searching && styles.fieldSearching]}>
          {searching && <Icon name="search" size={22} color="textSecondary" />}
          <TextInput
            ref={input}
            accessibilityLabel="Search events on campus"
            autoCorrect={false}
            placeholder="Search events on campus"
            placeholderTextColor={Colors.textSecondary}
            returnKeyType="search"
            style={styles.input}
            value={text}
            onChangeText={setText}
            onFocus={() => setSearching(true)}
          />
          {!searching && (
            <>
              <View style={styles.divider} />
              <Icon name="search" size={22} color="textSecondary" />
            </>
          )}
          {searching && text !== '' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clear}
              onPress={() => setText('')}>
              <Icon name="close" size={20} color="textSecondary" />
            </Pressable>
          )}
        </View>
      </View>

      {!searching && (
        <>
          <Text accessibilityRole="header" style={styles.trending}>
            Trending
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}>
            {FILTERS.map((name) => {
              const selected = name === filter;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setFilter(name)}
                  style={[styles.filter, selected && styles.filterSelected]}>
                  <Text style={[styles.filterText, selected && styles.filterTextSelected]}>
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      )}

      {status === 'loading' ? (
        <ActivityIndicator
          accessibilityLabel="Loading"
          size="large"
          color={Colors.blue}
          style={styles.loading}
        />
      ) : searching ? (
        <Results events={results} onClear={() => setText('')} />
      ) : events.length === 0 ? (
        <Message icon="event" heading="No events found" />
      ) : (
        <Cards events={events} />
      )}
    </ScrollView>
  );
}

function Cards({ events }: { events: Event[] }) {
  const { width: screenWidth } = useWindowDimensions();
  const { isFavorite, toggleFavorite } = useFavorites();
  // The next card always shows at the edge. On a tablet the cards stop growing.
  const width = Math.min(Math.round(screenWidth * 0.7), 320);

  return (
    <FlatList
      horizontal
      data={events}
      keyExtractor={(event) => String(event.id)}
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={width + CARD_GAP}
      initialNumToRender={3}
      windowSize={5}
      contentContainerStyle={styles.cards}
      renderItem={({ item }) => {
        const saved = isFavorite(item.id);
        return (
          <View style={[styles.card, { width, height: width * 1.5 }]}>
            <Link href={`/event/${item.id}`} asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={[item.title, item.place].filter(Boolean).join(', ')}
                style={StyleSheet.absoluteFill}>
                <EventPhoto uri={item.image} />
                <View style={styles.plate}>
                  <Text numberOfLines={2} style={styles.cardTitle}>
                    {item.title}
                  </Text>
                  {item.place !== '' && (
                    <View style={styles.place}>
                      <Icon name="place" size={15} color="line" />
                      <Text numberOfLines={1} style={styles.placeText}>
                        {item.place}
                      </Text>
                    </View>
                  )}
                </View>
              </Pressable>
            </Link>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Save ${item.title}`}
              accessibilityState={{ selected: saved }}
              onPress={() => void toggleFavorite(item.id)}
              style={styles.save}>
              <Icon name="like" size={22} color="white" filled={saved} />
            </Pressable>
          </View>
        );
      }}
    />
  );
}

function Results({ events, onClear }: { events: Event[]; onClear: () => void }) {
  if (events.length === 0) {
    return (
      <View style={styles.noMatch}>
        <Message icon="search" heading="No events found">
          <Button label="Clear search" onPress={onClear} />
        </Message>
      </View>
    );
  }
  return (
    <View style={styles.results}>
      <View style={styles.resultsTop}>
        <Text accessibilityRole="header" style={styles.resultsTitle}>
          Events
        </Text>
        <Text accessibilityLiveRegion="polite" style={styles.resultsCount}>
          {events.length} found
        </Text>
      </View>
      <View style={styles.rows}>
        {events.map((event, index) => (
          <Link key={event.id} href={`/event/${event.id}`} asChild>
            <Pressable
              accessibilityRole="button"
              android_ripple={{ color: Colors.soft }}
              style={StyleSheet.flatten([styles.row, index > 0 && styles.rowLine])}>
              <View style={styles.thumbnail}>
                <EventPhoto uri={event.image} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{event.title}</Text>
                <Text style={styles.rowDetail}>
                  {[event.time, event.place].filter(Boolean).join('\n')}
                </Text>
              </View>
              <Icon name="open" size={16} color="textSecondary" />
            </Pressable>
          </Link>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: android ? Colors.screen : Colors.white },
  screenNoMatch: { backgroundColor: Colors.screen },
  title: {
    marginBottom: 14,
    marginHorizontal: android ? 20 : 18,
    fontSize: android ? 34 : 32,
    fontWeight: android ? '600' : '700',
    color: Colors.text,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16 },
  // White on white, so its edge needs a shadow.
  back: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  field: {
    flex: 1,
    minHeight: android ? 56 : 50,
    paddingLeft: 18,
    paddingRight: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 28,
    borderWidth: android ? 0 : 1,
    borderColor: Colors.line,
    backgroundColor: android ? Colors.surface : Colors.white,
  },
  fieldSearching: { paddingLeft: 16, paddingRight: 4 },
  input: { flex: 1, minWidth: 0, paddingVertical: 10, fontSize: 17, color: Colors.text },
  divider: { width: 1, height: 24, backgroundColor: android ? Colors.disabled : Colors.line },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  trending: {
    marginTop: 20,
    marginBottom: 12,
    marginHorizontal: android ? 20 : 18,
    fontSize: 21,
    fontWeight: android ? '600' : '700',
    color: Colors.text,
  },
  filters: { gap: android ? 8 : 10, paddingHorizontal: 16 },
  filter: {
    minHeight: android ? 48 : 44,
    paddingHorizontal: 19,
    justifyContent: 'center',
    borderRadius: android ? 14 : 22,
    backgroundColor: android ? Colors.tint : Colors.surface,
  },
  filterSelected: { borderRadius: 24, backgroundColor: android ? Colors.blue : Colors.text },
  filterText: { fontSize: 15, fontWeight: '600', color: Colors.heading },
  filterTextSelected: { color: Colors.white },
  loading: { marginTop: 80 },
  cards: { gap: CARD_GAP, paddingHorizontal: 16, paddingTop: 18 },
  card: { borderRadius: android ? 28 : 24, overflow: 'hidden' },
  plate: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    paddingVertical: 13,
    paddingHorizontal: 15,
    borderRadius: 18,
    backgroundColor: 'rgba(6, 31, 51, 0.86)',
  },
  cardTitle: { fontSize: 19, lineHeight: 24, fontWeight: '700', color: Colors.white },
  place: { marginTop: 5, flexDirection: 'row', alignItems: 'center', gap: 5 },
  placeText: { flex: 1, fontSize: 14, color: Colors.line },
  save: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: android ? 48 : 44,
    height: android ? 48 : 44,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    // Dark enough for a white heart over a white photo.
    backgroundColor: 'rgba(6, 31, 51, 0.5)',
  },
  noMatch: { paddingHorizontal: android ? 20 : 18 },
  results: { marginTop: 16, marginHorizontal: 16 },
  resultsTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8, margin: 4, marginBottom: 8 },
  resultsTitle: { fontSize: 16, fontWeight: '700', color: Colors.text },
  resultsCount: { fontSize: 14, color: Colors.textSecondary },
  rows: { borderRadius: 22, overflow: 'hidden', backgroundColor: Colors.surface },
  row: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowLine: { borderTopWidth: 1, borderTopColor: Colors.line },
  thumbnail: { width: 76, height: 76, borderRadius: 18, overflow: 'hidden' },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: Colors.text },
  rowDetail: { fontSize: 14, color: Colors.textSecondary },
});
