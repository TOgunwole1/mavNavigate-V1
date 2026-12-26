import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import POINTER from '@/assets/images/mavnavigate-pointer.svg';
import { Colors } from '@/constants/theme';

/** Fills its parent. Shows the app's mark when there's no photo or it doesn't load. */
export function EventPhoto({ uri }: { uri: string | null }) {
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

const styles = StyleSheet.create({
  back: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.soft },
  mark: { width: '36%', height: '36%' },
});
