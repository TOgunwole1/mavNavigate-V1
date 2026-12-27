import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { Note, Sheet, Unreachable } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { useShuttles } from '@/hooks/usePulse';
import { hideShuttle, showShuttle, useShuttleOnMap } from '@/lib/shuttle-on-map';
import { shuttleSubtitle, stopRows, type StopRow } from '@/lib/shuttles';
import { planTrip } from '@/lib/trip';

/** One shuttle: its stops, while its line and buses show on the map above. */
export default function ShuttleScreen() {
  const styles = useStyles();
  const router = useRouter();
  const shown = useShuttleOnMap();
  const { status, data } = useShuttles();
  useEffect(() => hideShuttle, []);

  if (!shown) return null;
  const { route, line, failed } = shown;
  const rows = line ? stopRows(line.stops, data?.routes.find(({ id }) => id === route.id)) : [];
  // Where the next bus is going. Without a live bus there is no stop to send someone to.
  const next = rows[0]?.time ? rows[0].stop : null;

  return (
    <Sheet
      title={route.name}
      subtitle={
        data
          ? shuttleSubtitle(data, route.id)
          : status === 'loading'
            ? 'Checking…'
            : 'Live positions can’t be reached'
      }
      height={Settings.pulse.shuttleOnMap.listHeight}
      onBack={() => router.replace({ pathname: '/right-now', params: { list: 'shuttles' } })}
      onClose={() => router.back()}
      footer={
        next && (
          <Button
            label={`Walk to ${next.name}`}
            icon="walk"
            onPress={() => {
              const { name, latitude, longitude } = next;
              planTrip({ name, at: { latitude, longitude }, shuttle: route });
              router.replace('/directions');
            }}
          />
        )
      }>
      {failed ? (
        <Unreachable text="This route can’t be reached" onRetry={() => void showShuttle(route)} />
      ) : line ? (
        <View style={styles.stops}>
          {rows.map((row, index) => (
            <Stop key={`${index}-${row.stop.name}`} {...row} color={route.color} first={index === 0} last={index === rows.length - 1} />
          ))}
        </View>
      ) : (
        <Note>Checking…</Note>
      )}
    </Sheet>
  );
}

type StopProps = StopRow & { color: string; first: boolean; last: boolean };

function Stop({ stop, time, color, first, last }: StopProps) {
  const styles = useStyles();
  const rail = { backgroundColor: color };
  return (
    <View accessible style={styles.stop}>
      <View style={styles.track}>
        <View style={[styles.rail, !first && rail]} />
        <View style={[styles.rail, !last && rail]} />
        <View style={[styles.dot, { borderColor: color }]} />
      </View>
      <Text style={[styles.name, time !== undefined && styles.soon]}>{stop.name}</Text>
      {time && <Text style={styles.time}>{time}</Text>}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  stops: { paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.card },
  stop: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { width: 20, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  rail: { flex: 1, width: 4 },
  dot: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 5,
    backgroundColor: colors.white,
  },
  name: { flex: 1, paddingVertical: 8, fontSize: 16, color: colors.text },
  soon: { fontWeight: '600' },
  time: { fontSize: 16, fontWeight: '700', color: colors.text },
}));
