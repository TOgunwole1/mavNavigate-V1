import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Colors } from '@/constants/theme';

/** Opens the building search. It sits above the tab bar on iPhone, and at the top on Android. */
export function SearchBar({ night = false }: { night?: boolean }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="search"
      accessibilityLabel="Search buildings"
      onPress={() => router.navigate('/search')}
      style={({ pressed }) => [styles.bar, night && styles.night, pressed && styles.pressed]}>
      <Icon name="search" size={22} color={night ? 'surface' : 'text'} />
      <Text maxFontSizeMultiplier={1.5} style={[styles.text, night && styles.nightText]}>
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
  night: {
    backgroundColor: Colors.nightControl,
    ...(Platform.OS === 'ios' && { borderWidth: 1, borderColor: Colors.nightEdge }),
  },
  nightText: { color: Colors.surface },
  pressed: { opacity: 0.8 },
  text: {
    fontSize: 18,
    fontWeight: Platform.select({ android: '400', default: '600' }),
    color: Colors.text,
  },
});
