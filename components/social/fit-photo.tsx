import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { RoundButton } from '@/components/ui/round-button';
import { Settings } from '@/constants/settings';
import { makeStyles, NightPage } from '@/hooks/useColors';
import { CENTERED, drawnSize, follow, limitFit, zoomTo, type Fit, type Point } from '@/lib/photo-fit';
import type { OpenPhoto } from '@/lib/photos';

const MOST = Settings.profilePhoto.zoomMost;
/** Beside the circle. */
const EDGE = 16;
const RING = 3;
const KNOB = 28;

type Props = {
  photo: OpenPhoto;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onUse: (fit: Fit, circle: number) => void;
};

/** Covers the page it's in, and is dark by day too, so the photo stands out. */
export function FitPhoto(props: Props) {
  return (
    <NightPage>
      <StatusBar style="light" />
      <Fitting {...props} />
    </NightPage>
  );
}

function Fitting({ photo, busy, error, onBack, onUse }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Lower on a small or turned screen, so the button always fits.
  const frame = Math.min(width, Math.max(200, height - insets.top - insets.bottom - 300));
  const circle = frame - 2 * EDGE;
  const [fit, setFit] = useState(CENTERED);
  const fingers = useRef<Point[]>([]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => back.remove();
  }, [onBack]);

  const touch = ({ nativeEvent }: GestureResponderEvent, lifted = false) => {
    // On the page, not on the photo: only the distance from the last touch counts, and the pinch's middle.
    const now = lifted
      ? []
      : nativeEvent.touches.slice(0, 2).map(({ locationX, locationY }) => ({
          x: locationX - width / 2,
          y: locationY - frame / 2,
        }));
    const before = fingers.current;
    fingers.current = now;
    if (!busy) setFit((last) => follow(last, before, now, photo, circle, MOST));
  };

  const drawn = drawnSize(photo, circle, fit.zoom);
  const zoom = (to: number) => setFit((last) => limitFit(zoomTo(last, Math.min(MOST, Math.max(1, to))), photo, circle, MOST));

  return (
    <View accessibilityViewIsModal style={[styles.page, { paddingTop: insets.top + 8 }]}>
      <View style={styles.top}>
        <RoundButton icon="back" label="Back" plain={Platform.OS === 'android'} onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Fit your photo
        </Text>
      </View>
      <View style={styles.middle}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel="Your photo, in a circle"
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderStart={(event) => touch(event)}
          onResponderMove={(event) => touch(event)}
          // The first of two fingers to lift: the other starts again from where it is.
          onResponderEnd={(event) => touch(event, true)}
          onResponderTerminate={(event) => touch(event, true)}
          style={[styles.frame, { width, height: frame }]}>
          <View
            pointerEvents="none"
            style={{ ...drawn, transform: [{ translateX: fit.x }, { translateY: fit.y }] }}>
            <Image source={{ uri: photo.uri }} cachePolicy="memory" contentFit="fill" style={StyleSheet.absoluteFill} />
          </View>
          {/* A ring so thick that it covers everything outside the circle. */}
          <View
            pointerEvents="none"
            style={[
              styles.veil,
              {
                width: circle + 2 * width,
                height: circle + 2 * width,
                borderRadius: circle / 2 + width,
                borderWidth: width,
                left: (width - circle) / 2 - width,
                top: (frame - circle) / 2 - width,
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.ring,
              { width: circle, height: circle, borderRadius: circle / 2, left: (width - circle) / 2, top: EDGE },
            ]}
          />
        </View>
        <ZoomSlider zoom={fit.zoom} disabled={busy} onZoom={zoom} />
      </View>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <Button label="Use photo" disabled={busy} onPress={() => onUse(fit, circle)} />
      </View>
    </View>
  );
}

function ZoomSlider({ zoom, disabled, onZoom }: { zoom: number; disabled: boolean; onZoom: (zoom: number) => void }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const track = Math.max(1, width - KNOB);
  const share = (zoom - 1) / (MOST - 1);
  const slide = ({ nativeEvent }: GestureResponderEvent) => {
    if (width > 0) onZoom(1 + ((nativeEvent.locationX - KNOB / 2) / track) * (MOST - 1));
  };
  const step = (MOST - 1) / 10;
  return (
    <View style={styles.zoom}>
      <Text style={styles.zoomText}>Zoom</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Zoom"
        accessibilityState={{ disabled }}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100), text: `${Math.round(share * 100)}%` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => onZoom(zoom + (nativeEvent.actionName === 'increment' ? step : -step))}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => !disabled}
        onMoveShouldSetResponder={() => !disabled}
        onResponderTerminationRequest={() => false}
        onResponderGrant={slide}
        onResponderMove={slide}
        style={styles.slider}>
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.done, { width: share * track + KNOB / 2 }]} />
        </View>
        <View pointerEvents="none" style={[styles.knob, { left: share * track }]} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { ...StyleSheet.absoluteFill, backgroundColor: colors.page },
  top: { paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 24, lineHeight: 29, fontWeight: '700', color: colors.text },
  middle: { flex: 1, justifyContent: 'center', gap: 20 },
  frame: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  veil: { position: 'absolute', borderColor: colors.cropVeil },
  ring: { position: 'absolute', borderWidth: RING, borderColor: colors.white },
  zoom: { paddingHorizontal: 28, gap: 4 },
  zoomText: { fontSize: 15, color: colors.textSecondary },
  slider: { height: 48, justifyContent: 'center' },
  track: { height: 6, marginHorizontal: 2, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.card },
  done: { height: 6, backgroundColor: colors.accent },
  knob: {
    position: 'absolute',
    top: (48 - KNOB) / 2,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.accent,
  },
  footer: { paddingTop: 8, paddingHorizontal: 16, gap: 8 },
  error: { marginHorizontal: 4, fontSize: 15, lineHeight: 21, color: colors.errorText },
}));
