import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModeButtons } from '@/components/route/mode-buttons';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles } from '@/hooks/useColors';
import { BUILDINGS } from '@/lib/buildings';
import { useSelection } from '@/lib/map-selection';
import { planTrip } from '@/lib/trip';

const TYPES: Record<string, string> = {
  academic: 'Academic building',
  admin: 'Administration building',
  athletic: 'Athletics',
  dining: 'Dining',
  garage: 'Parking garage',
  monument: 'Monument',
  recreation: 'Recreation',
  residential: 'Housing',
  retail: 'Shop',
  student: 'Student center',
  utility: 'Utility building',
  venue: 'Venue',
};

/** The model still shows the old building. */
const UNDER_CONSTRUCTION = 'University Center';

const ios = Platform.OS === 'ios';

/** The sheet for the building chosen on the map or in search. */
export default function BuildingScreen() {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const selection = useSelection();
  // Keep showing the last building while the sheet slides away.
  const [lastId, setLastId] = useState(selection?.id);
  if (selection && selection.id !== lastId) setLastId(selection.id);

  const building = lastId === undefined ? undefined : BUILDINGS[lastId];
  if (!building) return null;

  const floors = `${building.floors} ${building.floors === 1 ? 'floor' : 'floors'}`;
  const facts = [
    building.generic ? undefined : TYPES[building.type],
    building.abbr,
    ios ? undefined : floors,
  ].filter(Boolean);

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.top}>
        <View style={styles.names}>
          <Text accessibilityRole="header" style={styles.name}>
            {building.generic ? 'This building has no known name' : building.name}
          </Text>
          {facts.length > 0 && <Text style={styles.facts}>{facts.join(' · ')}</Text>}
        </View>
        <RoundButton icon="close" label="Close" plain={!ios} onPress={() => router.back()} />
      </View>
      <ModeButtons
        selected="walk"
        onPress={(mode) => {
          planTrip(building.id, mode);
          router.replace('/directions');
        }}
      />
      {building.name === UNDER_CONSTRUCTION && (
        <View style={styles.notice}>
          <View style={styles.noticeIcon}>
            <Icon name="closedPath" size={22} color="onBright" />
          </View>
          <View style={styles.names}>
            <Text style={styles.noticeTitle}>Under construction</Text>
            <Text style={styles.noticeText}>The map still shows the old building.</Text>
          </View>
        </View>
      )}
      {ios && (
        <View accessible accessibilityLabel={floors} style={styles.box}>
          <Text style={styles.boxLabel}>Floors</Text>
          <Text style={styles.boxValue}>{building.floors}</Text>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  sheet: { paddingTop: 28, paddingHorizontal: 20, gap: 16 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  names: { flex: 1 },
  name: {
    fontSize: Platform.select({ android: 30, default: 26 }),
    fontWeight: Platform.select({ android: '600', default: '700' }),
    color: colors.text,
  },
  facts: { marginTop: 4, fontSize: 15, color: colors.textSecondary },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    backgroundColor: colors.card,
  },
  noticeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.orange,
  },
  noticeTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  noticeText: { fontSize: 14, color: colors.textSecondary },
  box: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: colors.card,
  },
  boxLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  boxValue: { marginTop: 2, fontSize: 17, fontWeight: '700', color: colors.text },
}));
