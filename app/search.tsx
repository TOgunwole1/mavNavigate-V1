import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BuildingRow } from '@/components/building-row';
import { Message } from '@/components/message-screen';
import { SearchField, type SearchFieldHandle } from '@/components/search-field';
import { Button } from '@/components/ui/button';
import { Grabber } from '@/components/ui/grabber';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles } from '@/hooks/useColors';
import { searchBuildings } from '@/lib/buildings';
import type { Building } from '@/lib/campus-model';
import { selectBuilding } from '@/lib/map-selection';
import { changeTrip, currentTrip } from '@/lib/trip';

const ios = Platform.OS === 'ios';

/** Finds a building by name or short name. Works with no connection. */
export default function SearchScreen() {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const field = useRef<SearchFieldHandle>(null);
  const [text, setText] = useState('');
  const results = useMemo(() => searchBuildings(text), [text]);

  const choose = (building: Building) => {
    if (currentTrip()) {
      changeTrip({ to: building.id });
      router.dismissTo('/directions');
      return;
    }
    selectBuilding({ id: building.id, center: true });
    // Goes back to a building's sheet that is already open, or else takes this screen's place.
    router.dismissTo('/building');
  };

  return (
    <View style={[styles.screen, { paddingTop: ios ? 24 : insets.top + 8 }]}>
      <Grabber />
      <View style={styles.top}>
        {!ios && <RoundButton icon="back" label="Back" plain onPress={() => router.back()} />}
        <View style={styles.field}>
          <SearchField
            ref={field}
            autoFocus
            placeholder="Where to?"
            onChangeText={setText}
          />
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
            emoji="noMatch"
            heading={`No building matches “${text.trim()}”`}
            body="Check the spelling, or try the building’s short name.">
            <Button label="Clear search" onPress={() => field.current?.clear()} />
          </Message>
        }
        renderItem={({ item, index }) => (
          <BuildingRow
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

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  field: { flex: 1 },
  count: { padding: 14, paddingLeft: 4, fontSize: 15, fontWeight: '600', color: colors.textSecondary },
}));
