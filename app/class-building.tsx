import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { BuildingRow } from '@/components/building-row';
import { Message } from '@/components/message-screen';
import { TallSheet } from '@/components/schedule/tall-sheet';
import { SearchField, type SearchFieldHandle } from '@/components/search-field';
import { Button } from '@/components/ui/button';
import { makeStyles } from '@/hooks/useColors';
import { changeClass, useSchedule } from '@/hooks/useSchedule';
import { searchBuildings } from '@/lib/buildings';
import { changeDraft, useDraft } from '@/lib/class-draft';
import { roomSeen, whenText } from '@/lib/my-schedule';
import type { ClassPlace } from '@/lib/schedule';

/** Where a class meets: for the class with this `id`, or for the one being typed. */
export default function ClassBuildingScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { classes } = useSchedule();
  const draft = useDraft();
  const field = useRef<SearchFieldHandle>(null);
  const [text, setText] = useState('');
  const results = useMemo(() => searchBuildings(text), [text]);

  const asked = id === undefined ? undefined : classes.find((one) => one.id === Number(id));
  const place = asked?.place ?? draft.place;
  const seen = place.kind === 'unread' ? place.seen : null;
  const intro = [asked && [asked.course, whenText(asked)].filter(Boolean).join(', '), seen && `Your schedule says “${seen}”.`]
    .filter(Boolean)
    .join('\n');

  const choose = (next: ClassPlace) => {
    if (id === undefined) changeDraft({ place: next });
    else void changeClass(Number(id), { place: next });
    router.back();
  };

  return (
    <TallSheet
      ownList
      title="Choose the building"
      onClose={() => router.back()}
      footer={<Button label="I don’t know yet" kind="secondary" onPress={() => choose({ kind: 'not set' })} />}>
      <View style={styles.page}>
        {intro !== '' && <Text style={styles.intro}>{intro}</Text>}
        <SearchField ref={field} placeholder="Name or code" onChangeText={setText} />
        <FlatList
          data={results}
          keyExtractor={(building) => String(building.id)}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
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
              onPress={() => choose({ kind: 'building', building: item.id, room: roomSeen(place) })}
            />
          )}
        />
      </View>
    </TallSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { flex: 1, paddingHorizontal: 16 },
  intro: { marginHorizontal: 4, marginBottom: 14, fontSize: 15, lineHeight: 21, color: colors.textSecondary },
  list: { paddingTop: 14, paddingBottom: 16 },
}));
