import { useEffect } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { makeStyles, useColors } from '@/hooks/useColors';

type Props = {
  onDelete?: () => void;
  onBlock: () => void;
  onReport?: () => void;
  /** What there is to report. */
  reportLabel?: string;
  onClose: () => void;
};

/** What the three dots on a chat open, drawn over the page, just under them. */
export function ChatMenu({ onDelete, onBlock, onReport, reportLabel = 'Report chat', onClose }: Props) {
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

  const choices: { label: string; icon: IconName; danger?: boolean; onPress: () => void }[] = [
    ...(onDelete ? [{ label: 'Delete chat', icon: 'delete' as const, onPress: onDelete }] : []),
    { label: 'Block user', icon: 'block', onPress: onBlock },
    ...(onReport ? [{ label: reportLabel, icon: 'flag' as const, danger: true, onPress: onReport }] : []),
  ];
  return (
    <View accessibilityViewIsModal onAccessibilityEscape={onClose} style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the menu" onPress={onClose} style={StyleSheet.absoluteFill} />
      <Animated.View entering={FadeIn.duration(120)} style={[styles.menu, { top: insets.top + 56 }]}>
        <View style={styles.rows}>
          {choices.map(({ label, icon, danger, onPress }, index) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              android_ripple={{ color: colors.soft }}
              onPress={() => {
                onClose();
                onPress();
              }}
              style={({ pressed }) => [
                styles.row,
                index > 0 && styles.divided,
                pressed && Platform.OS !== 'android' && styles.pressed,
              ]}>
              <Text style={[styles.label, danger && styles.danger]}>{label}</Text>
              <Icon name={icon} size={22} color={danger ? 'errorText' : 'text'} />
            </Pressable>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  menu: {
    position: 'absolute',
    right: 16,
    minWidth: 226,
    borderRadius: 22,
    backgroundColor: colors.card,
    boxShadow: '0 8px 30px rgba(6, 31, 51, 0.28)',
  },
  rows: { borderRadius: 22, overflow: 'hidden' },
  row: { minHeight: 54, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  label: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text },
  danger: { color: colors.errorText },
}));
