import { Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FoodRow } from '@/components/food/food-row';
import { HoursNotice } from '@/components/food/hours-notice';
import { makeStyles, PageColors } from '@/hooks/useColors';
import { useMinute } from '@/hooks/useMinute';
import { foodStatus, groupFood, hoursApply } from '@/lib/food';
import { FOOD_PLACES, FOOD_TERM } from '@/lib/food-places';

const android = Platform.OS === 'android';

/** Where to eat on campus. Deals come later, once vendors have approved some. */
export default function GrubsScreen() {
  return (
    <PageColors>
      <Grubs />
    </PageColors>
  );
}

function Grubs() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const now = useMinute();
  const known = hoursApply(FOOD_TERM, now);
  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 100 },
      ]}>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          Grubs
        </Text>
        <Text style={styles.subtitle}>Food on campus</Text>
      </View>
      {!known && <HoursNotice />}
      {groupFood(FOOD_PLACES, FOOD_TERM, now).map((group) => (
        <View key={group.title}>
          <Text accessibilityRole="header" style={styles.heading}>
            {group.title}
          </Text>
          <View style={styles.card}>
            {group.places.map((place, index) => (
              <FoodRow
                key={place.id}
                place={place}
                status={known ? foodStatus(place, FOOD_TERM, now) : null}
                showBuilding={known}
                first={index === 0}
              />
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  content: { paddingHorizontal: android ? 20 : 18, gap: 22 },
  title: {
    fontSize: android ? 34 : 32,
    fontWeight: android ? '600' : '700',
    color: colors.text,
  },
  subtitle: { marginTop: 4, fontSize: 17, color: colors.textSecondary },
  heading: {
    marginBottom: 8,
    fontSize: 20,
    fontWeight: android ? '600' : '700',
    color: colors.heading,
  },
  card: { borderRadius: android ? 20 : 16, overflow: 'hidden', backgroundColor: colors.card },
}));
