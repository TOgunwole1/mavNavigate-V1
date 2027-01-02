import { StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import type { ClassColor } from '@/lib/my-schedule';

/** The class's place in the day, in its color, as on the map. */
export const ClassNumber = ({ number, color }: { number: number; color: ClassColor }) => (
  <View style={[styles.circle, { backgroundColor: Colors[color] }]}>
    <Text maxFontSizeMultiplier={1.2} style={styles.text}>
      {number}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  circle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 20, fontWeight: '700', color: Colors.white },
});
