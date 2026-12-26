import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Note, Row, Rows, Sheet } from '@/components/pulse/sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { type ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import { answersFor, STATUSES, thanksText, type PlaceType, type ReportPlace } from '@/lib/reports';
import { sendReport } from '@/lib/send-report';

const ios = Platform.OS === 'ios';

const LOOKS: Record<PlaceType, { icon: IconName; box: ColorName; on: ColorName }> = {
  crossing: { icon: 'crossing', box: 'danger', on: 'white' },
  closure: { icon: 'closedPath', box: 'orange', on: 'onBright' },
  parking: { icon: 'car', box: 'blue', on: 'white' },
  study: { icon: 'studySpot', box: 'orangeSoft', on: 'onBright' },
};

type Props = {
  place: ReportPlace;
  onBack?: () => void;
  onClose: () => void;
  /** Opens the building of a study spot. */
  onOpen?: () => void;
  onSent: (thanks: string) => void;
};

/** What is known about a place, and the two answers a student can send. */
export function Question({ place, onBack, onClose, onOpen, onSent }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const { id, type, title, state, detail, official } = place;
  const [sending, setSending] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const { icon, box, on } = LOOKS[type];
  const [problem, none] = answersFor(place);

  const send = async (status: string) => {
    if (sending) return;
    setSending(status);
    setRefused(null);
    const refusal = await sendReport(id, status);
    setSending(null);
    if (refusal) setRefused(refusal);
    else onSent(thanksText(type, status));
  };

  const answer = (status: string, label: string, name: IconName, back: ColorName, color: ColorName) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: sending === status, disabled: sending !== null }}
      disabled={sending !== null}
      onPress={() => void send(status)}
      android_ripple={{ color: colors.white }}
      style={({ pressed }) => [
        styles.answer,
        { backgroundColor: colors[back] },
        ((ios && pressed) || (sending !== null && sending !== status)) && styles.dim,
      ]}>
      {sending === status ? (
        <ActivityIndicator color={colors[color]} />
      ) : (
        <Icon name={name} size={28} color={color} filled />
      )}
      <Text style={[styles.answerText, { color: colors[color] }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Sheet
      title={title}
      subtitle={type === 'crossing' ? state : undefined}
      onBack={onBack}
      onClose={onClose}>
      {type !== 'crossing' && (
        <Rows>
          <Row
            first
            icon={{ name: official ? 'public' : 'social', circle: 'tint', on: 'heading' }}
            title={state}
            lines={detail?.split('\n')}
            onPress={onOpen}
          />
        </Rows>
      )}
      {official ? (
        <Note>This closure is official, so it can’t be reported on.</Note>
      ) : (
        <>
          <Text
            accessibilityRole="header"
            style={[styles.heading, type !== 'crossing' && styles.apart]}>
            What do you see?
          </Text>
          <View style={styles.answers}>
            {answer(STATUSES[type][0], problem, icon, box, on)}
            {answer(STATUSES[type][1], none, 'clear', 'clearSoft', 'onBright')}
          </View>
          {refused && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.refused}>
              {refused}
            </Text>
          )}
          <Note>Your responses are anonymous.</Note>
        </>
      )}
    </Sheet>
  );
}

/** Said after a report was accepted. */
export function Thanks({ text, onClose }: { text: string; onClose: () => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.thanks, { paddingBottom: insets.bottom + 18 }]}>
      <View style={styles.done}>
        <Icon name="clear" size={46} color="clear" filled />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        Thanks, report sent
      </Text>
      <Text style={styles.body}>{text}</Text>
      <View style={styles.button}>
        <Button label="Back to the map" onPress={onClose} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  heading: { marginLeft: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  apart: { marginTop: 18 },
  answers: { flexDirection: 'row', gap: 8 },
  answer: {
    flex: 1,
    minHeight: 92,
    paddingHorizontal: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 24,
    overflow: 'hidden',
  },
  answerText: { fontSize: 17, fontWeight: '600', textAlign: 'center' },
  dim: { opacity: 0.6 },
  refused: { marginTop: 14, fontSize: 15, textAlign: 'center', color: colors.errorText },
  thanks: { paddingTop: 36, paddingHorizontal: 16, alignItems: 'center' },
  done: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.clearSoft,
  },
  title: {
    marginTop: 16,
    marginBottom: 6,
    fontSize: ios ? 26 : 28,
    fontWeight: ios ? '700' : '600',
    textAlign: 'center',
    color: colors.text,
  },
  body: {
    paddingHorizontal: 10,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  button: { marginTop: 20, alignSelf: 'stretch' },
}));
