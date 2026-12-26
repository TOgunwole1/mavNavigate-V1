import { useEffect } from 'react';
import { AccessibilityInfo, BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { Settings } from '@/constants/settings';
import { Colors } from '@/constants/theme';
import { clockText, distanceText, minutesText, turnOf, type Progress, type Route } from '@/lib/routes';
import { endTrip } from '@/lib/trip';

const ios = Platform.OS === 'ios';
const TURN_ICONS: Record<ReturnType<typeof turnOf>, IconName> = {
  left: 'turnLeft',
  right: 'turnRight',
  straight: 'straight',
};

type Props = {
  route: Route;
  /** Null when the route starts at a chosen building: then it shows the first step and the whole trip. */
  progress: Progress | null;
  /** When the numbers were true. */
  at: number;
};

/** The next turn at the top of the map, and the time left at the bottom. */
export function OnTheWay({ route, progress, at }: Props) {
  const insets = useSafeAreaInsets();
  const metersLeft = progress?.metersLeft ?? route.meters;
  const secondsLeft = progress?.secondsLeft ?? route.seconds;
  const arrived = progress !== null && metersLeft < Settings.route.arriveMeters;
  const last = route.steps[route.steps.length - 1];

  const step = arrived ? last : progress ? (progress.next ?? last) : route.steps[0];
  const distance = arrived
    ? null
    : progress
      ? progress.metersToNext
      : (route.steps[1]?.from ?? route.meters);

  useEffect(() => {
    // Android reads the changed text by itself.
    if (ios) AccessibilityInfo.announceForAccessibility(step.text);
  }, [step.text]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      endTrip();
      return true;
    });
    return () => back.remove();
  }, []);

  const arrival = clockText(at + secondsLeft * 1000);
  const minutes = minutesText(secondsLeft / 60);
  const left = `${distanceText(metersLeft)} left`;
  const end = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="End directions"
      onPress={endTrip}
      style={({ pressed }) => [styles.end, pressed && styles.pressed]}>
      <Text style={styles.endText}>End</Text>
    </Pressable>
  );

  return (
    <>
      <View
        accessible
        accessibilityLiveRegion="polite"
        style={[styles.banner, { top: insets.top + 7 }]}>
        {ios && <Icon name={TURN_ICONS[turnOf(step)]} size={38} color="white" />}
        <View style={styles.words}>
          {distance !== null && <Text style={styles.distance}>{distanceText(distance)}</Text>}
          <Text style={styles.step}>{step.text}</Text>
          {step.stairs && <Text style={styles.stairs}>Stairs</Text>}
        </View>
      </View>

      {ios ? (
        <View pointerEvents="box-none" style={[styles.bottom, { bottom: Math.max(insets.bottom, 22) }]}>
          <Text style={styles.creditOnMap}>{route.credit}</Text>
          <View style={styles.pill}>
            <View>
              <Text style={styles.number}>{arrival}</Text>
              <Text style={styles.caption}>arrival</Text>
            </View>
            <View style={styles.words}>
              <Text style={styles.number}>{minutes}</Text>
              <Text style={styles.caption}>{left}</Text>
            </View>
            {end}
          </View>
        </View>
      ) : (
        <View style={[styles.panel, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.track}>
            <View style={{ flex: Math.max(0, route.meters - metersLeft), backgroundColor: Colors.blue }} />
            <View style={{ flex: Math.max(1, metersLeft) }} />
          </View>
          <View style={styles.row}>
            <View style={styles.words}>
              <Text style={styles.number}>{minutes}</Text>
              <Text style={styles.caption}>
                {left} · arrive {arrival}
              </Text>
            </View>
            {end}
          </View>
          <Text style={styles.credit}>{route.credit}</Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    paddingVertical: ios ? 16 : 20,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderRadius: ios ? 32 : 36,
    backgroundColor: Colors.blue,
    boxShadow: '0 4px 12px rgba(6, 31, 51, 0.28)',
  },
  words: { flex: 1 },
  distance: { fontSize: ios ? 32 : 36, fontWeight: ios ? '700' : '600', color: Colors.white },
  step: { marginTop: 2, fontSize: 17, lineHeight: 22, color: Colors.white },
  stairs: { marginTop: 2, fontSize: 17, fontWeight: '700', color: Colors.white },
  bottom: { position: 'absolute', left: 10, right: 10, gap: 8 },
  creditOnMap: {
    alignSelf: 'flex-start',
    marginLeft: 12,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.text,
    textShadowColor: Colors.white,
    textShadowRadius: 3,
  },
  pill: {
    paddingVertical: 14,
    paddingLeft: 22,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    borderRadius: 38,
    backgroundColor: Colors.white,
    boxShadow: '0 10px 30px rgba(6, 31, 51, 0.2)',
  },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 22,
    paddingHorizontal: 20,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: Colors.screen,
    boxShadow: '0 -2px 12px rgba(6, 31, 51, 0.16)',
  },
  track: {
    height: 6,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 3,
    backgroundColor: Colors.tint,
  },
  row: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  number: { fontSize: ios ? 26 : 32, fontWeight: ios ? '700' : '600', color: Colors.text },
  caption: { fontSize: ios ? 14 : 16, color: Colors.textSecondary },
  credit: { marginTop: 12, fontSize: 12, color: Colors.textSecondary },
  end: {
    minWidth: ios ? 92 : 108,
    minHeight: ios ? 54 : 60,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 30,
    backgroundColor: ios ? Colors.danger : Colors.dangerSoft,
  },
  endText: { fontSize: 17, fontWeight: '600', color: ios ? Colors.white : Colors.dangerText },
  pressed: { opacity: 0.7 },
});
