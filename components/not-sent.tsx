import { Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { makeStyles } from '@/hooks/useColors';

type Props = {
  /** Said when no photo is to blame: "Your post wasn’t sent". */
  title: string;
  error: string;
  /** The photo the service refused, counted from 1. */
  refused: number | null;
};

/** On top of a post or a listing that couldn't be sent. The draft stays. */
export function NotSent({ title, error, refused }: Props) {
  const styles = useStyles();
  return (
    <View accessibilityRole="alert" style={styles.failed}>
      <Icon name="closedPath" size={24} color="dangerText" filled />
      <View style={styles.words}>
        <Text style={styles.title}>{refused ? `Photo ${refused} can’t be posted` : title}</Text>
        <Text style={styles.text}>{refused ? 'Remove it or choose another.' : error} Everything is saved here.</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  failed: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.dangerSoft,
  },
  words: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: colors.dangerText },
  text: { fontSize: 15, lineHeight: 21, color: colors.dangerText },
}));
