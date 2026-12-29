import type { ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { Avatar, MyAvatar } from '@/components/avatar';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon-names';
import { makeStyles, useColors } from '@/hooks/useColors';
import { agoText, type Author, type Post } from '@/lib/social';

const android = Platform.OS === 'android';

type BylineProps = {
  author: Author;
  postedAt: string;
  now: number;
  mine: boolean;
  hidden: boolean;
  /** Only the full post says who can see it. */
  visibleTo?: Post['visibleTo'];
  /** Opens the author's profile. */
  onPress?: () => void;
  /** At the end of the line. */
  more?: ReactNode;
};

/** Who wrote a post, and when. Only its author sees that it's hidden. */
export function Byline({ author, postedAt, now, mine, hidden, visibleTo, onPress, more }: BylineProps) {
  const styles = useStyles();
  const audience = visibleTo === 'students' ? 'All students can see it' : 'Only connections can see it';
  const label = [author.alias, agoText(postedAt, now), visibleTo && audience, hidden && 'Reported by students, hidden'];
  return (
    <View>
      <View style={styles.line}>
      <Pressable
        accessible
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={label.filter(Boolean).join(', ')}
        accessibilityHint={onPress ? 'Opens their profile' : undefined}
        disabled={!onPress}
        onPress={onPress}
        style={styles.byline}>
        {mine ? (
          <MyAvatar alias={author.alias} size={32} photo={author.photo} />
        ) : (
          <Avatar alias={author.alias} size={32} studentId={author.studentId} photo={author.photo} />
        )}
        <Text numberOfLines={1} style={styles.when}>
          <Text style={styles.alias}>{author.alias}</Text> · {agoText(postedAt, now)}
        </Text>
        {visibleTo && (
          <Icon name={visibleTo === 'students' ? 'public' : 'social'} size={14} color="textSecondary" />
        )}
      </Pressable>
      {more}
      </View>
      {hidden && <Text style={styles.hidden}>Reported by students · Hidden</Text>}
    </View>
  );
}

type PillProps = {
  icon: IconName;
  text: string;
  label: string;
  hint?: string;
  selected?: boolean;
  onPress: () => void;
};

/** The rounded buttons under a post: like, comments and its building. */
export function Pill({ icon, text, label, hint, selected, onPress }: PillProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={selected === undefined ? undefined : { selected }}
      hitSlop={4}
      android_ripple={{ color: colors.soft }}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, !android && pressed && styles.pressed]}>
      <Icon name={icon} size={20} color="heading" filled={selected} />
      <Text numberOfLines={1} style={styles.pillText}>
        {text}
      </Text>
    </Pressable>
  );
}

export const LikePill = ({ count, on, onPress }: { count: number; on: boolean; onPress: () => void }) => (
  <Pill icon="like" text={`${count}`} label={`Like, ${count}`} selected={on} onPress={onPress} />
);

const useStyles = makeStyles((colors) => ({
  // The dots have room around them to tap, so they reach past the edge.
  line: { marginRight: -12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  byline: { flexShrink: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9 },
  when: { flexShrink: 1, fontSize: 14, color: colors.textSecondary },
  alias: { fontWeight: '600', color: colors.text },
  hidden: { marginBottom: 4, fontSize: 14, fontWeight: '600', color: colors.errorText },
  pill: {
    minHeight: 40,
    maxWidth: '100%',
    flexShrink: 1,
    paddingLeft: 12,
    paddingRight: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: android ? colors.tint : colors.fill,
  },
  pressed: { opacity: 0.6 },
  pillText: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: colors.heading },
}));
