import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Grabber } from '@/components/ui/grabber';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { toCoordinate } from '@/lib/campus-coordinates';
import { useMyPosition } from '@/lib/my-position';
import { distanceText, progressAt, turnOf, type Step } from '@/lib/routes';
import { answerFor, useTrip } from '@/lib/trip';

const ios = Platform.OS === 'ios';
const TURN_ICONS: Record<ReturnType<typeof turnOf>, IconName> = {
  left: 'turnLeft',
  right: 'turnRight',
  straight: 'straight',
};

/** Every step of the route, in words. On the way, the one being followed is marked. */
export default function StepsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const trip = useTrip();
  // The map follows the phone. This only reads what it found.
  const position = useMyPosition(false);

  const answer = trip ? answerFor(trip) : undefined;
  const route = answer?.status === 'ready' ? answer.route : null;
  const followed = route && trip?.going && trip.from?.kind === 'here' && position.status === 'on';
  const now = followed ? progressAt(route, toCoordinate(position.ground)).step : null;

  return (
    <View collapsable={false} style={[styles.screen, { paddingTop: ios ? 24 : insets.top + 8 }]}>
      <Grabber />
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.title}>
          Steps
        </Text>
        <RoundButton icon="close" label="Close" plain={!ios} onPress={() => router.back()} />
      </View>
      {route ? (
        <FlatList
          data={route.steps}
          keyExtractor={(_, index) => String(index)}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          renderItem={({ item, index }) => (
            <StepRow
              step={item}
              now={item === now}
              first={index === 0}
              last={index === route.steps.length - 1}
            />
          )}
          ListFooterComponent={<Text style={styles.credit}>{route.credit}</Text>}
        />
      ) : answer?.status === 'failed' ? (
        // The directions sheet under this one says why, and what can be done.
        <Text style={styles.body}>We can’t draw this route right now</Text>
      ) : (
        <ActivityIndicator accessibilityLabel="Loading the route" color={colors.blue} />
      )}
    </View>
  );
}

type RowProps = { step: Step; now: boolean; first: boolean; last: boolean };

function StepRow({ step, now, first, last }: RowProps) {
  const styles = useStyles();
  const facts = [now && 'Now', step.meters > 0 && distanceText(step.meters)].filter(Boolean).join(' · ');
  return (
    <View
      accessible
      accessibilityState={{ selected: now }}
      style={[styles.row, first && styles.first, last && styles.last, now && styles.now]}>
      <Icon name={last ? 'place' : TURN_ICONS[turnOf(step)]} size={26} color="heading" />
      <View style={styles.words}>
        <Text style={styles.text}>{step.text}</Text>
        {step.stairs && <Text style={styles.stairs}>Stairs</Text>}
        {facts !== '' && <Text style={[styles.facts, now && styles.factsNow]}>{facts}</Text>}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14, marginLeft: 4 },
  title: { flex: 1, fontSize: 26, fontWeight: ios ? '700' : '600', color: colors.text },
  body: { marginLeft: 4, fontSize: 16, color: colors.textSecondary },
  row: {
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    backgroundColor: colors.card,
  },
  first: { borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  last: { borderBottomLeftRadius: 22, borderBottomRightRadius: 22, borderBottomWidth: 0 },
  now: { backgroundColor: colors.tint },
  words: { flex: 1 },
  text: { fontSize: 16, lineHeight: 22, color: colors.text },
  stairs: { marginTop: 2, fontSize: 15, fontWeight: '700', color: colors.dangerText },
  facts: { marginTop: 2, fontSize: 14, color: colors.textSecondary },
  factsNow: { fontWeight: '600', color: colors.text },
  credit: { marginTop: 14, fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
}));
