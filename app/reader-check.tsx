import { getDocumentAsync } from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { FormPage } from '@/components/form-page';
import { Row, Rows } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { BUILDINGS } from '@/lib/buildings';
import { choosePhotos } from '@/lib/photos';
import { canReadSchedule, readSchedule } from '@/lib/read-schedule';
import { missingFrom, type ClassPlace, type FoundClass } from '@/lib/schedule';

type State =
  | { kind: 'nothing' }
  | { kind: 'reading' }
  | { kind: 'read'; classes: FoundClass[]; ms: number }
  | { kind: 'failed'; code: string };

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

const placeText = (place: ClassPlace) =>
  place.kind === 'building'
    ? `${BUILDINGS[place.building].name}, room ${place.room ?? 'not found'}`
    : place.kind === 'unread'
      ? `Building not read${place.seen ? `: ${place.seen}` : ''}`
      : place.kind;

const codeOf = (error: unknown) =>
  error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : 'unknown';

const choosePdf = async () => {
  const { assets } = await getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  return assets?.[0]?.uri;
};
const chooseScreenshot = async () => (await choosePhotos(1)).at(0);

/** Development only: tries the schedule reader. Remove it once the real import screens exist. */
export default function ReaderCheckScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const [state, setState] = useState<State>({ kind: 'nothing' });
  const reading = state.kind === 'reading';

  const read = async (choose: () => Promise<string | undefined>) => {
    try {
      const uri = await choose();
      if (!uri) return;
      setState({ kind: 'reading' });
      const start = Date.now();
      const classes = await readSchedule(uri);
      setState({ kind: 'read', classes, ms: Date.now() - start });
    } catch (error) {
      setState({ kind: 'failed', code: codeOf(error) });
    }
  };

  return (
    <FormPage
      title="Schedule reader test"
      intro="Development builds only. Nothing is saved."
      leave="back"
      onLeave={() => router.back()}>
      {canReadSchedule ? (
        <View style={styles.buttons}>
          <Button label="Choose a screenshot" disabled={reading} onPress={() => void read(chooseScreenshot)} />
          <Button label="Choose a PDF" kind="secondary" disabled={reading} onPress={() => void read(choosePdf)} />
        </View>
      ) : (
        <Text style={styles.text}>The reader isn’t in this app. It needs a native build, not Expo Go or a browser.</Text>
      )}
      {reading && <ActivityIndicator accessibilityLabel="Reading" size="large" color={colors.accent} />}
      {state.kind === 'failed' && <Text style={styles.text}>Failed: {state.code}</Text>}
      {state.kind === 'read' && (
        <>
          <Text style={styles.text}>
            Classes found: {state.classes.length}, in {state.ms} ms
          </Text>
          {state.classes.length > 0 && (
            <Rows>
              {state.classes.map((one, index) => {
                const missing = missingFrom(one);
                return (
                  <Row
                    key={index}
                    first={index === 0}
                    title={one.course}
                    lines={[
                      `${one.days.map((day) => DAYS[day]).join(', ') || 'No days'}, ${
                        one.time ? `${clock(one.time.start)} to ${clock(one.time.end)}` : 'no time'
                      }`,
                      placeText(one.place),
                      ...(missing.length > 0 ? [`Would ask for: ${missing.join(', ')}`] : []),
                    ]}
                  />
                );
              })}
            </Rows>
          )}
        </>
      )}
    </FormPage>
  );
}

const useStyles = makeStyles((colors) => ({
  buttons: { gap: 10 },
  text: { color: colors.text, fontSize: 16, lineHeight: 22, marginVertical: 14 },
}));
