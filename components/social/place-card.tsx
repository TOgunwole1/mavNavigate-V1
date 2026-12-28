import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import POINTER from '@/assets/images/mavnavigate-pointer.svg';
import { Icon } from '@/components/ui/icon';
import { Settings } from '@/constants/settings';
import { PLACE_PICTURES } from '@/data/place-pictures';
import { makeStyles } from '@/hooks/useColors';
import { useNight } from '@/hooks/useNight';
import { buildingNamed, walkText } from '@/lib/buildings';
import type { Building } from '@/lib/campus-model';
import type { Ground } from '@/lib/map-camera';
import { selectBuilding } from '@/lib/map-selection';
import { groundOnCampus } from '@/lib/my-position';
import { planTrip } from '@/lib/trip';

const android = Platform.OS === 'android';
const { width, height, tip } = Settings.placePicture;
const POINTER_WIDTH = 44;
const POINTER_HEIGHT = 52;

/** An open post's building. One that's no longer on the map keeps its name, without the rest. */
export function PlaceCard({ name }: { name: string }) {
  const styles = useStyles();
  const building = buildingNamed(name);
  if (building) return <OnTheMap building={building} />;
  return (
    <View style={[styles.card, styles.line]}>
      <Icon name="place" size={22} color="accent" />
      <View style={styles.names}>
        <Text style={styles.name}>{name}</Text>
      </View>
    </View>
  );
}

function OnTheMap({ building }: { building: Building }) {
  const styles = useStyles();
  const router = useRouter();
  const night = useNight();
  const [here, setHere] = useState<Ground | null>(null);
  const { id, name } = building;

  useEffect(() => {
    let open = true;
    // Only when the app already has permission. The position isn't sent: the walking time is an estimate.
    void groundOnCampus().then((ground) => {
      if (open) setHere(ground);
    });
    return () => {
      open = false;
    };
  }, []);

  const showOnMap = () => {
    selectBuilding({ id, center: true });
    router.dismissTo('/map');
    router.navigate('/building');
  };
  const directions = () => {
    planTrip(id);
    router.dismissTo('/map');
    router.navigate('/directions');
  };

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name} on the map`}
        onPress={showOnMap}
        style={({ pressed }) => [styles.picture, pressed && styles.pressed]}>
        <Image source={PLACE_PICTURES[id]?.[night ? 'night' : 'day']} contentFit="cover" style={styles.campus} />
        <View style={styles.pointer}>
          <Image source={POINTER} contentFit="contain" style={styles.pointerImage} />
        </View>
        {/* The city around campus comes from their data. */}
        <Text maxFontSizeMultiplier={1.3} style={styles.credit}>
          © OpenStreetMap contributors
        </Text>
      </Pressable>
      <View style={styles.line}>
        <View style={styles.names}>
          <Text style={styles.name}>{name}</Text>
          {here && <Text style={styles.walk}>{walkText(building, here)} from you</Text>}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Directions to ${name}`}
          onPress={directions}
          style={({ pressed }) => [styles.directions, pressed && styles.pressed]}>
          <Icon name="myPosition" size={18} color="white" filled />
          <Text style={styles.directionsText}>Directions</Text>
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { marginBottom: 12, overflow: 'hidden', borderRadius: android ? 28 : 22, backgroundColor: colors.fill },
  picture: { width: '100%', aspectRatio: width / height },
  campus: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  // Its tip stands on the building's roof.
  pointer: {
    position: 'absolute',
    left: '50%',
    top: `${tip * 100}%`,
    width: POINTER_WIDTH,
    height: POINTER_HEIGHT,
    marginLeft: -POINTER_WIDTH / 2,
    marginTop: -POINTER_HEIGHT,
  },
  pointerImage: { width: POINTER_WIDTH, height: POINTER_HEIGHT },
  credit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderTopLeftRadius: 6,
    fontSize: 10,
    color: colors.text,
    backgroundColor: colors.photoWash,
  },
  line: {
    paddingVertical: 11,
    paddingLeft: 16,
    paddingRight: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  names: { flexGrow: 1, flexShrink: 1, minHeight: 48, justifyContent: 'center' },
  name: { fontSize: 17, fontWeight: '700', color: colors.text },
  walk: { marginTop: 1, fontSize: 14, color: colors.textSecondary },
  directions: {
    minHeight: 48,
    paddingLeft: 15,
    paddingRight: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 24,
    backgroundColor: colors.blue,
  },
  pressed: { opacity: 0.7 },
  directionsText: { fontSize: 16, fontWeight: '600', color: colors.white },
}));
