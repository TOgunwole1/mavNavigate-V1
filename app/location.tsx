import {
  getForegroundPermissionsAsync,
  requestForegroundPermissionsAsync,
  type LocationPermissionResponse,
} from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { makeStyles } from '@/hooks/useColors';
import { showMyPosition } from '@/lib/my-position';

/** Says why the app wants the phone's location, before the phone itself asks. */
export default function LocationScreen() {
  const styles = useStyles();
  const router = useRouter();
  /** Set when a route needs a start, which can also be a building. */
  const { route } = useLocalSearchParams<{ route?: string }>();
  const insets = useSafeAreaInsets();
  // After a refusal the phone may not ask again, and only its settings can change the answer.
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    let closed = false;
    const answer = ({ granted, canAskAgain }: LocationPermissionResponse) => {
      if (closed) return;
      if (granted) {
        closed = true;
        showMyPosition();
        router.back();
      } else setRefused(!canAskAgain);
    };
    const check = () => void getForegroundPermissionsAsync().then(answer, () => {});
    check();
    const back = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      closed = true;
      back.remove();
    };
  }, [router]);

  const ask = async () => {
    try {
      const { granted, canAskAgain } = await requestForegroundPermissionsAsync();
      if (granted) showMyPosition();
      if (granted || canAskAgain) router.back();
      else setRefused(true);
    } catch {
      router.back();
    }
  };

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]}>
      <View style={styles.circle}>
        <Icon name="myPosition" size={32} color="white" filled />
      </View>
      <View style={styles.words}>
        <Text accessibilityRole="header" style={styles.heading}>
          Show where you are?
        </Text>
        <Text style={styles.body}>
          MavNavigate uses your location to show you on the map and start routes from where you
          stand.
        </Text>
      </View>
      <View style={styles.promise}>
        <Text style={styles.promiseText}>
          It stays on your phone. It is sent only when you ask for a route.
        </Text>
      </View>
      {refused ? (
        <Button label="Open Settings" onPress={() => void Linking.openSettings()} />
      ) : (
        <Button label="Continue" onPress={() => void ask()} />
      )}
      {route && (
        <Button
          label="Choose a start building instead"
          kind="secondary"
          onPress={() => router.replace('/start')}
        />
      )}
    </View>
  );
}

const ios = Platform.OS === 'ios';

const useStyles = makeStyles((colors) => ({
  sheet: { paddingTop: 28, paddingHorizontal: 16, gap: 8 },
  circle: {
    width: 60,
    height: 60,
    marginLeft: 4,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blue,
  },
  words: { marginTop: 6, marginHorizontal: 4 },
  heading: { fontSize: ios ? 26 : 28, fontWeight: ios ? '700' : '600', color: colors.text },
  body: { marginTop: 4, fontSize: 15, lineHeight: 21, color: colors.textSecondary },
  promise: {
    marginTop: 6,
    marginBottom: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  promiseText: { fontSize: 15, lineHeight: 21, color: colors.text },
}));
