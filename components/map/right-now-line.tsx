import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { Colors, type ColorName } from '@/constants/theme';
import { useConditions } from '@/hooks/usePulse';
import { headline, UNREACHABLE, type Headline } from '@/lib/pulse';

const ios = Platform.OS === 'ios';

const LOOKS: Record<Headline['kind'], { icon: IconName; circle: ColorName; on: ColorName }> = {
  crossing: { icon: 'crossing', circle: 'danger', on: 'white' },
  closure: { icon: 'closedPath', circle: 'orange', on: 'text' },
  weather: { icon: 'weatherAlert', circle: 'event', on: 'white' },
  quiet: { icon: 'clear', circle: 'clear', on: 'white' },
  unknown: { icon: 'time', circle: 'textSecondary', on: 'white' },
};

/** The one line on the map that names the most serious thing on campus. Opens the Right now sheet. */
export function RightNowLine({ night, inSight }: { night: boolean; inSight: boolean }) {
  const router = useRouter();
  const { status, data } = useConditions(inSight);
  const { kind, text } = data
    ? headline(data)
    : status === 'loading'
      ? ({ kind: 'unknown', text: 'checking…' } as const)
      : UNREACHABLE;
  const { icon, circle, on } = LOOKS[kind];
  const blocked = kind === 'crossing' && !ios;
  const color: ColorName = blocked
    ? night
      ? 'dangerSoft'
      : 'dangerText'
    : night
      ? 'surface'
      : 'text';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Right now: ${text}`}
      accessibilityHint="Opens live campus conditions"
      onPress={() => router.navigate('/right-now')}
      style={({ pressed }) => [
        styles.line,
        night && styles.night,
        blocked && (night ? styles.blockedNight : styles.blocked),
        pressed && styles.pressed,
      ]}>
      {kind === 'quiet' || blocked ? (
        <Icon name={icon} size={22} color={blocked ? color : night ? 'clearOnDark' : 'clear'} filled />
      ) : (
        <View style={[styles.circle, { backgroundColor: Colors[circle] }]}>
          <Icon name={icon} size={17} color={on} filled />
        </View>
      )}
      <Text
        numberOfLines={2}
        maxFontSizeMultiplier={1.5}
        style={[styles.text, { color: Colors[color] }]}>
        Right now: {text}
      </Text>
      <Icon name="open" size={ios ? 14 : 18} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: ios ? 46 : 48,
    maxWidth: '92%',
    paddingLeft: ios ? 10 : 14,
    paddingRight: 14,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: ios ? 23 : 16,
    backgroundColor: Colors.white,
    boxShadow: '0 4px 16px rgba(6, 31, 51, 0.18)',
  },
  night: {
    backgroundColor: Colors.nightControl,
    ...(ios && { borderWidth: 1, borderColor: Colors.nightEdge }),
  },
  blocked: { backgroundColor: Colors.dangerSoft },
  blockedNight: { backgroundColor: Colors.dangerNight },
  pressed: { opacity: 0.8 },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
});
