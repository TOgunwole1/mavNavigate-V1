import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { makeStyles } from '@/hooks/useColors';
import { photoAddress, session } from '@/lib/api';

/**
 * A student's photo, filling its parent. The service sends it only with a token. It's kept in memory
 * and never on the phone's storage, so nothing is left behind after signing out. `bare`: what's under
 * it shows until it's there, and if it fails.
 */
export function PrivatePhoto({ path, bare = false }: { path: string; bare?: boolean }) {
  const styles = useStyles();
  const [token, setToken] = useState<string | null>(null);
  /** A token may run out between being asked for and being used, so try once more with a new one. */
  const [refused, setRefused] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    session.accessToken(refused ?? undefined).then(
      (next) => !gone && setToken(next),
      () => !gone && setFailed(true)
    );
    return () => {
      gone = true;
    };
  }, [refused]);

  const onError = () => {
    if (refused === null && token) {
      setRefused(token);
      setToken(null);
    } else setFailed(true);
  };

  return (
    <View style={[StyleSheet.absoluteFill, !bare && styles.back]}>
      {failed ? (
        !bare && <Icon name="photo" size={40} color="textSecondary" />
      ) : (
        token && (
          <Image
            source={{ uri: photoAddress(path), headers: { Authorization: `Bearer ${token}` }, cacheKey: path }}
            cachePolicy="memory"
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
            onError={onError}
          />
        )
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  back: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
}));
