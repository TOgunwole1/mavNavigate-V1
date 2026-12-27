import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { makeStyles } from '@/hooks/useColors';

/**
 * Fills its parent with the event photo's colors: the photo, blurred past recognising, under a
 * wash so text on it stays readable. Without a photo, a plain tint.
 */
export function PhotoTint({ uri }: { uri: string | null }) {
  const styles = useStyles();
  return (
    <View style={[StyleSheet.absoluteFill, styles.back]}>
      {uri && (
        <>
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            blurRadius={40}
            transition={200}
          />
          <View style={[StyleSheet.absoluteFill, styles.wash]} />
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  back: { backgroundColor: colors.fill },
  wash: { backgroundColor: colors.photoWash },
}));
