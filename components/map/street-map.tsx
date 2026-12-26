import { Image } from 'expo-image';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useReducedMotion } from 'react-native-reanimated';

import POINTER from '@/assets/images/mavnavigate-pointer.svg';
import { pointerBox } from '@/components/map/map-pointer';
import { PositionArrow, PositionDot } from '@/components/map/my-position-dot';
import type { StreetMapProps } from '@/components/map/street-map-props';
import { Settings } from '@/constants/settings';
import { Colors } from '@/constants/theme';

const { streets, follow, width, edge } = Settings.route;
const POINTER_BOX = pointerBox({ x: 0, y: 0 });
/** From the middle of the pointer's picture to its tip, which stands on the building. */
const TIP_BELOW_MIDDLE = -POINTER_BOX.y;
const CENTER = { x: 0.5, y: 0.5 };
/** From 0 to 360. */
const degrees = (radians: number) => ((radians * 180) / Math.PI + 360) % 360;

/**
 * The phone's own street map (Apple's on iPhone, Google's on Android), for following a route.
 * The route itself comes from our service.
 */
export function StreetMap({
  line,
  start,
  end,
  here,
  going,
  onFoot,
  following,
  bearing = 0,
}: StreetMapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const touchedAt = useRef(0);
  /** The compass direction at the top of the screen, so that the arrow points the right way. */
  const [heading, setHeading] = useState(0);

  const covered = going ? streets.going : streets.choosing;
  const padding = {
    top: height * covered.top,
    bottom: height * covered.bottom,
    left: 0,
    right: 0,
  };

  const showAll = useEffectEvent(() => {
    const { margin } = streets;
    map.current?.fitToCoordinates(line ?? [start, end], {
      edgePadding: { top: margin, right: margin, bottom: margin, left: margin },
      animated: !reducedMotion,
    });
  });
  useEffect(() => {
    if (ready && !following) showAll();
    // Not the places themselves: they are new objects on every render, and this would undo a drag.
  }, [end.latitude, end.longitude, following, going, line, ready, start.latitude, start.longitude]);

  const goTo = useEffectEvent(() => {
    // Leave the map alone for a while after the student moves it.
    if (!here || Date.now() - touchedAt.current < follow.afterTouchMs) return;
    const { altitude, zoom } = onFoot ? streets.near : streets.far;
    const turned = degrees(bearing);
    const camera = { center: here, heading: turned, pitch: streets.tilt, altitude, zoom };
    if (reducedMotion) map.current?.setCamera(camera);
    else map.current?.animateCamera(camera, { duration: streets.turnMs });
    setHeading(turned);
  });
  const latitude = here?.latitude;
  const longitude = here?.longitude;
  useEffect(() => {
    if (ready && following) goTo();
  }, [bearing, following, latitude, longitude, ready]);

  return (
    <View
      style={StyleSheet.absoluteFill}
      onTouchStart={() => (touchedAt.current = Date.now())}
      onTouchMove={() => (touchedAt.current = Date.now())}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...start, latitudeDelta: 0.05, longitudeDelta: 0.05 }}
        mapPadding={padding}
        onMapReady={() => setReady(true)}
        // Only our own controls. Turning by hand would leave the arrow pointing the wrong way.
        rotateEnabled={false}
        pitchEnabled={false}
        showsCompass={false}
        toolbarEnabled={false}
        userInterfaceStyle="light">
        {line && (
          <Polyline
            coordinates={line}
            strokeColor={Colors.white}
            strokeWidth={width + edge * 2}
            lineCap="round"
            lineJoin="round"
            zIndex={1}
          />
        )}
        {line && (
          <Polyline
            coordinates={line}
            strokeColor={Colors.blue}
            strokeWidth={width}
            lineCap="round"
            lineJoin="round"
            zIndex={2}
          />
        )}
        <Pin at={end} anchor={{ x: 0.5, y: 0.5 + TIP_BELOW_MIDDLE / POINTER_BOX.height }} up={TIP_BELOW_MIDDLE}>
          <Image
            source={POINTER}
            style={{ width: POINTER_BOX.width, height: POINTER_BOX.height }}
            contentFit="contain"
          />
        </Pin>
        {here && (
          <Pin
            // A new marker, because Android keeps a picture of the old one.
            key={following ? 'arrow' : 'dot'}
            at={here}
            anchor={CENTER}
            rotation={following ? Math.round(degrees(bearing) - heading) : 0}>
            {following ? <PositionArrow /> : <PositionDot />}
          </Pin>
        )}
      </MapView>
    </View>
  );
}

type PinProps = {
  at: StreetMapProps['start'];
  /** For Google's map: the part of the picture that stands on the place. */
  anchor: { x: number; y: number };
  /** The same for Apple's map: how far the middle of the picture goes above the place, in points. */
  up?: number;
  /** In degrees. */
  rotation?: number;
  children: React.ReactNode;
};

function Pin({ at, anchor, up = 0, rotation = 0, children }: PinProps) {
  // Android draws a marker once as a picture. Watch it only until it has loaded or turned.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), 1000);
    return () => {
      clearTimeout(timer);
      setSettled(false);
    };
  }, [rotation]);
  return (
    <Marker
      coordinate={at}
      anchor={anchor}
      centerOffset={{ x: 0, y: -up }}
      tracksViewChanges={!settled}
      tappable={false}
      zIndex={3}>
      <View style={{ transform: [{ rotate: `${rotation}deg` }] }}>{children}</View>
    </Marker>
  );
}
