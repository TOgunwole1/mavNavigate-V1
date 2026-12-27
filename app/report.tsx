import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Sheet } from '@/components/pulse/sheet';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { type ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import type { PlaceType } from '@/lib/reports';

const ios = Platform.OS === 'ios';

type Choice = {
  type: PlaceType;
  label: string;
  icon: IconName;
  circle: ColorName;
  on: ColorName;
  /** Behind and on the Android button. */
  soft: ColorName;
  softOn: ColorName;
};

const CHOICES: Choice[] = [
  { type: 'crossing', label: ios ? 'Rail Crossing' : 'Crossing', icon: 'crossing', circle: 'danger', on: 'white', soft: 'dangerSoft', softOn: 'dangerText' },
  { type: 'closure', label: 'Closed path', icon: 'closedPath', circle: 'orange', on: 'onBright', soft: 'orangeSoft', softOn: 'onBright' },
  { type: 'parking', label: 'Parking lot', icon: 'car', circle: 'blue', on: 'white', soft: 'tint', softOn: 'heading' },
  { type: 'study', label: 'Study spot', icon: 'studySpot', circle: 'studySpot', on: 'white', soft: 'clearSoft', softOn: 'onBright' },
];

const TITLE = 'What do you see?';
const ANONYMOUS = 'Your responses are anonymous.';

/** The first step of a report: what kind of thing it is. A sheet on iPhone, a menu over the map on Android. */
export default function ReportScreen() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const close = () => router.back();
  const choose = (type: PlaceType) =>
    router.replace({ pathname: '/condition', params: { type, from: 'report' } });

  if (ios)
    return (
      <Sheet title={TITLE} onClose={close}>
        <View style={styles.grid}>
          {CHOICES.map(({ type, label, icon, circle, on }) => (
            <Pressable
              key={type}
              accessibilityRole="button"
              onPress={() => choose(type)}
              style={({ pressed }) => [styles.choice, pressed && styles.pressed]}>
              <View style={[styles.circle, { backgroundColor: colors[circle] }]}>
                <Icon name={icon} size={46} color={on} filled />
              </View>
              <Text style={styles.label}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.anonymous}>{ANONYMOUS}</Text>
      </Sheet>
    );

  return (
    <View style={styles.menu}>
      <Pressable
        accessibilityElementsHidden
        importantForAccessibility="no"
        onPress={close}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="box-none" style={[styles.items, { paddingBottom: insets.bottom + 92 }]}>
        <Text accessibilityRole="header" style={styles.title}>
          {TITLE}
        </Text>
        <Text style={styles.under}>{ANONYMOUS}</Text>
        {CHOICES.map(({ type, label, icon, soft, softOn }) => (
          <Pressable
            key={type}
            accessibilityRole="button"
            onPress={() => choose(type)}
            android_ripple={{ color: colors.white }}
            style={[styles.item, { backgroundColor: colors[soft] }]}>
            <Icon name={icon} size={26} color={softOn} />
            <Text style={[styles.itemText, { color: colors[softOn] }]}>{label}</Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={close}
          android_ripple={{ color: colors.orange }}
          style={styles.close}>
          <Icon name="close" size={26} color="white" />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 26, paddingTop: 8 },
  choice: { width: '50%', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.7 },
  circle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 18px rgba(6, 31, 51, 0.24)',
  },
  label: { fontSize: 16, fontWeight: '600', color: colors.text },
  anonymous: { marginTop: 24, fontSize: 14, textAlign: 'center', color: colors.textSecondary },
  menu: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.menuVeil },
  items: { alignItems: 'flex-end', gap: 8, paddingHorizontal: 16 },
  title: { fontSize: 32, fontWeight: '600', color: colors.text },
  under: { marginTop: -4, marginBottom: 12, fontSize: 16, color: colors.textSecondary },
  item: {
    minHeight: 60,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 30,
    overflow: 'hidden',
    elevation: 2,
  },
  itemText: { fontSize: 18, fontWeight: '600' },
  close: {
    width: 64,
    height: 64,
    marginTop: 8,
    borderRadius: 32,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.orangeDark,
    elevation: 3,
  },
}));
