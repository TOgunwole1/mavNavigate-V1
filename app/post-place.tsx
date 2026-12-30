import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BuildingRow } from '@/components/building-row';
import { Message } from '@/components/message-screen';
import { SearchField, type SearchFieldHandle } from '@/components/search-field';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles } from '@/hooks/useColors';
import { nearestFirst } from '@/lib/building-search';
import { searchPostPlaces, walkText } from '@/lib/buildings';
import type { Ground } from '@/lib/map-camera';
import { groundOnCampus } from '@/lib/my-position';
import { changeDraft } from '@/lib/new-post';

/**
 * The building a post is about, if any. The phone's own position only sorts the list and gives the
 * walking times, when the app already has permission. It's never sent.
 */
export default function PostPlaceScreen() {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const field = useRef<SearchFieldHandle>(null);
  const [text, setText] = useState('');
  const [here, setHere] = useState<Ground | null>(null);
  const [nearFirst, setNearFirst] = useState(false);
  const moved = useRef(false);
  const all = text.trim() === '';
  const results = useMemo(() => {
    const found = searchPostPlaces(text);
    return all && here && nearFirst ? nearestFirst(found, here) : found;
  }, [all, here, nearFirst, text]);

  useEffect(() => {
    let open = true;
    void groundOnCampus().then((ground) => {
      if (!open) return;
      setHere(ground);
      // The list doesn't change order once a finger has moved it.
      setNearFirst(!moved.current);
    });
    return () => {
      open = false;
    };
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.top}>
        <RoundButton icon="close" label="Close" plain={Platform.OS === 'android'} onPress={() => router.back()} />
        <Text accessibilityRole="header" style={styles.title}>
          Add a location
        </Text>
      </View>
      <SearchField ref={field} placeholder="Search campus buildings" onChangeText={setText} />
      <FlatList
        data={results}
        keyExtractor={(building) => String(building.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={() => {
          moved.current = true;
        }}
        contentContainerStyle={{ paddingTop: 14, paddingBottom: insets.bottom + 24 }}
        ListHeaderComponent={
          all ? (
            <>
              <View style={styles.notice}>
                <Icon name="myPosition" size={24} color="heading" filled />
                <Text style={styles.noticeText}>Readers see the building you pick, never where you are.</Text>
              </View>
              {here && nearFirst && (
                <Text accessibilityRole="header" style={styles.near}>
                  Near you
                </Text>
              )}
            </>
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
            walk={here ? walkText(item, here) : undefined}
            first={index === 0}
            last={index === results.length - 1}
            onPress={() => {
              changeDraft({ buildingName: item.name });
              router.back();
            }}
          />
        )}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, paddingHorizontal: 16, backgroundColor: colors.screen },
  top: { marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontSize: 24, fontWeight: '700', color: colors.text },
  notice: {
    marginBottom: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    backgroundColor: colors.tint,
  },
  near: { marginHorizontal: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  noticeText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
}));
