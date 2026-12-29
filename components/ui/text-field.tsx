import { type ReactNode, type Ref } from 'react';
import { Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { NightColors } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';

type Props = Omit<TextInputProps, 'style' | 'value'> & {
  ref?: Ref<TextInputInstance>;
  label: string;
  hint?: string;
  /** Replaces the hint. */
  error?: string | null;
  /** Inside the box, after the text. */
  end?: ReactNode;
};

/** A labeled box to type in. It keeps its own text: see `SearchField` for why. */
export function TextField({ label, hint, error, end, ...input }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, input.multiline && styles.tall, error && styles.wrong]}>
        <TextInput
          keyboardAppearance={colors === NightColors ? 'dark' : 'light'}
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          style={styles.input}
          {...input}
        />
        {end}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={[styles.note, styles.error]}>
          {error}
        </Text>
      ) : (
        hint && <Text style={styles.note}>{hint}</Text>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  label: { marginHorizontal: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  box: {
    minHeight: 56,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.card,
    backgroundColor: colors.card,
  },
  tall: { minHeight: 104, alignItems: 'flex-start' },
  wrong: { borderColor: colors.danger },
  input: { flex: 1, minWidth: 0, paddingVertical: 12, fontSize: 17, color: colors.text },
  note: { marginTop: 14, marginHorizontal: 4, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  error: { color: colors.errorText },
}));
