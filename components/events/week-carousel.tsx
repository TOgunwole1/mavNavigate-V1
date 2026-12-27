import { useState } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';

import { EventCard } from '@/components/events/event-card';
import { makeStyles } from '@/hooks/useColors';
import type { Event } from '@/lib/events';

const SIDE = Platform.select({ android: 20, default: 18 });
const GAP = 12;
/** How much narrower a card is than the page, so the next one's edge shows. */
const PEEK = 24;
const WIDEST = 360;

/** The week's events as large cards, one at a time. It moves only when it's swiped. */
export function WeekCarousel({ events, now }: { events: Event[]; now: number }) {
  const styles = useStyles();
  const { width: screenWidth } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const page = screenWidth - 2 * SIDE;
  const several = events.length > 1;
  const width = several ? Math.min(page - PEEK, WIDEST) : page;
  const last = events.length - 1;
  const shown = Math.min(index, last);

  return (
    <>
      <ScrollView
        horizontal
        scrollEnabled={several}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        disableIntervalMomentum
        snapToInterval={width + GAP}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
          // A wide screen reaches the end before the last card is at the left.
          const atEnd = contentOffset.x >= contentSize.width - layoutMeasurement.width - 4;
          const next = atEnd ? last : Math.round(contentOffset.x / (width + GAP));
          setIndex(Math.max(0, Math.min(next, last)));
        }}
        style={styles.row}
        contentContainerStyle={styles.cards}>
        {events.map((event) => (
          <EventCard key={event.id} event={event} now={now} width={width} />
        ))}
      </ScrollView>
      {several && (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.dots}>
          {events.map((event, position) => (
            <View key={event.id} style={[styles.dot, position === shown && styles.dotOn]} />
          ))}
        </View>
      )}
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  // Cards slide to the edges of the screen.
  row: { marginHorizontal: -SIDE },
  cards: { gap: GAP, paddingHorizontal: SIDE },
  dots: { marginTop: 12, flexDirection: 'row', justifyContent: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.disabled },
  dotOn: { width: 20, backgroundColor: colors.eventText },
}));
