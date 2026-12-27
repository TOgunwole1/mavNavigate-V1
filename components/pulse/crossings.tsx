import { Platform, Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { type ColorName } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import { crossingName, crossingText, inOrder, type Crossing, type CrossingLook } from '@/lib/pulse';

const ios = Platform.OS === 'ios';

const LOOKS: Record<CrossingLook, { box: ColorName; name: ColorName; state: ColorName }> = {
  blocked: { box: 'danger', name: 'white', state: 'white' },
  unsure: { box: 'dangerSoft', name: 'dangerText', state: 'dangerText' },
  clear: { box: 'card', name: 'text', state: 'clearText' },
  none: { box: 'card', name: 'text', state: 'textSecondary' },
};

/** The six rail crossings. They're listed here and never put on the map. */
type Props = { crossings: Crossing[]; onPress: (placeId: number) => void };

export function Crossings({ crossings, onPress }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.crossings}>
      {inOrder(crossings).map((crossing) => {
        const { look, text } = crossingText(crossing);
        const { box, name, state } = LOOKS[look];
        return (
          <Pressable
            key={crossing.placeId}
            accessibilityRole="button"
            accessibilityLabel={`${crossingName(crossing)} crossing, ${text}`}
            onPress={() => onPress(crossing.placeId)}
            android_ripple={{ color: colors.soft }}
            style={({ pressed }) => [
              styles.crossing,
              { backgroundColor: colors[box] },
              ios && pressed && styles.pressed,
            ]}>
            <Text style={[styles.name, { color: colors[name] }]}>{crossingName(crossing)}</Text>
            <View style={styles.state}>
              {look === 'blocked' && <Icon name="crossing" size={15} color="white" filled />}
              {look === 'clear' && <Icon name="clear" size={15} color="clearText" filled />}
              <Text style={[styles.stateText, { color: colors[state] }]}>{text}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  crossings: { flexDirection: 'row', flexWrap: 'wrap', gap: ios ? 8 : 4 },
  // Three across, and fewer when large text needs the room.
  crossing: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 64,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.7 },
  name: { fontSize: 16, fontWeight: '600' },
  state: { marginTop: 3, flexDirection: 'row', alignItems: 'center', gap: 4 },
  stateText: { flexShrink: 1, fontSize: 13, fontWeight: '600' },
}));
