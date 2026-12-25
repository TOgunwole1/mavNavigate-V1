import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Colors, type ColorName } from '@/constants/theme';
import { crossingName, crossingText, inOrder, type Crossing, type CrossingLook } from '@/lib/pulse';

const ios = Platform.OS === 'ios';

const LOOKS: Record<CrossingLook, { box: ColorName; name: ColorName; state: ColorName }> = {
  blocked: { box: 'danger', name: 'white', state: 'white' },
  unsure: { box: 'dangerSoft', name: 'dangerText', state: 'dangerText' },
  clear: { box: ios ? 'white' : 'surface', name: 'text', state: 'clear' },
  none: { box: ios ? 'white' : 'surface', name: 'text', state: 'textSecondary' },
};

/** The six rail crossings. They're listed here and never put on the map. */
type Props = { crossings: Crossing[]; onPress: (placeId: number) => void };

export function Crossings({ crossings, onPress }: Props) {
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
            android_ripple={{ color: Colors.soft }}
            style={({ pressed }) => [
              styles.crossing,
              { backgroundColor: Colors[box] },
              ios && pressed && styles.pressed,
            ]}>
            <Text style={[styles.name, { color: Colors[name] }]}>{crossingName(crossing)}</Text>
            <View style={styles.state}>
              {look === 'blocked' && <Icon name="crossing" size={15} color="white" filled />}
              {look === 'clear' && <Icon name="clear" size={15} color="clear" filled />}
              <Text style={[styles.stateText, { color: Colors[state] }]}>{text}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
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
});
