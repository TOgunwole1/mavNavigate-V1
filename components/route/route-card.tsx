import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RoundButton } from '@/components/ui/round-button';
import { Colors } from '@/constants/theme';
import { BUILDINGS } from '@/lib/buildings';
import { selectBuilding } from '@/lib/map-selection';
import { milesText } from '@/lib/campus-coordinates';
import { showShuttle } from '@/lib/shuttle-on-map';
import type { Trip } from '@/lib/trip';

export const buildingName = (id: number) =>
  BUILDINGS[id].generic ? 'This building' : BUILDINGS[id].name;

/** Where the route starts and ends, over the map. Either can be changed. */
export function RouteCard({ trip }: { trip: Trip }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { from, to } = trip;
  const back = () => {
    if (typeof to !== 'number') {
      void showShuttle(to.shuttle);
      router.replace('/shuttle');
      return;
    }
    selectBuilding({ id: to, center: false });
    router.replace({ pathname: '/building', params: { mode: trip.mode } });
  };
  return (
    <View style={[styles.card, { top: insets.top + 7 }]}>
      <RoundButton icon="back" label="Back" plain onPress={back} />
      <View style={styles.places}>
        <Place
          label="From"
          name={from?.kind === 'building' ? buildingName(from.id) : 'My location'}
          detail={
            from?.kind === 'here' && from.metersAway > 0
              ? `${milesText(from.metersAway)} away`
              : undefined
          }
          onPress={() => router.navigate('/start')}
        />
        <View style={styles.line} />
        <Place label="To" name={typeof to === 'number' ? buildingName(to) : to.name} onPress={() => router.navigate('/search')} />
      </View>
    </View>
  );
}

type PlaceProps = { label: string; name: string; detail?: string; onPress: () => void };

function Place({ label, name, detail, onPress }: PlaceProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, name, detail].filter(Boolean).join(' ')}
      accessibilityHint="Changes it"
      onPress={onPress}
      style={styles.place}>
      <Text style={styles.label}>{label}</Text>
      <Text numberOfLines={1} style={styles.name}>
        {name}
      </Text>
      {detail && <Text style={styles.detail}>{detail}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 12,
    right: 12,
    paddingVertical: 4,
    paddingLeft: 6,
    paddingRight: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 28,
    backgroundColor: Colors.white,
    boxShadow: Platform.select({
      android: '0 2px 6px rgba(6, 31, 51, 0.2)',
      default: '0 10px 30px rgba(6, 31, 51, 0.2)',
    }),
  },
  places: { flex: 1 },
  place: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8 },
  line: { height: 1, backgroundColor: Colors.line },
  label: { minWidth: 42, fontSize: 16, color: Colors.textSecondary },
  detail: { flex: 1, fontSize: 14, color: Colors.textSecondary },
  name: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: Colors.text },
});
