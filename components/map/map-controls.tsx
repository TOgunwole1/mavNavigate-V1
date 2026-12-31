import { useRouter, useSegments } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from 'react-native-screens/experimental';

import { DayButtons } from '@/components/map/day-buttons';
import { ReportButton } from '@/components/map/report-button';
import { RightNowLine } from '@/components/map/right-now-line';
import { SearchBar } from '@/components/map/search-bar';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { Colors } from '@/constants/theme';
import type { MySchedule } from '@/hooks/useSchedule';
import { milesText } from '@/lib/campus-coordinates';
import { useSelection } from '@/lib/map-selection';
import type { MyPosition } from '@/lib/my-position';

const ios = Platform.OS === 'ios';
/** In a browser, the tab bar floats over the top of the screen, so search goes below it. */
const TOP_GAP = Platform.select({ web: 72, default: 8 });

type Props = {
  flat: boolean;
  /** The night look, for controls over the dark map. */
  night: boolean;
  onFlat: (flat: boolean) => void;
  /** Whether the map is on the screen. Live conditions are asked for only then. */
  inSight: boolean;
  position: MyPosition;
  onMyPosition: () => void;
  onHidePosition: () => void;
  /** My schedule, while the map shows it. */
  schedule?: MySchedule | null;
  /** The map didn't load, so its own buttons have nothing to do. */
  noMap?: boolean;
};

/** What floats over the map: search, the 2D and position buttons, and news about the position. */
export function MapControls({
  flat,
  night,
  onFlat,
  inSight,
  position,
  onMyPosition,
  onHidePosition,
  schedule = null,
  noMap = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [root] = useSegments();
  const selection = useSelection();
  // On iPhone these sheets cover part of the buttons, so the buttons step aside for them.
  const covered = ios && (selection !== null || root === 'condition' || root === 'shuttle');
  return (
    <>
      <View pointerEvents="box-none" style={[styles.top, { top: insets.top + TOP_GAP }]}>
        {!ios && (
          <View style={styles.search}>
            <SearchBar night={night} />
          </View>
        )}
        <View pointerEvents="box-none" style={styles.now}>
          <RightNowLine night={night} inSight={inSight} />
        </View>
      </View>
      {/* This SafeAreaView knows about the native tab bar. Android already ends the screen above it. */}
      <SafeAreaView
        edges={{ bottom: ios }}
        pointerEvents={covered ? 'none' : 'box-none'}
        accessibilityElementsHidden={covered}
        style={[styles.bottom, covered && styles.covered]}>
        <View pointerEvents="box-none" style={styles.row}>
          {/* The city around campus comes from their data. */}
          {noMap ? (
            <View />
          ) : (
            <Text maxFontSizeMultiplier={1.3} style={[styles.credit, night && styles.nightCredit]}>
              © OpenStreetMap contributors
            </Text>
          )}
          <View style={[styles.buttons, ios && night && styles.nightButtons, ios && noMap && styles.none]}>
            {!noMap && (
              <>
                <MapButton
                  night={night}
                  label={flat ? 'Switch to the 3D map' : 'Switch to the 2D map'}
                  onPress={() => onFlat(!flat)}>
                  <Text maxFontSizeMultiplier={1.2} style={[styles.view, night && styles.nightText]}>
                    {flat ? '3D' : '2D'}
                  </Text>
                </MapButton>
                {ios && (
                  <MapButton night={night} label="Map layers" onPress={() => router.navigate('/layers')}>
                    <Icon name="layers" size={24} color={night ? 'surface' : 'text'} />
                  </MapButton>
                )}
                <MapButton
                  night={night}
                  label="My position"
                  busy={position.status === 'finding'}
                  onPress={onMyPosition}>
                  <Icon name="myPosition" size={24} color={night ? (ios ? 'blueOnDark' : 'surface') : ios ? 'blue' : 'heading'} filled />
                </MapButton>
              </>
            )}
            {!ios && <ReportButton />}
          </View>
        </View>
        {position.status === 'on' && position.metersAway > 0 && (
          <Notice
            text={`You’re off campus, ${milesText(position.metersAway)} away`}
            onClose={onHidePosition}
          />
        )}
        {position.status === 'failed' && (
          <Notice text="Your location didn’t load" onClose={onHidePosition} />
        )}
        {schedule && <DayButtons schedule={schedule} night={night} />}
        {ios && (
          <View style={styles.search}>
            <SearchBar night={night} />
            <ReportButton />
          </View>
        )}
      </SafeAreaView>
    </>
  );
}

type MapButtonProps = {
  night: boolean;
  label: string;
  busy?: boolean;
  onPress: () => void;
  children: ReactNode;
};

function MapButton({ night, label, busy = false, onPress, children }: MapButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      onPress={onPress}
      android_ripple={{ color: night ? Colors.blueOnDark : Colors.soft }}
      style={({ pressed }) => [
        styles.button,
        !ios && night && styles.nightButton,
        (busy || (ios && pressed)) && styles.dim,
      ]}>
      {children}
    </Pressable>
  );
}

function Notice({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <View style={styles.notice}>
      <Text accessibilityRole="alert" style={styles.noticeText}>
        {text}
      </Text>
      <RoundButton icon="close" label="Close" plain onPress={onClose} />
    </View>
  );
}

const shadow = '0 4px 16px rgba(6, 31, 51, 0.18)';

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, gap: 10 },
  now: { marginHorizontal: 15, alignItems: ios ? 'center' : 'flex-start' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 12, paddingBottom: 12 },
  covered: { opacity: 0 },
  search: { marginHorizontal: 15, ...(ios && { flexDirection: 'row', alignItems: 'center', gap: 10 }) },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginHorizontal: 16,
  },
  credit: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
    fontSize: 11,
    color: Colors.text,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
  },
  buttons: {
    ...(ios
      ? { borderRadius: 24, backgroundColor: Colors.white, boxShadow: shadow }
      : { gap: 14, alignItems: 'flex-end' }),
  },
  none: { display: 'none' },
  button: {
    width: ios ? 48 : 52,
    height: ios ? 48 : 52,
    alignItems: 'center',
    justifyContent: 'center',
    ...(!ios && {
      borderRadius: 16,
      overflow: 'hidden',
      backgroundColor: Colors.tint,
      elevation: 3,
    }),
  },
  nightButtons: {
    backgroundColor: Colors.nightControl,
    borderWidth: 1,
    borderColor: Colors.nightEdge,
  },
  nightButton: { backgroundColor: Colors.blue },
  nightCredit: { color: Colors.surface, backgroundColor: 'rgba(6, 40, 66, 0.7)' },
  nightText: { color: Colors.surface },
  dim: { opacity: 0.5 },
  view: { fontSize: 18, fontWeight: '700', color: ios ? Colors.text : Colors.heading },
  notice: {
    marginHorizontal: 15,
    paddingLeft: 18,
    paddingRight: 4,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: Colors.white,
    boxShadow: shadow,
  },
  noticeText: { flex: 1, paddingVertical: 8, fontSize: 16, fontWeight: '600', color: Colors.text },
});
