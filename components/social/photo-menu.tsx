import { useEffect } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { makeStyles, useColors } from '@/hooks/useColors';

type Props = { onChoose: () => void; onRemove: () => void; onClose: () => void };

/**
 * Change or remove the profile photo. Drawn in the page, not as a sheet of its own: on iPhone the
 * photo picker can't open while another sheet is still closing.
 */
export function PhotoMenu({ onChoose, onRemove, onClose }: Props) {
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

  const pressed = Platform.OS === 'android' ? undefined : styles.pressed;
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
          Profile photo
        </Text>
        <View style={styles.rows}>
          <Pressable
            accessibilityRole="button"
            android_ripple={{ color: colors.soft }}
            onPress={onChoose}
            style={(state) => [styles.row, state.pressed && pressed]}>
            <Icon name="photo" color="text" />
            <Text style={styles.label}>Choose another photo</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            android_ripple={{ color: colors.soft }}
            onPress={onRemove}
            style={(state) => [styles.row, styles.divided, state.pressed && pressed]}>
            <Icon name="delete" color="errorText" />
            <Text style={[styles.label, styles.remove]}>Remove photo</Text>
          </Pressable>
        </View>
        <Button label="Cancel" kind="secondary" onPress={onClose} />
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  cover: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: colors.pageVeil },
  sheet: {
    paddingTop: 10,
    paddingHorizontal: 16,
    gap: 12,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.screen,
  },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.disabled },
  title: { marginTop: 6, marginHorizontal: 4, fontSize: 20, fontWeight: '700', color: colors.text },
  rows: { borderRadius: 22, overflow: 'hidden', backgroundColor: colors.card },
  row: { minHeight: 60, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  label: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text },
  remove: { color: colors.errorText },
}));
