import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Colors } from '@/constants/theme';

/** Opens the building search. It sits above the tab bar on iPhone, and at the top on Android. */
export function SearchBar() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="search"
      accessibilityLabel="Search buildings"
      onPress={() => router.navigate('/search')}
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}>
      <Icon name="search" size={22} color="text" />
      <Text maxFontSizeMultiplier={1.5} style={styles.text}>
        Where to?
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: Platform.select({ android: 60, default: 54 }),
    marginHorizontal: 15,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 30,
    backgroundColor: Colors.white,
    boxShadow: '0 4px 16px rgba(6, 31, 51, 0.18)',
  },
  pressed: { opacity: 0.8 },
  text: {
    fontSize: 18,
    fontWeight: Platform.select({ android: '400', default: '600' }),
    color: Colors.text,
  },
});
