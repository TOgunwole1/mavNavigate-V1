import { useFocusEffect } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RoundButton } from '@/components/ui/round-button';
import { makeStyles } from '@/hooks/useColors';

type Props = {
  title: string;
  intro?: string;
  /** Closing leaves for good; back goes to what came before. */
  leave: 'close' | 'back';
  onLeave: () => void;
  /** At the end of the top bar. */
  end?: ReactNode;
  /** Said above the buttons when sending failed. */
  error?: string | null;
  /** Buttons that stay at the bottom, above the keyboard. */
  footer?: ReactNode;
  children?: ReactNode;
};

/** The layout of the sign-in and account screens. */
export function FormPage({ title, intro, leave, onLeave, end, error, footer, children }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  // Android's own Back does what the arrow does. For a cross, the screen just closes.
  useFocusEffect(
    useCallback(() => {
      if (leave === 'close') return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onLeave();
        return true;
      });
      return () => back.remove();
    }, [leave, onLeave])
  );

  return (
    // Android already shrinks the window for the keyboard. Padding too would squash the page.
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <RoundButton
          icon={leave}
          label={leave === 'close' ? 'Close' : 'Back'}
          plain={Platform.OS === 'android'}
          onPress={onLeave}
        />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {end}
      </View>
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        {intro && <Text style={styles.intro}>{intro}</Text>}
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        {footer}
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { flex: 1, backgroundColor: colors.screen },
  top: { paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 24, lineHeight: 29, fontWeight: '700', color: colors.text },
  scroll: { flex: 1 },
  content: { paddingTop: 6, paddingHorizontal: 16, paddingBottom: 16, gap: 22 },
  intro: { fontSize: 17, lineHeight: 25, color: colors.text },
  footer: { paddingTop: 8, paddingHorizontal: 16, gap: 8 },
  error: { marginHorizontal: 4, fontSize: 15, lineHeight: 21, color: colors.errorText },
}));
