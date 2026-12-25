import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { Question, Thanks } from '@/components/pulse/question';
import { Crossings } from '@/components/pulse/crossings';
import { Note, Row, Rows, Sheet, Unreachable } from '@/components/pulse/sheet';
import { useConditions } from '@/hooks/usePulse';
import { BUILDINGS } from '@/lib/buildings';
import { selectBuilding } from '@/lib/map-selection';
import { SPOT_BUILDINGS } from '@/lib/pulse';
import { findPlace, reportPlaces, type PlaceType } from '@/lib/reports';

type Params = {
  /** The place, or only its type when the student still has to choose one. */
  placeId?: string;
  type?: PlaceType;
  /** Where Back goes. */
  from?: 'map' | 'report' | 'right-now';
};

const LISTS: Record<PlaceType, { title: string; subtitle: string }> = {
  crossing: { title: 'Rail crossings', subtitle: 'Tap the one you see' },
  closure: { title: 'Closed path', subtitle: 'Tap the closest place' },
  parking: { title: 'Parking lots', subtitle: 'Tap the one you see' },
  study: { title: 'Study spots', subtitle: 'Tap the one you see' },
};

/** One place, what is known about it, and two answers to "What do you see?". */
export default function ConditionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Params>();
  const { type, from } = params;
  const [chosen, setChosen] = useState<number | null>(params.placeId ? Number(params.placeId) : null);
  const [thanks, setThanks] = useState<string | null>(null);
  const { status, data, now, retry, refresh } = useConditions();

  const canChoose = params.placeId === undefined && type !== undefined;
  const onBack =
    thanks !== null
      ? undefined
      : canChoose && chosen !== null
        ? () => setChosen(null)
        : from === 'report'
          ? () => router.replace('/report')
          : from === 'right-now'
            ? () => router.replace('/right-now')
            : undefined;

  // On Android, Back leaves the question before it closes the sheet.
  const inList = canChoose && chosen !== null && thanks === null;
  useEffect(() => {
    if (!inList) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setChosen(null);
      return true;
    });
    return () => back.remove();
  }, [inList]);

  const close = () => router.back();
  if (thanks !== null) return <Thanks text={thanks} onClose={close} />;

  if (!data)
    return (
      <Sheet title={type ? LISTS[type].title : 'Right now'} onBack={onBack} onClose={close}>
        {status === 'loading' ? (
          <Note>Checking…</Note>
        ) : (
          <Unreachable text="Live conditions can’t be reached" onRetry={retry} />
        )}
      </Sheet>
    );

  const place = chosen === null ? null : findPlace(data, chosen, now);
  if (place) {
    const spot = data.studySpots.find(({ placeId }) => placeId === place.id);
    const building = spot && BUILDINGS.find(({ name }) => name === SPOT_BUILDINGS[spot.slug]);
    return (
      <Question
        key={place.id}
        place={place}
        onBack={onBack}
        onClose={close}
        onOpen={
          building &&
          (() => {
            selectBuilding({ id: building.id, center: true });
            router.replace('/building');
          })
        }
        onSent={(text) => {
          setThanks(text);
          void refresh();
        }}
      />
    );
  }

  if (!type)
    return (
      <Sheet title="Right now" onBack={onBack} onClose={close}>
        <Note>There’s nothing to report here any more.</Note>
      </Sheet>
    );

  return (
    <Sheet {...LISTS[type]} onBack={onBack} onClose={close}>
      {type === 'crossing' ? (
        <Crossings crossings={data.crossings} onPress={setChosen} />
      ) : (
        <Rows>
          {reportPlaces(data, type, now)
            .filter(({ official }) => !official)
            .map(({ id, title, state }, index) => (
              <Row
                key={id}
                first={index === 0}
                title={title}
                lines={[state]}
                arrow
                onPress={() => setChosen(id)}
              />
            ))}
        </Rows>
      )}
    </Sheet>
  );
}
