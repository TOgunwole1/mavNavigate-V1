import { Link } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { makeStyles, useColors } from '@/hooks/useColors';
import type { FoodPlace, FoodStatus } from '@/lib/food';

type Props = {
  place: FoodPlace;
  /** Null when today's hours aren't known for any place. */
  status: FoodStatus | null;
  /** False under a heading that already names the building. */
  showBuilding: boolean;
  first: boolean;
};

/** A place to eat. Opens its page. */
export function FoodRow({ place, status, showBuilding, first }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const where = showBuilding ? place.building : place.spot;
  return (
    <Link href={`/food/${place.id}`} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[place.name, status?.text, place.food, where]
          .filter(Boolean)
          .join(', ')}
        android_ripple={{ color: colors.soft }}
        style={StyleSheet.flatten([styles.row, !first && styles.line])}>
        <View style={styles.text}>
          <Text style={styles.name}>{place.name}</Text>
          <Text style={styles.detail}>{place.food}</Text>
          {where && <Text style={styles.detail}>{where}</Text>}
          {status && (
            <Text style={[styles.status, status.state === 'open' && styles.open]}>
              {status.text}
            </Text>
          )}
        </View>
        <Icon name="open" size={18} color="textSecondary" />
      </Pressable>
    </Link>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    minHeight: 60,
    paddingVertical: 12,
    paddingHorizontal: Platform.select({ android: 16, default: 14 }),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  detail: { fontSize: 14, color: colors.textSecondary },
  status: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  open: { color: colors.clearText },
}));
