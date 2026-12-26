import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Colors } from '@/constants/theme';
import type { Building } from '@/lib/campus-model';

const ios = Platform.OS === 'ios';

type Props = {
  building: Building;
  first?: boolean;
  last?: boolean;
  onPress: () => void;
};

/** One building in a list. The first and last ones round the list's corners. */
export function BuildingRow({ building, first = false, last = false, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: Colors.soft }}
      style={({ pressed }) => [
        styles.row,
        first && styles.first,
        last && styles.last,
        ios && pressed && styles.pressed,
      ]}>
      <View style={styles.circle}>
        <Icon name="campus" size={22} />
      </View>
      <View style={styles.names}>
        <Text style={styles.name}>{building.name}</Text>
        {building.abbr && <Text style={styles.abbr}>{building.abbr}</Text>}
      </View>
      <Icon name="open" size={16} color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    paddingVertical: 9,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
    backgroundColor: ios ? Colors.white : Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.line,
  },
  first: { borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  last: { borderBottomLeftRadius: 22, borderBottomRightRadius: 22, borderBottomWidth: 0 },
  pressed: { opacity: 0.7 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tint,
  },
  names: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: Colors.text },
  abbr: { fontSize: 14, color: Colors.textSecondary },
});
