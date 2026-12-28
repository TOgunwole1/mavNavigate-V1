import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles } from '@/hooks/useColors';
import type { Author } from '@/lib/social';

const android = Platform.OS === 'android';

type Props = {
  other: Author | null;
  /** Under the alias. */
  small?: string;
  /** At the end. */
  children?: ReactNode;
};

/** The top of a chat, and of a first message: who it's with. Tapping them opens their profile. */
export function ChatTop({ other, small, children }: Props) {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
      <View style={!android && styles.raised}>
        <RoundButton icon="back" label="Back" plain={android} onPress={() => router.back()} />
      </View>
      {other && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${other.alias}’s profile`}
          onPress={() => router.navigate(`/student/${other.studentId}`)}
          style={styles.other}>
          <Avatar alias={other.alias} size={36} studentId={other.studentId} photo={other.photo} />
          <View style={styles.names}>
            <Text numberOfLines={1} style={styles.alias}>
              {other.alias}
            </Text>
            {small && <Text style={styles.small}>{small}</Text>}
          </View>
        </Pressable>
      )}
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  top: {
    paddingHorizontal: android ? 8 : 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  // White on white, so its edge needs a shadow.
  raised: { borderRadius: 24, boxShadow: '0 4px 14px rgba(6, 31, 51, 0.2)' },
  other: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  names: { flexShrink: 1 },
  alias: { fontSize: 17, fontWeight: '700', color: colors.text },
  small: { fontSize: 13, color: colors.textSecondary },
}));
