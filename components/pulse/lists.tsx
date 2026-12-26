import { Text, View } from 'react-native';

import { Note, Row, Rows, Unreachable } from '@/components/pulse/sheet';
import { type ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useShuttles } from '@/hooks/usePulse';
import {
  closureText,
  dayText,
  noShuttlesText,
  shuttleRows,
  spotText,
  untilText,
  type Closure,
  type HighwayIncident,
  type RoadWork,
  type SpotLook,
  type StudySpot,
  type WeatherAlert,
} from '@/lib/pulse';
import type { ShuttleRoute } from '@/lib/shuttles';

const CHIPS: Partial<Record<SpotLook, ColorName>> = {
  seats: 'clearSoft',
  open: 'clearSoft',
  busy: 'orangeSoft',
};

type StudyProps = { spots: StudySpot[]; now: number; onOpen: (spot: StudySpot) => void };

export function StudySpots({ spots, now, onOpen }: StudyProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Rows>
      {spots.map((spot, index) => {
        const { look, chip, lines } = spotText(spot, now);
        const color = CHIPS[look];
        return (
          <Row
            key={spot.placeId}
            first={index === 0}
            title={spot.name}
            lines={lines}
            onPress={() => onOpen(spot)}
            end={
              <Text style={[styles.chip, color ? { backgroundColor: colors[color], color: colors.onBright } : styles.plain]}>
                {chip}
              </Text>
            }
          />
        );
      })}
    </Rows>
  );
}

export function ShuttleList({ onOpen }: { onOpen: (route: ShuttleRoute) => void }) {
  const styles = useStyles();
  const { status, data, retry } = useShuttles();
  if (!data) {
    if (status === 'loading') return <Note>Checking…</Note>;
    return <Unreachable text="Shuttles can’t be reached" onRetry={retry} />;
  }
  const rows = shuttleRows(data);
  if (rows.length === 0) return <Note>{noShuttlesText(data)}</Note>;
  return (
    <Rows>
      {rows.map(({ id, name, color, detail, time }, index) => (
        <Row
          key={id}
          first={index === 0}
          title={name}
          lines={[detail]}
          onPress={() => onOpen({ id, name, color })}
          start={<View style={[styles.route, { backgroundColor: color }]} />}
          end={time && <Text style={styles.time}>{time}</Text>}
        />
      ))}
    </Rows>
  );
}

type ClosuresProps = { closures: Closure[]; now: number; onOpen: (placeId: number) => void };

export function Closures({ closures, now, onOpen }: ClosuresProps) {
  return (
    <Rows>
      {closures.map((closure, index) => (
        <Row
          key={closure.placeId}
          first={index === 0}
          title={closure.name}
          lines={[closureText(closure, now)]}
          arrow
          onPress={() => onOpen(closure.placeId)}
        />
      ))}
    </Rows>
  );
}

export function WeatherAlerts({ alerts }: { alerts: WeatherAlert[] }) {
  const styles = useStyles();
  return (
    <Rows>
      {alerts.map(({ id, event, endsAt, headline, description, instruction }, index) => (
        <Row
          key={id}
          first={index === 0}
          title={event}
          lines={[endsAt ? `Official · ${untilText(endsAt)}` : 'Official']}>
          {/* What to do, in full and in the Weather Service's own words. */}
          <Text style={styles.words}>{instruction ?? headline ?? description}</Text>
        </Row>
      ))}
    </Rows>
  );
}

export function RoadWorkList({ items }: { items: RoadWork[] }) {
  return (
    <Rows>
      {items.map(({ id, description, streets, until }, index) => (
        <Row
          key={id}
          first={index === 0}
          // The city sometimes maps a permit to the wrong street, so its own words come first.
          title={description || streets.join(', ')}
          lines={[`Official · until ${dayText(until)}`]}
        />
      ))}
    </Rows>
  );
}

export function HighwayTraffic({ items }: { items: HighwayIncident[] }) {
  return (
    <Rows>
      {items.map(({ id, kind, road, at, direction, laneBlocked }, index) => (
        <Row
          key={id}
          first={index === 0}
          title={[road, direction, at && `at ${at}`].filter(Boolean).join(' ')}
          lines={[`${kind}${laneBlocked ? ', lane blocked' : ''} · Official`]}
        />
      ))}
    </Rows>
  );
}

const useStyles = makeStyles((colors) => ({
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    overflow: 'hidden',
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  plain: { paddingHorizontal: 0, color: colors.textSecondary },
  route: { width: 14, height: 40, borderRadius: 7 },
  time: { fontSize: 17, fontWeight: '700', color: colors.text },
  words: { marginTop: 6, fontSize: 15, lineHeight: 21, color: colors.text },
}));
