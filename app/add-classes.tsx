import { getDocumentAsync } from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import { Row, Rows, Sheet } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { addClasses } from '@/hooks/useSchedule';
import { startDraft } from '@/lib/class-draft';
import { choosePhotos } from '@/lib/photos';
import { canReadSchedule, readSchedule } from '@/lib/read-schedule';

type State = 'choosing' | 'reading' | 'nothing found' | 'locked' | 'unreadable';

const FAILED = {
  'nothing found': {
    title: 'No classes found',
    text: 'We couldn’t find classes in that file. Use a sharp screenshot that shows each class with its days, time and room.',
  },
  locked: {
    title: 'That PDF is locked',
    text: 'It needs a password to open. Save a copy without one, or use a screenshot.',
  },
  unreadable: {
    title: 'We couldn’t open that file',
    text: 'Use a screenshot or a PDF of your class schedule.',
  },
} as const;

const PRIVACY =
  'Your phone reads the schedule. We never get it, and the app doesn’t keep the file, your name or your student ID.';
/** Google's reader does this whatever the app does. The full terms must say it too. */
const GOOGLE = ' Google’s text reader tells Google how it’s used and on what phone, but never what it reads.';

const chooseScreenshot = async () => (await choosePhotos(1)).at(0);
const choosePdf = async () => {
  const { assets } = await getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  return assets?.[0]?.uri;
};

const isLocked = (error: unknown) => error instanceof Error && 'code' in error && error.code === 'file_locked';

/** Starts My schedule: from a screenshot, from a PDF, or by typing. */
export default function AddClassesScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useStyles();
  const [state, setState] = useState<State>('choosing');
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const read = async (choose: () => Promise<string | undefined>) => {
    try {
      const uri = await choose();
      if (!uri || !open.current) return;
      setState('reading');
      const found = await readSchedule(uri);
      // Closing the sheet meanwhile means the student changed their mind.
      if (!open.current) return;
      if (found.length === 0) {
        setState('nothing found');
        return;
      }
      await addClasses(found);
      router.replace('/classes');
    } catch (error) {
      setState(isLocked(error) ? 'locked' : 'unreadable');
    }
  };
  const type = () => {
    startDraft(null);
    router.replace('/class');
  };

  if (state === 'reading') {
    return (
      <Sheet title="Reading your schedule" onClose={() => router.back()}>
        <View style={styles.reading}>
          <ActivityIndicator accessibilityLabel="Reading your schedule" size="large" color={colors.accent} />
        </View>
      </Sheet>
    );
  }
  if (state !== 'choosing') {
    const { title, text } = FAILED[state];
    return (
      <Sheet
        title={title}
        onBack={() => setState('choosing')}
        onClose={() => router.back()}
        footer={
          <View style={styles.buttons}>
            <Button label="Choose another file" onPress={() => setState('choosing')} />
            <Button label="Type them in" kind="secondary" onPress={type} />
          </View>
        }>
        <Text accessibilityRole="alert" style={styles.failed}>
          {text}
        </Text>
      </Sheet>
    );
  }
  return (
    <Sheet title="Add your classes" onBack={() => router.replace('/layers')} onClose={() => router.back()}>
      <Rows>
        {canReadSchedule && (
          <>
            <Row
              first
              icon={{ name: 'photo', circle: 'tint', on: 'heading' }}
              title="Choose a screenshot"
              lines={['From your photos']}
              onPress={() => void read(chooseScreenshot)}
            />
            <Row
              icon={{ name: 'document', circle: 'tint', on: 'heading' }}
              title="Choose a PDF"
              lines={['From your files']}
              onPress={() => void read(choosePdf)}
            />
          </>
        )}
        <Row
          first={!canReadSchedule}
          icon={{ name: 'keyboard', circle: 'tint', on: 'heading' }}
          title="Type them in"
          lines={['One class at a time']}
          onPress={type}
        />
      </Rows>
      <Text style={styles.privacy}>
        {canReadSchedule
          ? `${PRIVACY}${Platform.OS === 'android' ? GOOGLE : ''}`
          : 'Your classes stay on your phone. We never get them.'}
      </Text>
      {__DEV__ && !canReadSchedule && (
        <Text style={styles.privacy}>Development: reading a file needs a native build, not Expo Go or a browser.</Text>
      )}
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  reading: { paddingVertical: 36 },
  buttons: { gap: 10 },
  failed: { marginHorizontal: 4, fontSize: 16, lineHeight: 23, color: colors.textSecondary },
  privacy: { marginTop: 16, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
}));
