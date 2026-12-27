import { Link, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventPhoto } from '@/components/events/event-photo';
import { EventRow, SavedRow } from '@/components/events/event-row';
import { WeekCarousel } from '@/components/events/week-carousel';
import { Message, MessageScreen } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { NightColors } from '@/constants/theme';
import { makeStyles, PageColors, useColors } from '@/hooks/useColors';
import { useEvents, type Event } from '@/hooks/useEvents';
import { useFavorites } from '@/hooks/useFavorites';
import { useMinute } from '@/hooks/useMinute';
import { byDay, chipEvents, thisWeek, type Chip } from '@/lib/events';

const android = Platform.OS === 'android';

const CHIPS: { chip: Chip; label: string }[] = [
  { chip: 'all', label: 'All' },
  { chip: 'today', label: 'Today' },
  { chip: 'saved', label: 'Saved' },
  { chip: 'weekend', label: 'This weekend' },
  { chip: 'inPerson', label: 'In person' },
];

/** What a chip shows when nothing matches it. */
const NOTHING: Record<Chip, { heading: string; body?: string }> = {
  all: { heading: 'No events found' },
  today: { heading: 'Nothing else today' },
  saved: {
    heading: 'No saved events',
    body: 'Tap the heart on an event to keep it here.',
  },
  weekend: { heading: 'Nothing this weekend' },
  inPerson: { heading: 'No events on campus' },
};

export default function OnCampusScreen() {
  return (
    <PageColors>
      <OnCampus />
    </PageColors>
  );
}

function OnCampus() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const input = useRef<TextInputInstance>(null);
  const { status, events, retry, refresh, refreshing, refreshFailed } = useEvents();
  const [chip, setChip] = useState<Chip>('all');
  const { isFavorite } = useFavorites();
  const now = useMinute();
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
        title="On Campus"
        icon="event"
        heading="Events didn’t load"
        body="Check your connection. The map still works offline.">
        <Button label="Try again" onPress={retry} />
        <Button label="Open the map" kind="secondary" onPress={() => router.navigate('/map')} />
      </MessageScreen>
    );
  }

  const savedCount = chipEvents(events, 'saved', isFavorite, now).length;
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
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          progressViewOffset={insets.top}
          tintColor={colors.accent}
          colors={[colors.blue]}
        />
      }
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 100,
      }}>
      {!searching && (
        <Text accessibilityRole="header" style={styles.title}>
          On Campus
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
            accessibilityLabel="Search events or places"
            autoCorrect={false}
            keyboardAppearance={colors === NightColors ? 'dark' : 'light'}
            placeholder="Search events or places"
            placeholderTextColor={colors.textSecondary}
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

      {!searching && <Chips chip={chip} count={savedCount} onPick={setChip} />}

      {refreshFailed && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.notUpdated}>
          Events didn’t update. Check your connection.
        </Text>
      )}

      {status === 'loading' ? (
        <ActivityIndicator
          accessibilityLabel="Loading"
          size="large"
          color={colors.accent}
          style={styles.loading}
        />
      ) : searching ? (
        <Results events={results} onClear={() => setText('')} />
      ) : (
        <Events events={events} chip={chip} now={now} />
      )}
    </ScrollView>
  );
}

type ChipsProps = { chip: Chip; count: number; onPick: (chip: Chip) => void };

function Chips({ chip, count, onPick }: ChipsProps) {
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filters}
      style={styles.chipRow}>
      {CHIPS.map(({ chip: name, label }) => {
        const selected = name === chip;
        const saved = name === 'saved';
        return (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityLabel={saved ? `Saved, ${count}` : label}
            accessibilityState={{ selected }}
            onPress={() => onPick(name)}
            style={[styles.filter, selected && styles.filterSelected]}>
            {saved && <Icon name="like" size={16} color={selected ? 'white' : 'eventText'} filled />}
            <Text style={[styles.filterText, selected && styles.filterTextSelected]}>
              {saved && count > 0 ? `${label} ${count}` : label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Events({ events, chip, now }: { events: Event[]; chip: Chip; now: number }) {
  const styles = useStyles();
  const { isFavorite } = useFavorites();
  const shown = chipEvents(events, chip, isFavorite, now);

  if (shown.length === 0) {
    const { heading, body } = NOTHING[chip];
    return (
      <View style={styles.nothing}>
        <Message icon={chip === 'saved' ? 'like' : 'event'} heading={heading} body={body} />
      </View>
    );
  }

  if (chip === 'saved') {
    return (
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>
          Saved
        </Text>
        <View style={styles.savedRows}>
          {shown.map((event) => (
            <SavedRow key={event.id} event={event} now={now} />
          ))}
        </View>
      </View>
    );
  }

  const week = chip === 'all' ? thisWeek(shown, now) : [];

  return (
    <>
      {week.length > 0 && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.heading}>
            Happening this week
          </Text>
          <WeekCarousel events={week} now={now} />
        </View>
      )}
      {byDay(shown, now).map((day) => (
        <View key={day.title} style={styles.section}>
          <Text accessibilityRole="header" style={styles.heading}>
            {day.title}
          </Text>
          {day.events.map((event, index) => (
            <EventRow key={event.id} event={event} now={now} first={index === 0} />
          ))}
        </View>
      ))}
    </>
  );
}

function Results({ events, onClear }: { events: Event[]; onClear: () => void }) {
  const colors = useColors();
  const styles = useStyles();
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
              android_ripple={{ color: colors.soft }}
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

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.page },
  screenNoMatch: { backgroundColor: colors.screen },
  title: {
    marginBottom: 14,
    marginHorizontal: android ? 20 : 18,
    fontSize: android ? 34 : 32,
    fontWeight: android ? '600' : '700',
    color: colors.text,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
  },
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
    borderColor: colors.line,
    backgroundColor: android ? colors.fill : colors.page,
  },
  fieldSearching: { paddingLeft: 16, paddingRight: 4 },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    fontSize: 17,
    color: colors.text,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: android ? colors.disabled : colors.line,
  },
  clear: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: { marginTop: 14 },
  filters: { gap: android ? 8 : 10, paddingHorizontal: 16 },
  filter: {
    minHeight: android ? 48 : 44,
    paddingHorizontal: 19,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: android ? 14 : 22,
    backgroundColor: android ? colors.tint : colors.fill,
  },
  filterSelected: {
    borderRadius: 24,
    backgroundColor: colors.chosen,
  },
  filterText: { fontSize: 15, fontWeight: '600', color: colors.heading },
  filterTextSelected: { color: colors.white },
  notUpdated: {
    marginTop: 14,
    marginHorizontal: android ? 20 : 18,
    fontSize: 14,
    color: colors.textSecondary,
  },
  loading: { marginTop: 80 },
  section: { marginTop: 22, marginHorizontal: android ? 20 : 18 },
  heading: {
    marginBottom: 8,
    fontSize: 20,
    fontWeight: android ? '600' : '700',
    color: colors.heading,
  },
  savedRows: { gap: 10 },
  nothing: { paddingHorizontal: android ? 20 : 18 },
  noMatch: { paddingHorizontal: android ? 20 : 18 },
  results: { marginTop: 16, marginHorizontal: 16 },
  resultsTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    margin: 4,
    marginBottom: 8,
  },
  resultsTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  resultsCount: { fontSize: 14, color: colors.textSecondary },
  rows: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.fill,
  },
  row: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  thumbnail: { width: 76, height: 76, borderRadius: 18, overflow: 'hidden' },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  rowDetail: { fontSize: 14, color: colors.textSecondary },
}));
