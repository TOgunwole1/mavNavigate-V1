import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import POINTER from '@/assets/images/mavnavigate-pointer.svg';
import { makeStyles } from '@/hooks/useColors';

/** Fills its parent. Shows the app's mark when there's no photo or it doesn't load. */
export function EventPhoto({ uri }: { uri: string | null }) {
  const styles = useStyles();
  const [failed, setFailed] = useState(false);
  return (
    <View style={[StyleSheet.absoluteFill, styles.back]}>
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          onError={() => setFailed(true)}
        />
      ) : (
        <Image source={POINTER} style={styles.mark} contentFit="contain" />
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  back: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  mark: { width: '36%', height: '36%' },
}));
