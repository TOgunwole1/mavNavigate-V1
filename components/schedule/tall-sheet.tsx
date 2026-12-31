import type { ReactNode } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Grabber } from '@/components/ui/grabber';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles } from '@/hooks/useColors';

const ios = Platform.OS === 'ios';

type Props = {
  title: string;
  onClose: () => void;
  /** Buttons that stay at the bottom. */
  footer: ReactNode;
  /** The children bring their own list. */
  ownList?: boolean;
  children: ReactNode;
};

/** The frame of the schedule screens that fill the screen: a tall sheet on iPhone, a whole screen on Android. */
export function TallSheet({ title, onClose, footer, ownList = false, children }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: ios ? 24 : insets.top + 8 }]}>
      <Grabber />
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <RoundButton icon="close" label="Close" plain={!ios} onPress={onClose} />
      </View>
      {ownList ? (
        <View style={styles.fill}>{children}</View>
      ) : (
        <ScrollView
          style={styles.fill}
          // Android makes the window smaller for the keyboard by itself.
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
      )}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>{footer}</View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  top: { paddingHorizontal: 16, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    flex: 1,
    paddingLeft: 4,
    fontSize: ios ? 26 : 28,
    fontWeight: ios ? '700' : '600',
    color: colors.text,
  },
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 16 },
  footer: { paddingTop: 10, paddingHorizontal: 16, gap: 10 },
}));
