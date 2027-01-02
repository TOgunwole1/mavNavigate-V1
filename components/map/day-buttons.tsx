import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import type { MySchedule } from '@/hooks/useSchedule';
import { BUILDINGS } from '@/lib/buildings';
import { daySpoken, daysShown, dayStops, dayText, shortDay } from '@/lib/my-schedule';

/** Chooses the day that My schedule shows. */
export function DayButtons({ schedule: { classes, day, chooseDay }, night }: { schedule: MySchedule; night: boolean }) {
  const text = dayText(classes, day);
  const allShown = dayStops(classes, day).length > 0 && !text.includes('on the map');
  return (
    <View style={styles.place}>
      {!allShown && (
        <Text maxFontSizeMultiplier={1.4} style={[styles.note, night && styles.nightNote]}>
          {text}
        </Text>
      )}
      <View accessibilityRole="tablist" accessibilityLabel="My schedule, day" style={[styles.bar, night && styles.nightBar]}>
        {daysShown(classes).map((one) => (
          <Pressable
            key={one}
            accessibilityRole="tab"
            accessibilityLabel={daySpoken(classes, one, (building) => BUILDINGS[building].name)}
            accessibilityState={{ selected: one === day }}
            onPress={() => {
              chooseDay(one);
              AccessibilityInfo.announceForAccessibility(dayText(classes, one));
            }}
            style={({ pressed }) => [styles.day, one === day && styles.chosen, pressed && styles.pressed]}>
            <Text
              maxFontSizeMultiplier={1.2}
              style={[styles.name, night && styles.nightName, one === day && styles.chosenName]}>
              {shortDay(one)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const shadow = '0 4px 16px rgba(6, 31, 51, 0.18)';

const styles = StyleSheet.create({
  place: { marginHorizontal: 15, gap: 8, alignItems: 'center' },
  note: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    overflow: 'hidden',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    color: Colors.text,
    backgroundColor: Colors.white,
  },
  nightNote: { color: Colors.surface, backgroundColor: Colors.nightControl },
  bar: {
    alignSelf: 'stretch',
    padding: 4,
    flexDirection: 'row',
    gap: 2,
    borderRadius: 26,
    backgroundColor: Colors.white,
    boxShadow: shadow,
  },
  nightBar: { backgroundColor: Colors.nightControl },
  day: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chosen: { backgroundColor: Colors.blue },
  pressed: { opacity: 0.6 },
  name: { fontSize: 15, fontWeight: '600', color: Colors.heading },
  nightName: { color: Colors.surface },
  chosenName: { color: Colors.white },
});
