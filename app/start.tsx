import { getForegroundPermissionsAsync } from 'expo-location';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BuildingRow } from '@/components/building-row';
import { Message } from '@/components/message-screen';
import { SearchField, type SearchFieldHandle } from '@/components/search-field';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Grabber } from '@/components/ui/grabber';
import { RoundButton } from '@/components/ui/round-button';
import { makeStyles, useColors } from '@/hooks/useColors';
import { searchBuildings } from '@/lib/buildings';
import { milesText } from '@/lib/campus-coordinates';
import { showMyPosition, useMyPosition } from '@/lib/my-position';
import { changeTrip } from '@/lib/trip';

const ios = Platform.OS === 'ios';

/** Where the route starts: the student's position, or a building. */
export default function StartScreen() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const position = useMyPosition(false);
  const field = useRef<SearchFieldHandle>(null);
  const [text, setText] = useState('');
  const results = useMemo(() => searchBuildings(text), [text]);
  const away = position.status === 'on' && position.metersAway > 0;

  const startHere = async () => {
    const allowed = await getForegroundPermissionsAsync().catch(() => null);
    if (allowed?.granted) {
      // The directions sheet takes the position as soon as there is one.
      changeTrip({ from: null });
      showMyPosition();
      router.back();
    } else router.replace({ pathname: '/location', params: { route: '1' } });
  };

  return (
    <View style={[styles.screen, { paddingTop: ios ? 24 : insets.top + 8 }]}>
      <Grabber />
      <View style={styles.top}>
        <RoundButton icon="back" label="Back" plain={!ios} onPress={() => router.back()} />
        <Text accessibilityRole="header" style={styles.title}>
          Start from
        </Text>
        <RoundButton
          icon="close"
          label="Close"
          plain={!ios}
          onPress={() => router.dismissTo('/map')}
        />
      </View>
      <SearchField
        ref={field}
        placeholder="Search buildings"
        onChangeText={setText}
      />
      <FlatList
        data={results}
        keyExtractor={(building) => String(building.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingTop: 14, paddingBottom: insets.bottom + 24 }}
        ListHeaderComponent={
          text === '' ? (
            <>
              {away && (
                <View style={styles.notice}>
                  <Icon name="place" size={24} color="text" />
                  <Text style={styles.noticeText}>
                    You’re off campus. Start from where you are, or pick a building.
                  </Text>
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => void startHere()}
                android_ripple={{ color: colors.soft }}
                style={styles.here}>
                <View style={styles.circle}>
                  <Icon name="myPosition" size={22} color="white" filled />
                </View>
                <View>
                  <Text style={styles.hereTitle}>My location</Text>
                  {away && (
                    <Text style={styles.hereText}>{milesText(position.metersAway)} from campus</Text>
                  )}
                </View>
              </Pressable>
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
            first={index === 0 && text !== ''}
            last={index === results.length - 1}
            onPress={() => {
              changeTrip({ from: { kind: 'building', id: item.id } });
              router.back();
            }}
          />
        )}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  title: { flex: 1, fontSize: 26, fontWeight: ios ? '700' : '600', color: colors.text },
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
  noticeText: { flex: 1, fontSize: 15, lineHeight: 21, color: colors.text },
  here: {
    minHeight: 64,
    paddingVertical: 9,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    backgroundColor: colors.card,
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blue,
  },
  hereTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  hereText: { fontSize: 14, color: colors.textSecondary },
}));
