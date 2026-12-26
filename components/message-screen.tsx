import type { ReactNode } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { makeStyles } from '@/hooks/useColors';

type MessageProps = {
  icon: IconName;
  heading: string;
  body?: string;
  /** Buttons, most important first. */
  children?: ReactNode;
};

type Props = MessageProps & { title: string; subtitle?: string };

/** The layout shared by the signed out, nothing yet, no match and didn't load screens. */
export function MessageScreen({ title, subtitle, ...message }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.screen}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 100 },
      ]}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      <Message {...message} />
    </ScrollView>
  );
}

export function Message({ icon, heading, body, children }: MessageProps) {
  const styles = useStyles();
  return (
    <View style={styles.message}>
      <View style={styles.circle}>
        <Icon name={icon} size={64} filled />
      </View>
      <Text accessibilityRole="header" style={styles.heading}>
        {heading}
      </Text>
      {body && <Text style={styles.body}>{body}</Text>}
      {children && <View style={styles.actions}>{children}</View>}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.screen },
  content: { flexGrow: 1, paddingHorizontal: Platform.select({ android: 20, default: 18 }) },
  title: {
    fontSize: Platform.select({ android: 34, default: 32 }),
    fontWeight: Platform.select({ android: '600', default: '700' }),
    color: colors.text,
  },
  subtitle: { marginTop: 4, fontSize: 17, color: colors.textSecondary },
  message: { marginTop: 80, paddingHorizontal: 10, alignItems: 'center' },
  circle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    marginTop: 26,
    fontSize: 25,
    lineHeight: 30,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  body: {
    marginTop: 8,
    fontSize: 17,
    lineHeight: 25,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  actions: { alignSelf: 'stretch', marginTop: 28, gap: 10 },
}));
