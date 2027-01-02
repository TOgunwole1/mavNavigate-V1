import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Switch, Text, View } from 'react-native';

import { Row, Rows } from '@/components/pulse/sheet';
import { TallSheet } from '@/components/schedule/tall-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { Settings } from '@/constants/settings';
import { makeStyles, useColors } from '@/hooks/useColors';
import { addClasses, changeClass, removeClass } from '@/hooks/useSchedule';
import { BUILDINGS } from '@/lib/buildings';
import { changeDraft, useDraft } from '@/lib/class-draft';
import {
  classFrom,
  DAY_NAMES,
  formProblem,
  halfShown,
  shortDay,
  typedTimes,
  type ClassForm,
} from '@/lib/my-schedule';

const { courseMost, roomMost } = Settings.schedule;
const SUNDAY = 6;

/** Types a new class, or changes or removes one. `startDraft` says which. */
export default function ClassScreen() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const form = useDraft();
  const [tried, setTried] = useState(false);
  const { id, course, days, online, place, room } = form;
  const problem = formProblem(form);
  const times = typedTimes(form);

  const save = () => {
    setTried(true);
    if (problem) return;
    void (id === null ? addClasses([classFrom(form)]) : changeClass(id, classFrom(form)));
    // From "Type them in" there is no list under this yet, so it takes this screen's place.
    router.dismissTo('/classes');
  };

  const timeField = (label: string, key: 'start' | 'end', example: string) => {
    const half = halfShown(times[key], form[key]);
    const other = half === 'AM' ? 'PM' : 'AM';
    return (
      <View style={styles.half}>
        <TextField
          label={label}
          defaultValue={form[key].text}
          placeholder={example}
          keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default'}
          autoCorrect={false}
          maxLength={8}
          onChangeText={(text) => changeDraft({ [key]: { ...form[key], text } })}
          end={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${half ?? 'AM or PM'}. Change to ${other}`}
              hitSlop={10}
              // Takes out a typed "am", which would win over the button.
              onPress={() =>
                changeDraft({ [key]: { text: form[key].text.replace(/\s*[ap]\.?\s*(m\.?)?$/i, ''), half: other } })
              }
              style={({ pressed }) => [styles.meridiem, pressed && styles.pressed]}>
              <Text style={styles.meridiemText}>{half ?? 'AM'}</Text>
            </Pressable>
          }
        />
      </View>
    );
  };

  const building = place.kind === 'building' ? BUILDINGS[place.building].name : null;
  return (
    <TallSheet
      title="Class"
      onClose={() => router.back()}
      footer={
        <>
          {tried && problem && (
            <Text accessibilityRole="alert" style={styles.problem}>
              {problem}
            </Text>
          )}
          <Button label="Save class" onPress={save} />
          {id !== null && (
            <Button
              label="Remove class"
              kind="softDanger"
              onPress={() => {
                void removeClass(id);
                router.dismissTo('/classes');
              }}
            />
          )}
        </>
      }>
      <View style={styles.fields}>
        <TextField
          label="Class"
          defaultValue={course}
          placeholder="CSE 1310"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={courseMost}
          onChangeText={(text) => changeDraft({ course: text })}
        />
        <View>
          <Text style={styles.label}>Days</Text>
          <View style={styles.row}>
            {DAY_NAMES.map((name, day) => {
              // Few classes meet on a Sunday, so it shows only when one was read.
              if (day === SUNDAY && !days.includes(SUNDAY)) return null;
              const on = days.includes(day);
              return (
                <Pressable
                  key={name}
                  accessibilityRole="checkbox"
                  accessibilityLabel={name}
                  accessibilityState={{ checked: on }}
                  onPress={() => changeDraft({ days: toggled(days, day) })}
                  style={({ pressed }) => [styles.day, on && styles.chosen, pressed && styles.pressed]}>
                  <Text maxFontSizeMultiplier={1.2} style={[styles.dayText, on && styles.chosenText]}>
                    {shortDay(day)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.times}>
          {timeField('Starts', 'start', '10:00')}
          {timeField('Ends', 'end', '11:20')}
        </View>
        {!online && (
          <>
            <View>
              <Text style={styles.label}>Building</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Building: ${building ?? 'not chosen'}`}
                onPress={() => router.navigate('/class-building')}
                style={({ pressed }) => [styles.building, pressed && styles.pressed]}>
                <Text style={[styles.buildingText, !building && styles.empty]}>
                  {building ?? (place.kind === 'not set' ? 'I don’t know yet' : 'Choose the building')}
                </Text>
                <Icon name="open" size={18} color="textSecondary" />
              </Pressable>
            </View>
            <TextField
              label="Room (optional)"
              defaultValue={room}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={roomMost}
              onChangeText={(text) => changeDraft({ room: text })}
            />
          </>
        )}
        <Rows>
          <Row
            first
            icon={{ name: 'public', circle: 'tint', on: 'heading' }}
            title="Online class"
            lines={['Not on the map']}
            end={
              <Switch
                accessibilityLabel="Online class"
                value={online}
                onValueChange={(on) => changeDraft({ online: on })}
                trackColor={{ true: colors.blue, false: colors.disabled }}
                thumbColor={colors.white}
              />
            }
          />
        </Rows>
      </View>
    </TallSheet>
  );
}

const toggled = (days: ClassForm['days'], day: number) =>
  days.includes(day) ? days.filter((one) => one !== day) : [...days, day];

const useStyles = makeStyles((colors) => ({
  fields: { gap: 18 },
  label: { marginHorizontal: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  row: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    minHeight: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  chosen: { backgroundColor: colors.blue },
  dayText: { fontSize: 15, fontWeight: '600', color: colors.heading },
  chosenText: { color: colors.white },
  pressed: { opacity: 0.6 },
  times: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  meridiem: {
    minWidth: 48,
    minHeight: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tint,
  },
  meridiemText: { fontSize: 15, fontWeight: '700', color: colors.heading },
  building: {
    minHeight: 56,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  buildingText: { flex: 1, paddingVertical: 12, fontSize: 17, color: colors.text },
  empty: { color: colors.textSecondary },
  problem: { fontSize: 15, textAlign: 'center', color: colors.errorText },
}));
