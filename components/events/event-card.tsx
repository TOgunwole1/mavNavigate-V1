import { Link } from 'expo-router';
import { Platform, Pressable, Text, View } from 'react-native';

import { EventPhoto } from '@/components/events/event-photo';
import { Icon } from '@/components/ui/icon';
import { makeStyles } from '@/hooks/useColors';
import { useFavorites } from '@/hooks/useFavorites';
import { dayHeading, rowTime, startsText, type Event } from '@/lib/events';

const android = Platform.OS === 'android';
const TOUCH = android ? 48 : 44;

/** "Today, 2:00 PM at University Center". */
function whenAndWhere(event: Event, now: number) {
  const when = [dayHeading(event, now), rowTime(event, now)].filter(Boolean).join(', ');
  if (event.online) return `${when}, online`;
  return event.placeName ? `${when} at ${event.placeName}` : when;
}

/** A large card in "Happening this week". */
export function EventCard({ event, now, width }: { event: Event; now: number; width: number }) {
  const styles = useStyles();
  const { isFavorite, toggleFavorite } = useFavorites();
  const saved = isFavorite(event.id);
  const starts = startsText(event, now);
  const detail = whenAndWhere(event, now);
  return (
    <View style={[styles.card, { width }]}>
      <Link href={`/event/${event.id}`} asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[event.title, starts, detail].filter(Boolean).join(', ')}>
          <View style={styles.photo}>
            <EventPhoto uri={event.image} />
            {starts && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{starts}</Text>
              </View>
            )}
          </View>
          <View style={styles.text}>
            <Text numberOfLines={2} style={styles.title}>
              {event.title}
            </Text>
            <Text numberOfLines={2} style={styles.detail}>
              {detail}
            </Text>
          </View>
        </Pressable>
      </Link>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Save ${event.title}`}
        accessibilityState={{ selected: saved }}
        onPress={() => void toggleFavorite(event.id)}
        style={styles.save}>
        <Icon name="like" size={20} color="eventText" filled={saved} />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    borderRadius: android ? 24 : 20,
    overflow: 'hidden',
    backgroundColor: colors.eventSoft,
  },
  photo: { height: 150, overflow: 'hidden' },
  badge: {
    position: 'absolute',
    left: 12,
    top: 12,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: colors.onPhoto,
  },
  badgeText: { fontSize: 13, fontWeight: '700', color: colors.eventText },
  text: {
    paddingTop: 12,
    paddingBottom: 14,
    paddingHorizontal: 14,
    gap: 4,
  },
  title: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '700',
    color: colors.text,
  },
  detail: { fontSize: 14, color: colors.text },
  save: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.onPhoto,
  },
}));
