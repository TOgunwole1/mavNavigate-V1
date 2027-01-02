import { useRouter } from 'expo-router';
import { Alert, Platform, Pressable, Text, View } from 'react-native';

import { Row, Rows } from '@/components/pulse/sheet';
import { TallSheet } from '@/components/schedule/tall-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Colors } from '@/constants/theme';
import { makeStyles } from '@/hooks/useColors';
import { removeSchedule, showSchedule, useSchedule } from '@/hooks/useSchedule';
import { BUILDINGS } from '@/lib/buildings';
import { startDraft } from '@/lib/class-draft';
import { classColors, questions, whenText, type MyClass } from '@/lib/my-schedule';

/** Where a class meets, or why it isn't on the map. */
function placeText({ place }: MyClass) {
  if (place.kind === 'building')
    return [BUILDINGS[place.building].name.replace(/ Building$/, ''), place.room].filter(Boolean).join(' ');
  return place.kind === 'online' ? 'Not on the map' : 'No building yet, so not on the map';
}

function linesOf(one: MyClass) {
  const when = whenText(one);
  return [one.place.kind === 'online' ? ['Online', when].filter(Boolean).join(' · ') : when, placeText(one)].filter(Boolean);
}

/** Every class, with what couldn't be read asked first. Each change is saved at once. */
export default function ClassesScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { classes } = useSchedule();
  const asked = questions(classes);
  const known = classes.filter((one) => !asked.some((question) => question.one === one));
  const colors = classColors(classes);

  const edit = (one: MyClass | null) => {
    startDraft(one);
    router.navigate('/class');
  };
  const remove = () => {
    const now = () => {
      void removeSchedule();
      router.dismissTo('/map');
    };
    // A browser has no such question.
    if (Platform.OS === 'web') now();
    else
      Alert.alert('Remove my schedule?', 'All your classes will be deleted from this phone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: now },
      ]);
  };

  return (
    <TallSheet
      title="Check your classes"
      onClose={() => router.dismissTo('/map')}
      footer={
        <Button
          label="Show on the map"
          disabled={classes.length === 0}
          onPress={() => {
            void showSchedule(true);
            router.dismissTo('/map');
          }}
        />
      }>
      {asked.map(({ one, missing }) => {
        const onlyPlace = missing.length === 1 && missing[0] === 'building';
        const seen = one.place.kind === 'unread' && missing.includes('building') ? one.place.seen : null;
        const time = missing.filter((part) => part !== 'building').join(' and ');
        return (
          <View key={one.id} style={styles.question}>
            <View style={styles.asked}>
              <Icon name="question" size={26} color="onBright" />
              <View style={styles.words}>
                <Text accessibilityRole="header" style={styles.ask}>
                  {onlyPlace ? `Where is ${one.course}?` : `When is ${one.course}?`}
                </Text>
                {whenText(one) !== '' && <Text style={styles.detail}>{whenText(one)}</Text>}
                {time !== '' && <Text style={styles.detail}>We don’t know the {time}.</Text>}
                {missing.includes('building') && (
                  <Text style={styles.detail}>
                    {seen ? `We couldn’t read the building: “${seen}”.` : 'We don’t know the building.'}
                  </Text>
                )}
              </View>
            </View>
            <Button
              small
              kind="onSoft"
              label={onlyPlace ? 'Choose the building' : 'Fill it in'}
              spoken={`${onlyPlace ? 'Choose the building' : 'Fill it in'}, ${one.course}`}
              onPress={() =>
                onlyPlace ? router.navigate({ pathname: '/class-building', params: { id: one.id } }) : edit(one)
              }
            />
          </View>
        );
      })}
      {known.length > 0 && (
        <>
          <Text accessibilityRole="header" style={styles.count}>
            {known.length}
            {asked.length > 0 ? ' more' : ''} {known.length === 1 ? 'class' : 'classes'}
          </Text>
          <Rows>
            {known.map((one, index) => (
              <Row
                key={one.id}
                first={index === 0}
                start={<View style={[styles.color, { backgroundColor: Colors[colors.get(one.id)!] }]} />}
                title={one.course}
                lines={linesOf(one)}
                end={<Icon name="edit" size={20} color="textSecondary" />}
                onPress={() => edit(one)}
              />
            ))}
          </Rows>
        </>
      )}
      {classes.length === 0 && <Text style={styles.none}>You have no classes here yet.</Text>}
      <Pressable
        accessibilityRole="button"
        onPress={() => edit(null)}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Icon name="add" size={20} color="accent" />
        <Text style={styles.add}>Add a class</Text>
      </Pressable>
      {classes.length > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={remove}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={styles.remove}>Remove my schedule</Text>
        </Pressable>
      )}
    </TallSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  question: {
    marginBottom: 14,
    padding: 16,
    paddingTop: 14,
    gap: 12,
    borderRadius: 22,
    backgroundColor: colors.orangeSoft,
  },
  asked: { flexDirection: 'row', gap: 12 },
  words: { flex: 1, gap: 2 },
  ask: { fontSize: 16, lineHeight: 21, fontWeight: '700', color: colors.onBright },
  detail: { fontSize: 14, lineHeight: 20, color: colors.onBright },
  count: { marginTop: 4, marginHorizontal: 4, marginBottom: 8, fontSize: 15, fontWeight: '600', color: colors.text },
  color: { width: 14, height: 40, borderRadius: 7 },
  none: { marginTop: 8, fontSize: 16, textAlign: 'center', color: colors.textSecondary },
  link: { minHeight: 48, marginTop: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressed: { opacity: 0.6 },
  add: { fontSize: 16, fontWeight: '600', color: colors.accent },
  remove: { fontSize: 16, fontWeight: '600', color: colors.errorText },
}));
