import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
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
import { makeStyles, useColors } from '@/hooks/useColors';
import { useEvent, type Event } from '@/hooks/useEvents';
import { useFavorites } from '@/hooks/useFavorites';
import { useMinute } from '@/hooks/useMinute';
import { BUILDINGS } from '@/lib/buildings';
import { buildingInPlace } from '@/lib/event-building';
import { startsText, whenText } from '@/lib/events';
import { selectBuilding } from '@/lib/map-selection';
import { placeSearchUrl } from '@/lib/routes';
import { planTrip } from '@/lib/trip';

const android = Platform.OS === 'android';
const BUTTON = android ? 48 : 44;

export default function EventScreen() {
  const colors = useColors();
  const styles = useStyles();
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
          color={colors.accent}
          style={styles.loading}
        />
      )}
      {found.status === 'missing' && <Message emoji="noMatch" heading="Event not found" />}
      {found.status === 'failed' && (
        <Message emoji="event" heading="Events didn’t load" body="Check your connection.">
          <Button label="Try again" onPress={retry} />
        </Message>
      )}
    </View>
  );
}

function EventPage({ event, onBack }: { event: Event; onBack: () => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { isFavorite, toggleFavorite } = useFavorites();
  const saved = isFavorite(event.id);
  const [pastPhoto, setPastPhoto] = useState(false);
  const router = useRouter();
  const now = useMinute();
  const building = event.online ? null : buildingInPlace(event.place, BUILDINGS);
  const photoHeight = Math.max(240, Math.round(height * 0.32));
  const topHeight = insets.top + BUTTON + 12;

  const directions = () => {
    if (building) {
      planTrip(building.id);
      router.dismissTo('/map');
      router.navigate('/directions');
      return;
    }
    // Not on the campus map, so look it up in the phone's own map app.
    void Linking.openURL(placeSearchUrl(android ? 'google' : 'apple', event.place)).catch(() => {});
  };
  const showOnMap = (id: number) => {
    selectBuilding({ id, center: true });
    router.dismissTo('/map');
    router.navigate('/building');
  };
  const open = (url: string) => void Linking.openURL(url).catch(() => {});
  const share = () =>
    void Share.share(
      event.pageUrl
        ? { message: `${event.title}\n${event.pageUrl}`, url: event.pageUrl }
        : { message: event.title }
    ).catch(() => {});

  const when = whenText(event, now) || event.time;
  const starts = startsText(event, now);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) =>
          setPastPhoto(nativeEvent.contentOffset.y > photoHeight - topHeight)
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
        <View style={[styles.photo, { height: photoHeight }]}>
          <EventPhoto uri={event.image} />
        </View>
        <View style={styles.body}>
          {event.category && (
            <View style={styles.category}>
              <Text style={styles.categoryText}>{event.category}</Text>
            </View>
          )}
          <Text accessibilityRole="header" style={styles.title}>
            {event.title}
          </Text>

          <View style={styles.facts}>
            {/* Tucks the last line's divider under the card's edge. */}
            <View style={styles.factsInner}>
              {when !== '' && <Fact icon="time" text={when} detail={starts} />}
              {event.online ? (
                <Fact icon="public" text="Online" />
              ) : (
                event.placeName !== '' && (
                  <Fact
                    icon="place"
                    text={event.placeName}
                    detail={event.room || null}
                    onPress={building ? () => showOnMap(building.id) : undefined}
                  />
                )
              )}
              {event.price !== null && <Fact icon="price" text={event.price} />}
            </View>
          </View>

          {(event.calendarUrl || event.registerUrl) && (
            <View style={styles.links}>
              {event.calendarUrl && (
                <LinkButton
                  icon="event"
                  label="Add to calendar"
                  onPress={() => open(event.calendarUrl!)}
                />
              )}
              {event.registerUrl && (
                <LinkButton
                  icon="external"
                  label="Register"
                  onPress={() => open(event.registerUrl!)}
                />
              )}
            </View>
          )}

          {event.description !== '' && (
            <>
              <Text accessibilityRole="header" style={styles.heading}>
                About
              </Text>
              <Text style={styles.description}>{event.description}</Text>
            </>
          )}
        </View>
      </ScrollView>
      {/* Keeps the text from running under the clock and the buttons. */}
      {pastPhoto && <View style={[styles.topBar, { height: topHeight }]} />}
      <View pointerEvents="box-none" style={[styles.top, { top: insets.top + 4 }]}>
        <OnPhoto icon="back" label="Back" onPress={onBack} />
        <View style={styles.topRight}>
          <OnPhoto icon="share" label="Share" onPress={share} />
          <OnPhoto
            icon="like"
            label="Save event"
            selected={saved}
            onPress={() => void toggleFavorite(event.id)}
          />
        </View>
      </View>
      {!event.online && event.place !== '' && (
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
          <Button label="Directions" icon="myPosition" onPress={directions} />
        </View>
      )}
    </View>
  );
}

type OnPhotoProps = {
  icon: IconName;
  label: string;
  selected?: boolean;
  onPress: () => void;
};

function OnPhoto({ icon, label, selected, onPress }: OnPhotoProps) {
  const styles = useStyles();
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

type FactProps = {
  icon: IconName;
  text: string;
  detail?: string | null;
  onPress?: () => void;
};

/** One line of the facts card. With `onPress`, it shows the building on the map. */
function Fact({ icon, text, detail, onPress }: FactProps) {
  const colors = useColors();
  const styles = useStyles();
  const content = (
    <>
      <Icon name={icon} size={20} color="accent" />
      <View style={styles.factText}>
        <Text style={styles.factMain}>{text}</Text>
        {detail ? <Text style={styles.factDetail}>{detail}</Text> : null}
      </View>
      {onPress && <Icon name="open" size={18} color="accent" />}
    </>
  );
  if (!onPress) return <View style={styles.fact}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[text, detail].filter(Boolean).join(', ')}
      accessibilityHint="Shows it on the map"
      android_ripple={{ color: colors.soft }}
      onPress={onPress}
      style={styles.fact}>
      {content}
    </Pressable>
  );
}

function LinkButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={styles.linkButton}>
      <Icon name={icon} size={18} color="heading" />
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  plain: { flex: 1, paddingHorizontal: 16, backgroundColor: colors.screen },
  loading: { marginTop: 80 },
  screen: { flex: 1, backgroundColor: colors.page },
  photo: { overflow: 'hidden' },
  body: { paddingTop: 18, paddingHorizontal: 20, gap: 14 },
  category: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: colors.eventSoft,
  },
  categoryText: { fontSize: 13, fontWeight: '700', color: colors.eventText },
  title: {
    marginTop: -6,
    fontSize: 28,
    lineHeight: 33,
    fontWeight: android ? '600' : '800',
    color: colors.heading,
  },
  facts: {
    borderRadius: android ? 20 : 16,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  fact: {
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  factsInner: { marginBottom: -StyleSheet.hairlineWidth },
  factText: { flex: 1 },
  factMain: { fontSize: 16, fontWeight: '600', color: colors.text },
  factDetail: { fontSize: 14, color: colors.textSecondary },
  links: { flexDirection: 'row', gap: 10 },
  linkButton: {
    flex: 1,
    minHeight: BUTTON,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: colors.secondaryButton,
    overflow: 'hidden',
  },
  linkText: { fontSize: 15, fontWeight: '600', color: colors.heading },
  heading: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: android ? '600' : '700',
    color: colors.heading,
  },
  description: {
    marginTop: -8,
    fontSize: 16,
    lineHeight: 24,
    color: colors.textSecondary,
  },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    backgroundColor: colors.page,
  },
  top: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topRight: { flexDirection: 'row', gap: 10 },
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
    backgroundColor: colors.page,
  },
}));
