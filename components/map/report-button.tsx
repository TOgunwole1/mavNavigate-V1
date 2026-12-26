import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Colors } from '@/constants/theme';

const ios = Platform.OS === 'ios';

/** Opens the report menu. Round beside search on iPhone, a wide button on Android. */
export function ReportButton() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Report"
      onPress={() => router.navigate('/report')}
      android_ripple={{ color: Colors.orangeSoft }}
      style={({ pressed }) => [styles.button, ios && pressed && styles.pressed]}>
      <Icon name="report" size={26} color="text" filled={ios} />
      {!ios && (
        <Text maxFontSizeMultiplier={1.3} style={styles.text}>
          Report
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 11,
    backgroundColor: Colors.orange,
    ...(ios
      ? {
          width: 60,
          height: 60,
          borderRadius: 30,
          borderWidth: 1,
          borderColor: Colors.white,
          boxShadow: '0 4px 16px rgba(6, 31, 51, 0.2)',
        }
      : { minHeight: 64, paddingHorizontal: 22, borderRadius: 20, overflow: 'hidden', elevation: 4 }),
  },
  pressed: { opacity: 0.8 },
  text: { fontSize: 18, fontWeight: '600', color: Colors.text },
});
