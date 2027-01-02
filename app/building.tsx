import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModeButtons } from '@/components/route/mode-buttons';
import { Row, Rows } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { ClassNumber } from '@/components/schedule/class-number';
import { makeStyles } from '@/hooks/useColors';
import { useSchedule } from '@/hooks/useSchedule';
import { BUILDINGS } from '@/lib/buildings';
import { DAY_NAMES, dayStops, timesText } from '@/lib/my-schedule';
import { useSelection } from '@/lib/map-selection';
import type { TravelMode } from '@/lib/routes';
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
  // Set when coming back from directions, where the way of travel can't be changed.
  const params = useLocalSearchParams<{ mode?: TravelMode }>();
  const [mode, setMode] = useState<TravelMode | null>(params.mode ?? null);
  if (selection && selection.id !== lastId) {
    setLastId(selection.id);
    setMode(null);
  }

  const { classes, on, day, today } = useSchedule();
  const classesHere = (on && dayStops(classes, day).find((stop) => stop.building === lastId)?.classes) || [];

  const building = lastId === undefined ? undefined : BUILDINGS[lastId];
  if (!building) return null;

  const facts = [building.generic ? undefined : TYPES[building.type], building.abbr].filter(Boolean);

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
      {classesHere.length > 0 && (
        <Rows>
          {classesHere.map(({ id, number, course, color, time, room }, index) => (
            <Row
              key={id}
              first={index === 0}
              start={<ClassNumber number={number} color={color} />}
              title={course}
              lines={[
                `${day === today ? 'Today' : DAY_NAMES[day]}, ${timesText(time)}${room ? ` · Room ${room}` : ''}`,
              ]}
            />
          ))}
        </Rows>
      )}
      <ModeButtons selected={mode} onPress={setMode} />
      {mode && (
        <Button
          label="Directions"
          icon="myPosition"
          onPress={() => {
            planTrip(building.id, mode);
            router.replace('/directions');
          }}
        />
      )}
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
}));
