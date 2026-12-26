import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';

import { Crossings } from '@/components/pulse/crossings';
import {
  Closures,
  HighwayTraffic,
  RoadWorkList,
  ShuttleList,
  StudySpots,
  WeatherAlerts,
} from '@/components/pulse/lists';
import { Note, Row, Rows, Sheet, Unreachable } from '@/components/pulse/sheet';
import { makeStyles } from '@/hooks/useColors';
import { useConditions } from '@/hooks/usePulse';
import { BUILDINGS } from '@/lib/buildings';
import { selectBuilding } from '@/lib/map-selection';
import {
  quietFeeds,
  SPOT_BUILDINGS,
  studySummary,
  type Conditions,
  type StudySpot,
} from '@/lib/pulse';
import { showShuttle } from '@/lib/shuttle-on-map';

const LISTS = {
  closures: { title: 'Closed paths', subtitle: 'Reported by students and official feeds' },
  study: { title: 'Study spots', subtitle: 'Tap one for directions' },
  shuttles: { title: 'Shuttles', subtitle: 'Tap a route to see it on the map' },
  weather: { title: 'Weather alerts', subtitle: 'From the National Weather Service' },
  roadWork: { title: 'City road work', subtitle: 'From the City of Arlington' },
  traffic: { title: 'Highway traffic', subtitle: 'From TxDOT, for I-30, I-20 and SH-360' },
};
type List = keyof typeof LISTS;

/** The Right now sheet: what is happening on campus, and the lists behind each row. */
export default function RightNowScreen() {
  const styles = useStyles();
  const router = useRouter();
  /** The list to open with, when coming back to it. */
  const params = useLocalSearchParams<{ list?: List }>();
  const [list, setList] = useState<List | null>(params.list ?? null);
  const { status, data, now, retry } = useConditions();

  // On Android, Back leaves a list before it closes the sheet.
  useEffect(() => {
    if (!list) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setList(null);
      return true;
    });
    return () => back.remove();
  }, [list]);

  const openSpot = ({ slug }: StudySpot) => {
    const building = BUILDINGS.find(({ name }) => name === SPOT_BUILDINGS[slug]);
    if (!building) return;
    selectBuilding({ id: building.id, center: true });
    router.replace('/building');
  };

  const openPlace = (placeId: number) =>
    router.replace({ pathname: '/condition', params: { placeId, from: 'right-now' } });

  const close = () => router.back();
  const { title, subtitle } = list
    ? LISTS[list]
    : { title: 'Right now', subtitle: 'Reported by students and official feeds' };

  return (
    <Sheet title={title} subtitle={subtitle} onBack={list ? () => setList(null) : undefined} onClose={close}>
      {list === 'shuttles' ? (
        <ShuttleList
          onOpen={(route) => {
            void showShuttle(route);
            router.replace('/shuttle');
          }}
        />
      ) : !data ? (
        status === 'loading' ? (
          <Note>Checking…</Note>
        ) : (
          <>
            <Unreachable text="Live conditions can’t be reached" onRetry={retry} />
            <View style={styles.rows}>
              <Rows>
                <ShuttlesRow onPress={() => setList('shuttles')} />
              </Rows>
            </View>
          </>
        )
      ) : list === null ? (
        <Summary data={data} now={now} onOpen={setList} onPlace={openPlace} />
      ) : (
        <>
          {list === 'study' && <StudySpots spots={data.studySpots} now={now} onOpen={openSpot} />}
          {list === 'closures' && <Closures closures={data.closures} now={now} onOpen={openPlace} />}
          {list === 'weather' && <WeatherAlerts alerts={data.weatherAlerts?.items ?? []} />}
          {list === 'roadWork' && <RoadWorkList items={data.roadWork?.items ?? []} />}
          {list === 'traffic' && <HighwayTraffic items={data.highwayTraffic?.items ?? []} />}
        </>
      )}
    </Sheet>
  );
}

// Its count would need a second request, so the row only says what it opens.
const ShuttlesRow = ({ first = true, onPress }: { first?: boolean; onPress: () => void }) => (
  <Row
    first={first}
    icon={{ name: 'shuttle', circle: 'blue' }}
    title="MavMover shuttles"
    lines={['The routes running now']}
    onPress={onPress}
  />
);

type SummaryProps = { data: Conditions; now: number; onOpen: (list: List) => void; onPlace: (placeId: number) => void };

function Summary({ data, now, onOpen, onPlace }: SummaryProps) {
  const styles = useStyles();
  const { quiet, missing } = quietFeeds(data);
  const alerts = data.weatherAlerts?.items ?? [];
  const works = data.roadWork?.items ?? [];
  const incidents = data.highwayTraffic?.items ?? [];
  const { closures } = data;
  if (closures.length === 0) quiet.unshift('closures');
  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Rail crossings
      </Text>
      <Crossings crossings={data.crossings} onPress={onPlace} />
      <View style={styles.rows}>
        <Rows>
          {alerts.length > 0 && (
            <Row
              first
              icon={{ name: 'weatherAlert', circle: 'event' }}
              title={alerts.length === 1 ? alerts[0].event : `${alerts.length} weather alerts`}
              lines={['Official']}
              onPress={() => onOpen('weather')}
            />
          )}
          {closures.length > 0 && (
            <Row
              first={alerts.length === 0}
              icon={{ name: 'closedPath', circle: 'orange', on: 'onBright' }}
              title={closures.length === 1 ? `${closures[0].name} closed` : `${closures.length} closures`}
              lines={[closures.length === 1 ? closureLine(closures[0].source) : closures.map(({ name }) => name).join(', ')]}
              onPress={() => onOpen('closures')}
            />
          )}
          <Row
            first={alerts.length === 0 && closures.length === 0}
            icon={{ name: 'studySpot', circle: 'studySpot' }}
            title="Study spots"
            lines={[studySummary(data.studySpots, now)]}
            onPress={() => onOpen('study')}
          />
          <ShuttlesRow first={false} onPress={() => onOpen('shuttles')} />
          {works.length > 0 && (
            <Row
              icon={{ name: 'closedPath', circle: 'orange', on: 'onBright' }}
              title="City road work"
              lines={[`${works.length} ${works.length === 1 ? 'place' : 'places'} · Official`]}
              onPress={() => onOpen('roadWork')}
            />
          )}
          {incidents.length > 0 && (
            <Row
              icon={{ name: 'car', circle: 'blue' }}
              title="Highway traffic"
              lines={[`${incidents.length} ${incidents.length === 1 ? 'incident' : 'incidents'} · Official`]}
              onPress={() => onOpen('traffic')}
            />
          )}
        </Rows>
      </View>
      {quiet.length > 0 && <Note>Nothing to report: {quiet.join(', ')}</Note>}
      {missing.length > 0 && <Note>Can’t be reached: {missing.join(', ')}</Note>}
    </>
  );
}

const closureLine = (source: string) => (source === 'students' ? 'Reported by students' : 'Official');

const useStyles = makeStyles((colors) => ({
  heading: { marginLeft: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  rows: { marginTop: 14 },
}));
