import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { RoundButton } from '@/components/ui/round-button';
import { type ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';

const ios = Platform.OS === 'ios';

type SheetProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  onClose: () => void;
  /** The share of the screen that the list may take. */
  height?: number;
  /** Stays under the list while it scrolls. */
  footer?: ReactNode;
  children: ReactNode;
};

/** The frame of the Right now sheet, the lists that open from it, and the report sheets. */
export function Sheet({ title, subtitle, onBack, onClose, height: share = 0.66, footer, children }: SheetProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    // Without `collapsable`, iPhone finds the list directly in the sheet and stretches it over the title.
    <View collapsable={false} style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.top}>
        {onBack && <RoundButton icon="back" label="Back" plain={!ios} onPress={onBack} />}
        <View style={styles.names}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
        <RoundButton icon="close" label="Close" plain={!ios} onPress={onClose} />
      </View>
      {/* The sheet is as tall as what's in it, so the list needs a limit of its own. */}
      <ScrollView style={{ maxHeight: height * share }} contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </View>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.rows}>{children}</View>;
}

type RowProps = {
  title: string;
  /** One line of small text for each. */
  lines?: string[];
  /** Without a `circle`, only the icon shows. */
  icon?: { name: IconName; circle?: ColorName; on?: ColorName };
  /** The first row has no line above it. */
  first?: boolean;
  onPress?: () => void;
  /** Shows the arrow without an icon. A row with both an icon and `onPress` always has one. */
  arrow?: boolean;
  /** Before the words, in place of an icon. */
  start?: ReactNode;
  /** After the words. */
  end?: ReactNode;
  children?: ReactNode;
};

export function Row({ title, lines = [], icon, first = false, onPress, arrow = false, start, end, children }: RowProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessible={onPress !== undefined || !end}
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={({ pressed }) => [styles.row, !first && styles.divided, ios && pressed && styles.pressed]}>
      {icon?.circle && (
        <View style={[styles.circle, { backgroundColor: colors[icon.circle] }]}>
          <Icon name={icon.name} size={22} color={icon.on ?? 'white'} filled />
        </View>
      )}
      {icon && !icon.circle && (
        <View style={styles.plainIcon}>
          <Icon name={icon.name} size={27} color={icon.on ?? 'heading'} />
        </View>
      )}
      {start}
      <View style={styles.names}>
        <Text style={styles.rowTitle}>{title}</Text>
        {lines.map((line) => (
          <Text key={line} style={styles.rowText}>
            {line}
          </Text>
        ))}
        {children}
      </View>
      {end}
      {onPress && (icon || arrow) && <Icon name="open" size={ios ? 15 : 20} color="textSecondary" />}
    </Pressable>
  );
}

/** Said in place of a list that couldn't be loaded. */
export function Unreachable({ text, onRetry }: { text: string; onRetry: () => void }) {
  const styles = useStyles();
  return (
    <View style={styles.unreachable}>
      <Text accessibilityRole="alert" style={styles.unreachableText}>
        {text}
      </Text>
      <Button label="Try again" onPress={onRetry} />
    </View>
  );
}

export function Note({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.note}>{children}</Text>;
}

const useStyles = makeStyles((colors) => ({
  sheet: { paddingTop: 28 },
  top: { paddingHorizontal: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  names: { flex: 1 },
  title: {
    marginLeft: 4,
    fontSize: ios ? 26 : 28,
    fontWeight: ios ? '700' : '600',
    color: colors.text,
  },
  subtitle: { marginTop: 3, marginLeft: 4, fontSize: 14, color: colors.textSecondary },
  content: { paddingTop: 14, paddingHorizontal: 16 },
  footer: { paddingTop: 14, paddingHorizontal: 16 },
  rows: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  row: {
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plainIcon: { width: 30, alignItems: 'center' },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  rowText: { fontSize: 14, lineHeight: 19, color: colors.textSecondary },
  unreachable: { gap: 14, paddingVertical: 8 },
  unreachableText: { fontSize: 16, textAlign: 'center', color: colors.text },
  note: { marginTop: 14, fontSize: 14, textAlign: 'center', color: colors.textSecondary },
}));
