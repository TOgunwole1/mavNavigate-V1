import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventPhoto } from '@/components/events/event-photo';
import { Message } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { RoundButton } from '@/components/ui/round-button';
import { Colors } from '@/constants/theme';
import { useEvent, type Event } from '@/hooks/useEvents';
import { useFavorites } from '@/hooks/useFavorites';
import { BUILDINGS } from '@/lib/buildings';
import { buildingInPlace } from '@/lib/event-building';
import { placeSearchUrl } from '@/lib/routes';
import { planTrip } from '@/lib/trip';

const android = Platform.OS === 'android';
const BUTTON = android ? 48 : 44;

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { found, retry } = useEvent(Number(id));
  const back = () => (router.canGoBack() ? router.back() : router.replace('/on-campus'));

  if (found.status === 'ready') return <EventPage event={found.event} onBack={back} />;

  return (
    <View style={[styles.plain, { paddingTop: insets.top + 4 }]}>
      <RoundButton icon="back" label="Back" plain={android} onPress={back} />
      {found.status === 'loading' && (
        <ActivityIndicator
          accessibilityLabel="Loading"
          size="large"
          color={Colors.blue}
          style={styles.loading}
        />
      )}
      {found.status === 'missing' && <Message icon="event" heading="Event not found" />}
      {found.status === 'failed' && (
        <Message icon="event" heading="Events didn’t load" body="Check your connection.">
          <Button label="Try again" onPress={retry} />
        </Message>
      )}
    </View>
  );
}

function EventPage({ event, onBack }: { event: Event; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { isFavorite, toggleFavorite } = useFavorites();
  const saved = isFavorite(event.id);
  const [photoHeight, setPhotoHeight] = useState(Infinity);
  const [pastPhoto, setPastPhoto] = useState(false);
  const router = useRouter();
  const directions = (place: string) => {
    const building = buildingInPlace(place, BUILDINGS);
    if (building) {
      planTrip(building.id);
      router.dismissTo('/map');
      router.navigate('/directions');
      return;
    }
    // Not on the campus map, so look it up in the phone's own map app.
    void Linking.openURL(placeSearchUrl(android ? 'google' : 'apple', place)).catch(() => {});
  };
  const topHeight = insets.top + BUTTON + 12;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) =>
          setPastPhoto(nativeEvent.contentOffset.y > photoHeight - topHeight)
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
        {/* Grows with the title, so a long one never reaches the buttons. */}
        <View style={{ minHeight: height * 0.45, paddingTop: insets.top + 72 }}>
          <View
            style={styles.photo}
            onLayout={({ nativeEvent }) => setPhotoHeight(nativeEvent.layout.height)}>
            <EventPhoto uri={event.image} />
          </View>
          <View style={styles.plate}>
            <Text accessibilityRole="header" style={styles.title}>
              {event.title}
            </Text>
            {event.place !== '' && (
              <View style={styles.place}>
                <Icon name="place" size={16} color="line" />
                <Text style={styles.placeText}>{event.place}</Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.about}>
          <Text accessibilityRole="header" style={styles.heading}>
            About Event
          </Text>
          <View style={styles.facts}>
            {event.time !== '' && <Fact icon="time" text={event.time} />}
            {event.price !== null && <Fact icon="price" text={event.price} />}
          </View>
          {event.description !== '' && <Text style={styles.description}>{event.description}</Text>}
        </View>
      </ScrollView>
      {/* Keeps the text from running under the clock and the buttons. */}
      {pastPhoto && <View style={[styles.topBar, { height: topHeight }]} />}
      <View pointerEvents="box-none" style={[styles.top, { top: insets.top + 4 }]}>
        <OnPhoto icon="back" label="Back" onPress={onBack} />
        <OnPhoto
          icon="save"
          label="Save event"
          selected={saved}
          onPress={() => void toggleFavorite(event.id)}
        />
      </View>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        {event.place !== '' && (
          <Button label="Directions" icon="myPosition" onPress={() => directions(event.place)} />
        )}
      </View>
    </View>
  );
}

type OnPhotoProps = { icon: IconName; label: string; selected?: boolean; onPress: () => void };

function OnPhoto({ icon, label, selected, onPress }: OnPhotoProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={styles.onPhoto}>
      <Icon name={icon} size={24} color="white" filled={selected} />
    </Pressable>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={20} color="textSecondary" />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

const background = android ? Colors.screen : Colors.white;

const styles = StyleSheet.create({
  plain: { flex: 1, paddingHorizontal: 16, backgroundColor: Colors.screen },
  loading: { marginTop: 80 },
  screen: { flex: 1, backgroundColor: background },
  photo: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 40, overflow: 'hidden' },
  plate: {
    marginTop: 'auto',
    marginHorizontal: 20,
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: android ? 28 : 26,
    backgroundColor: 'rgba(6, 31, 51, 0.95)',
    boxShadow: '0 6px 16px rgba(6, 31, 51, 0.3)',
  },
  title: { fontSize: 25, lineHeight: 30, fontWeight: '700', color: Colors.white },
  place: { marginTop: 7, flexDirection: 'row', alignItems: 'center', gap: 5 },
  placeText: { flex: 1, fontSize: 15, color: Colors.line },
  about: { paddingTop: 26, paddingHorizontal: 20 },
  heading: { fontSize: 21, fontWeight: android ? '600' : '700', color: Colors.text },
  facts: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fact: {
    minHeight: 40,
    maxWidth: '100%',
    paddingVertical: 8,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: Colors.surface,
  },
  factText: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: Colors.text },
  description: { marginTop: 16, fontSize: 16, lineHeight: 25, color: Colors.textSecondary },
  topBar: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: background },
  top: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  onPhoto: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6, 31, 51, 0.55)',
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    backgroundColor: background,
  },
});
