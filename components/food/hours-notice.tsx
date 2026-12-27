import { Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { makeStyles } from '@/hooks/useColors';
import { FOOD_TERM } from '@/lib/food-places';

/** Shows between semesters and on holidays, when the hours aren't for today. */
export function HoursNotice() {
  const styles = useStyles();
  return (
    <View style={styles.notice}>
      <Icon name="time" size={22} color="heading" />
      <View style={styles.text}>
        <Text style={styles.title}>Today’s hours aren’t known</Text>
        <Text style={styles.body}>
          The hours here are for {FOOD_TERM.name}, without its breaks. Check before you go.
        </Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.tint,
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  body: { fontSize: 14, lineHeight: 19, color: colors.text },
}));
