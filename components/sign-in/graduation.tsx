import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { FormPage } from '@/components/form-page';
import { Button } from '@/components/ui/button';
import { Settings } from '@/constants/settings';
import { makeStyles } from '@/hooks/useColors';
import { useSubmit } from '@/hooks/useSubmit';
import { saveGraduation } from '@/lib/account';
import { graduationYears, SEMESTERS, semesterName, type Graduation } from '@/lib/sign-up';

const { mostYearsAhead, deletedAfterDays } = Settings.signIn;

type Props = {
  saved: Graduation | null;
  leave: 'close' | 'back';
  onLeave: () => void;
  onSaved?: () => void;
};

/** Asked at sign-up, and changed from Account. */
export function GraduationStep({ saved, leave, onLeave, onSaved }: Props) {
  const [semester, setSemester] = useState(saved?.semester);
  const [year, setYear] = useState(saved?.year);
  const { busy, error, submit } = useSubmit();
  const years = semester ? graduationYears(semester, new Date(), mostYearsAhead) : [];
  const graduation = semester && year && years.includes(year) ? { semester, year } : null;
  const save = async () => {
    if (graduation && (await submit(() => saveGraduation(graduation)))) onSaved?.();
  };
  return (
    <FormPage
      title="When do you graduate?"
      intro={`Your best guess is fine, and you can change it later. We delete your account ${deletedAfterDays} days after that semester ends.`}
      leave={leave}
      onLeave={onLeave}
      error={error}
      footer={<Button label={saved ? 'Save' : 'Continue'} disabled={busy || !graduation} onPress={save} />}>
      <Choices
        label="Semester"
        choices={SEMESTERS}
        picked={semester}
        nameOf={semesterName}
        onPick={setSemester}
      />
      {semester && <Choices label="Year" choices={years} picked={year} nameOf={String} onPick={setYear} />}
    </FormPage>
  );
}

type ChoicesProps<T> = {
  label: string;
  choices: readonly T[];
  picked: T | undefined;
  nameOf: (choice: T) => string;
  onPick: (choice: T) => void;
};

function Choices<T extends string | number>({ label, choices, picked, nameOf, onPick }: ChoicesProps<T>) {
  const styles = useStyles();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choices}>
        {choices.map((choice) => {
          const chosen = choice === picked;
          return (
            <Pressable
              key={choice}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              onPress={() => onPick(choice)}
              style={({ pressed }) => [
                styles.choice,
                chosen && styles.chosen,
                pressed && Platform.OS !== 'android' && styles.pressed,
              ]}>
              <Text style={[styles.name, chosen && styles.chosenName]}>{nameOf(choice)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  label: { marginHorizontal: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    minWidth: 96,
    minHeight: 48,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: colors.card,
  },
  chosen: { backgroundColor: colors.blue },
  pressed: { opacity: 0.7 },
  name: { fontSize: 17, fontWeight: '600', color: colors.text },
  chosenName: { color: colors.white },
}));
