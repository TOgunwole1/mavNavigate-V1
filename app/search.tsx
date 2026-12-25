import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Message } from '@/components/message-screen';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { Colors } from '@/constants/theme';
import { searchBuildings } from '@/lib/buildings';
import type { Building } from '@/lib/campus-model';
import { selectBuilding } from '@/lib/map-selection';

const ios = Platform.OS === 'ios';

/** Finds a building by name or short name. Works with no connection. */
export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const results = useMemo(() => searchBuildings(text), [text]);

  const choose = (building: Building) => {
    selectBuilding({ id: building.id, center: true });
    // Goes back to a building's sheet that is already open, or else takes this screen's place.
    router.dismissTo('/building');
  };

  return (
    <View style={[styles.screen, { paddingTop: ios ? 24 : insets.top + 8 }]}>
      <View style={styles.top}>
        {!ios && <RoundButton icon="back" label="Back" plain onPress={() => router.back()} />}
        <View style={styles.field}>
          <Icon name="search" size={22} color="textSecondary" />
          <TextInput
            autoFocus
            accessibilityLabel="Search buildings"
            autoCorrect={false}
            placeholder="Where to?"
            placeholderTextColor={Colors.textSecondary}
            returnKeyType="search"
            style={styles.input}
            value={text}
            onChangeText={setText}
          />
          {text !== '' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clear}
              onPress={() => setText('')}>
              <Icon name="close" size={20} color="textSecondary" />
            </Pressable>
          )}
        </View>
        {ios && <RoundButton icon="close" label="Close" onPress={() => router.back()} />}
      </View>
      <FlatList
        data={results}
        keyExtractor={(building) => String(building.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        ListHeaderComponent={
          results.length > 0 ? (
            <Text accessibilityLiveRegion="polite" style={styles.count}>
              {results.length} {results.length === 1 ? 'building' : 'buildings'}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          <Message
            icon="search"
            heading={`No building matches “${text.trim()}”`}
            body="Check the spelling, or try the building’s short name.">
            <Button label="Clear search" onPress={() => setText('')} />
          </Message>
        }
        renderItem={({ item, index }) => (
          <Row
            building={item}
            first={index === 0}
            last={index === results.length - 1}
            onPress={() => choose(item)}
          />
        )}
      />
    </View>
  );
}

type RowProps = { building: Building; first: boolean; last: boolean; onPress: () => void };

function Row({ building, first, last, onPress }: RowProps) {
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
  screen: { flex: 1, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  field: {
    flex: 1,
    minHeight: Platform.select({ android: 56, default: 50 }),
    paddingLeft: 16,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 28,
    backgroundColor: ios ? Colors.white : Colors.surface,
    borderWidth: ios ? 1 : 0,
    borderColor: Colors.soft,
  },
  input: { flex: 1, minWidth: 0, paddingVertical: 10, fontSize: 17, color: Colors.text },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  count: { padding: 14, paddingLeft: 4, fontSize: 15, fontWeight: '600', color: Colors.textSecondary },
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
