import { Link } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { PhotoTint } from '@/components/events/photo-tint';
import { Icon } from '@/components/ui/icon';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useFavorites } from '@/hooks/useFavorites';
import { dayHeading, rowTime, type Event } from '@/lib/events';

const android = Platform.OS === 'android';
const TOUCH = android ? 48 : 44;

const where = (event: Event) => (event.online ? 'Online' : event.place);

/** A row in a day's list: the time, the event, and a heart to save it. */
export function EventRow({ event, now, first }: { event: Event; now: number; first: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const { isFavorite, toggleFavorite } = useFavorites();
  const saved = isFavorite(event.id);
  const time = rowTime(event, now);
  return (
    <View style={[styles.row, !first && styles.line]}>
      <Link href={`/event/${event.id}`} asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[event.title, time, where(event)].filter(Boolean).join(', ')}
          android_ripple={{ color: colors.soft }}
          style={styles.open}>
          <Text style={styles.time}>{time}</Text>
          <View style={styles.text}>
            <Text style={styles.title}>{event.title}</Text>
            {where(event) !== '' && (
              <View style={styles.place}>
                {event.online && <Icon name="public" size={14} color="textSecondary" />}
                <Text numberOfLines={1} style={styles.placeText}>
                  {where(event)}
                </Text>
              </View>
            )}
          </View>
        </Pressable>
      </Link>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Save ${event.title}`}
        accessibilityState={{ selected: saved }}
        onPress={() => void toggleFavorite(event.id)}
        style={styles.save}>
        <Icon name="like" size={22} color={saved ? 'eventText' : 'textSecondary'} filled={saved} />
      </Pressable>
    </View>
  );
}

/** A saved event: tinted with its photo's colors, and opened by a tap anywhere on it. */
export function SavedRow({ event, now }: { event: Event; now: number }) {
  const styles = useStyles();
  const when = [dayHeading(event, now), rowTime(event, now)].filter(Boolean).join(', ');
  return (
    <Link href={`/event/${event.id}`} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[event.title, when, where(event)].filter(Boolean).join(', ')}
        style={styles.saved}>
        <PhotoTint uri={event.image} />
        <View style={styles.text}>
          <Text style={styles.savedWhen}>{when}</Text>
          <Text style={styles.title}>{event.title}</Text>
          {where(event) !== '' && (
            <Text numberOfLines={1} style={styles.savedPlace}>
              {where(event)}
            </Text>
          )}
        </View>
        <Icon name="open" size={18} color="text" />
      </Pressable>
    </Link>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  line: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  open: {
    flex: 1,
    minHeight: 60,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  time: { width: 64, fontSize: 14, fontWeight: '700', color: colors.eventText },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  place: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  placeText: { flexShrink: 1, fontSize: 14, color: colors.textSecondary },
  save: {
    width: TOUCH,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saved: {
    minHeight: 76,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: android ? 20 : 16,
    overflow: 'hidden',
  },
  savedWhen: { fontSize: 13, fontWeight: '700', color: colors.eventText },
  savedPlace: { fontSize: 14, color: colors.text },
}));
