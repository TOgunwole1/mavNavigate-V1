import { getForegroundPermissionsAsync } from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MODES } from '@/components/route/mode-buttons';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { useConditions } from '@/hooks/usePulse';
import { toCoordinate } from '@/lib/campus-coordinates';
import { showMyPosition, useMyPosition } from '@/lib/my-position';
import { clockText, distanceText, minutesText, outsideMapUrl } from '@/lib/routes';
import {
  answerFor,
  changeTrip,
  currentTrip,
  endTrip,
  loadRoute,
  placeOf,
  useTrip,
  type Trip,
} from '@/lib/trip';

const ios = Platform.OS === 'ios';

/** The sheet under the map: how long the picked way of travel takes, and Start. Back changes the way. */
export default function DirectionsScreen() {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const trip = useTrip();
  // The map follows the phone. This only reads what it found.
  const position = useMyPosition(false);

  const from = trip?.from;
  const to = trip?.to;
  const mode = trip?.mode;
  const stepFree = trip?.stepFree;
  const blocked = trip?.blocked;
  // The map under this sheet tells the trip which crossings are blocked. This only says if it couldn't.
  const unchecked = useConditions().status === 'unreachable';

  useEffect(() => {
    // Closing the sheet drops the plan, unless Start was pressed.
    return () => {
      if (!currentTrip()?.going) endTrip();
    };
  }, []);

  useEffect(() => {
    if (currentTrip()?.from) return;
    let closed = false;
    void getForegroundPermissionsAsync()
      .catch(() => null)
      .then((allowed) => {
        if (closed) return;
        if (allowed?.granted) showMyPosition();
        else router.navigate({ pathname: '/location', params: { route: '1' } });
      });
    return () => {
      closed = true;
    };
  }, [router]);

  useEffect(() => {
    if (from !== null || position.status !== 'on') return;
    const at = toCoordinate(position.ground);
    changeTrip({ from: { kind: 'here', at, metersAway: position.metersAway } });
  }, [from, position]);

  useEffect(() => {
    void loadRoute();
  }, [from, to, mode, stepFree, blocked]);

  if (!trip) return null;
  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
      <Content
        trip={trip}
        finding={position.status === 'finding'}
        failed={position.status === 'failed'}
        unchecked={unchecked}
        onSteps={() => router.navigate('/steps')}
        onStart={() => {
          changeTrip({ going: true });
          router.dismissTo('/map');
        }}
        onChooseStart={() => router.navigate('/start')}
        onClose={() => router.back()}
      />
    </View>
  );
}

type ContentProps = {
  trip: Trip;
  finding: boolean;
  failed: boolean;
  /** MavPulse couldn't be reached, so the route may use a blocked crossing. */
  unchecked: boolean;
  onSteps: () => void;
  onStart: () => void;
  onChooseStart: () => void;
  onClose: () => void;
};

function Content(props: ContentProps) {
  const { trip, finding, failed, unchecked, onSteps, onStart, onChooseStart, onClose } = props;
  const colors = useColors();
  const styles = useStyles();
  const answer = answerFor(trip);

  if (answer?.status === 'failed' && answer.reason === 'stairs') {
    return (
      <>
        <View style={styles.circle}>
          <Icon name="stepFree" size={32} color="onBright" />
        </View>
        <Heading
          title="No step-free route found"
          body="Every route we know to this place has stairs. We won’t send you up stairs without asking."
        />
        <Button label="Choose another start" onPress={onChooseStart} />
        <Button
          label="Show the route with stairs"
          kind="secondary"
          onPress={() => changeTrip({ stepFree: false })}
        />
      </>
    );
  }

  if (answer?.status === 'failed') {
    // Asking again can't help from outside the area the service covers.
    const outside = answer.reason === 'outside';
    const open = (app: 'apple' | 'google') => {
      const start = trip.from?.kind === 'building' ? placeOf(trip.from.id) : null;
      const url = outsideMapUrl(app, { mode: trip.mode, to: placeOf(trip.to), from: start });
      void Linking.openURL(url).catch(() => {});
    };
    return (
      <>
        <Heading
          title="We can’t draw this route right now"
          body={
            outside
              ? 'Open it in another app, or choose another start.'
              : 'Open it in another app, or try again.'
          }>
          <RoundButton icon="close" label="Close" plain={!ios} onPress={onClose} />
        </Heading>
        {Platform.OS !== 'android' && (
          <Button label="Open in Apple Maps" onPress={() => open('apple')} />
        )}
        <Button
          label="Open in Google Maps"
          kind={Platform.OS === 'android' ? 'primary' : 'secondary'}
          onPress={() => open('google')}
        />
        {outside ? (
          <Button label="Choose another start" kind="secondary" onPress={onChooseStart} />
        ) : (
          <Button label="Try again" kind="secondary" onPress={() => void loadRoute(true)} />
        )}
      </>
    );
  }

  const ready = answer?.status === 'ready' ? answer : null;
  const { label, icon } = MODES[trip.mode];

  return (
    <>
      <View accessible accessibilityLiveRegion="polite" style={styles.summary}>
        <View style={styles.mode}>
          <Icon name={icon} size={26} color="white" filled />
        </View>
        {ready ? (
          <View style={styles.words}>
            <Text style={styles.minutes}>
              {minutesText(ready.route.minutes)}{' '}
              <Text style={styles.facts}>{label.toLowerCase()}</Text>
            </Text>
            <Text style={styles.facts}>
              {distanceText(ready.route.meters)} · arrive{' '}
              {clockText(ready.askedAt + ready.route.minutes * 60_000)}
            </Text>
          </View>
        ) : trip.from || finding ? (
          <ActivityIndicator accessibilityLabel={`Loading the ${label.toLowerCase()} route`} color={colors.blue} />
        ) : (
          <Text style={[styles.words, styles.facts]}>
            {failed ? 'Your location didn’t load' : 'Choose a start building'}
          </Text>
        )}
      </View>
      {ready?.route.stairs && <Warning icon="closedPath" text="This route has stairs." />}
      {ready?.route.blockedCrossing && (
        <Warning icon="crossing" text="This route uses a blocked crossing." />
      )}
      {ready && unchecked && !ready.route.blockedCrossing && (
        <View accessible style={[styles.warning, styles.note]}>
          <Icon name="crossing" size={24} color="textSecondary" />
          <Text style={[styles.warningText, styles.noteText]}>Blocked crossings couldn’t be checked.</Text>
        </View>
      )}
      {ready && (
        <Pressable
          accessibilityRole="button"
          onPress={onSteps}
          android_ripple={{ color: colors.soft }}
          style={({ pressed }) => [styles.option, ios && pressed && styles.pressed]}>
          <Icon name="turnRight" size={24} color="heading" />
          <Text style={[styles.words, styles.optionTitle]}>Steps</Text>
          <Icon name="open" size={20} color="textSecondary" />
        </Pressable>
      )}
      <View style={styles.option}>
        <Icon name="stepFree" size={24} color="heading" />
        <View style={styles.words}>
          <Text style={styles.optionTitle}>Step-free route</Text>
          <Text style={styles.optionText}>No stairs</Text>
        </View>
        <Switch
          accessibilityLabel="Step-free route"
          value={trip.stepFree}
          onValueChange={(on) => changeTrip({ stepFree: on })}
          trackColor={{ true: colors.blue, false: colors.disabled }}
          thumbColor={colors.white}
        />
      </View>
      {ready ? (
        <Button label="Start" icon="myPosition" onPress={onStart} />
      ) : (
        !trip.from && !finding && <Button label="Choose a start" onPress={onChooseStart} />
      )}
      {ready && <Text style={styles.credit}>{ready.route.credit}</Text>}
    </>
  );
}

function Heading({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.top}>
      <View style={styles.words}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.body}>{body}</Text>
      </View>
      {children}
    </View>
  );
}

function Warning({ icon, text }: { icon: 'closedPath' | 'crossing'; text: string }) {
  const styles = useStyles();
  return (
    <View accessible accessibilityRole="alert" style={styles.warning}>
      <Icon name={icon} size={24} color="dangerText" />
      <Text style={styles.warningText}>{text}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  sheet: { paddingTop: 28, paddingHorizontal: 16, gap: 8 },
  circle: {
    width: 56,
    height: 56,
    marginLeft: 4,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.orange,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginLeft: 4, marginBottom: 6 },
  words: { flex: 1 },
  title: {
    fontSize: ios ? 26 : 28,
    lineHeight: ios ? 30 : 34,
    fontWeight: ios ? '700' : '600',
    color: colors.text,
  },
  body: { marginTop: 4, fontSize: 15, lineHeight: 21, color: colors.textSecondary },
  summary: {
    minHeight: 60,
    marginBottom: 6,
    marginHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mode: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blue,
  },
  minutes: { fontSize: 30, fontWeight: ios ? '700' : '600', color: colors.text },
  facts: { fontSize: 16, fontWeight: '400', color: colors.textSecondary },
  option: {
    minHeight: 64,
    marginBottom: 4,
    paddingVertical: 9,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.card,
  },
  optionTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  optionText: { fontSize: 14, color: colors.textSecondary },
  warning: {
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 22,
    backgroundColor: colors.dangerSoft,
  },
  warningText: { flex: 1, fontSize: 16, color: colors.dangerText },
  note: { backgroundColor: colors.card },
  noteText: { color: colors.textSecondary },
  pressed: { opacity: 0.7 },
  credit: { marginTop: 2, fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
}));
