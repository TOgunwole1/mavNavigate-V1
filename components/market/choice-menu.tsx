import { useEffect } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { makeStyles, useColors } from '@/hooks/useColors';

type Props<T extends string> = {
  title: string;
  options: readonly T[];
  picked: T | null;
  onPick: (option: T) => void;
  onClose: () => void;
};

/** One of a few, drawn over the page. */
export function ChoiceMenu<T extends string>({ title, options, picked, onPick, onClose }: Props<T>) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);

  return (
    <View accessibilityViewIsModal onAccessibilityEscape={onClose} style={styles.cover}>
      <Animated.View entering={FadeIn.duration(150)} style={styles.veil}>
        <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.duration(220)}
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.grabber} />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <ScrollView accessibilityRole="radiogroup" accessibilityLabel={title} bounces={false} style={styles.rows}>
          {options.map((option, index) => (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: option === picked }}
              android_ripple={{ color: colors.soft }}
              onPress={() => {
                onPick(option);
                onClose();
              }}
              style={({ pressed }) => [
                styles.row,
                index > 0 && styles.divided,
                pressed && Platform.OS !== 'android' && styles.pressed,
              ]}>
              <Text style={styles.label}>{option}</Text>
              {option === picked && <Icon name="clear" size={26} color="accent" filled />}
            </Pressable>
          ))}
        </ScrollView>
        <Button label="Cancel" kind="secondary" onPress={onClose} />
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  cover: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: colors.pageVeil },
  sheet: {
    maxHeight: '85%',
    paddingTop: 10,
    paddingHorizontal: 16,
    gap: 12,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.screen,
  },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.disabled },
  title: { marginTop: 6, marginHorizontal: 4, fontSize: 20, fontWeight: '700', color: colors.text },
  rows: { flexGrow: 0, borderRadius: 22, backgroundColor: colors.card },
  row: { minHeight: 54, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  label: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text },
}));
