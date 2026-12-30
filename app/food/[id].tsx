import { useLocalSearchParams, useRouter } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HoursNotice } from '@/components/food/hours-notice';
import { Message } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { BUILDINGS } from '@/lib/buildings';
import { foodStatus, hoursApply, weekHours } from '@/lib/food';
import { FOOD_PLACES, FOOD_TERM } from '@/lib/food-places';
import { selectBuilding } from '@/lib/map-selection';
import { planTrip } from '@/lib/trip';

const android = Platform.OS === 'android';

/** One place to eat: where it is, its hours, and Directions. */
export default function FoodScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const place = FOOD_PLACES.find((item) => item.id === id);
  const building = BUILDINGS.find((item) => item.name === place?.building);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/grubs'));

  const top = (
    <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 16 }}>
      <RoundButton icon="back" label="Back" plain={android} onPress={back} />
    </View>
  );

  if (!place || !building) {
    return (
      <View style={styles.screen}>
        {top}
        <Message emoji="noMatch" heading="Place not found" />
      </View>
    );
  }

  const known = hoursApply(FOOD_TERM, now);
  const status = foodStatus(place, FOOD_TERM, now);

  const showOnMap = () => {
    selectBuilding({ id: building.id, center: true });
    router.dismissTo('/map');
    router.navigate('/building');
  };
  const directions = () => {
    planTrip(building.id);
    router.dismissTo('/map');
    router.navigate('/directions');
  };

  return (
    <View style={styles.screen}>
      {top}
      <ScrollView
        style={styles.scroll}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.content}>
        <View>
          <Text accessibilityRole="header" style={styles.title}>
            {place.name}
          </Text>
          <Text style={styles.food}>{place.food}</Text>
          {known && (
            <Text style={[styles.status, status.state === 'open' && styles.open]}>
              {status.text}
            </Text>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[place.building, place.spot].filter(Boolean).join(', ')}
          accessibilityHint="Shows it on the map"
          android_ripple={{ color: colors.soft }}
          onPress={showOnMap}
          style={[styles.card, styles.where]}>
          <Icon name="place" size={20} color="accent" />
          <View style={styles.whereText}>
            <Text style={styles.main}>{place.building}</Text>
            {place.spot && <Text style={styles.detail}>{place.spot}</Text>}
          </View>
          <Icon name="open" size={18} color="accent" />
        </Pressable>

        {place.hours ? (
          <View style={styles.hours}>
            <Text accessibilityRole="header" style={styles.heading}>
              {FOOD_TERM.name} hours
            </Text>
            {!known && <HoursNotice />}
            <View style={styles.card}>
              {weekHours(place.hours).map(({ label, times }, index) => (
                <View key={label} accessible style={[styles.day, index > 0 && styles.line]}>
                  <Text style={styles.dayName}>{label}</Text>
                  <Text style={styles.times}>{times.join('\n')}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.hours}>
            <Text accessibilityRole="header" style={styles.heading}>
              Hours
            </Text>
            <Text style={styles.detail}>Not listed. Check before you go.</Text>
          </View>
        )}
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <Button label="Directions" icon="myPosition" onPress={directions} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  scroll: { flex: 1 },
  content: { paddingTop: 14, paddingBottom: 24, paddingHorizontal: 20, gap: 20 },
  title: {
    fontSize: 28,
    lineHeight: 33,
    fontWeight: android ? '600' : '800',
    color: colors.heading,
  },
  food: { marginTop: 4, fontSize: 17, color: colors.textSecondary },
  status: { marginTop: 8, fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  open: { color: colors.clearText },
  card: { borderRadius: android ? 20 : 16, overflow: 'hidden', backgroundColor: colors.card },
  where: {
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  whereText: { flex: 1 },
  main: { fontSize: 16, fontWeight: '600', color: colors.text },
  detail: { fontSize: 14, color: colors.textSecondary },
  hours: { gap: 10 },
  heading: { fontSize: 18, fontWeight: android ? '600' : '700', color: colors.heading },
  day: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  dayName: { flexShrink: 1, fontSize: 16, color: colors.text },
  times: { flexShrink: 1, fontSize: 16, textAlign: 'right', color: colors.textSecondary },
  bottom: { paddingTop: 12, paddingHorizontal: 16 },
}));
