import { useCallback, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { FormPage } from '@/components/form-page';
import { ChoiceMenu } from '@/components/market/choice-menu';
import { PriceInput } from '@/components/market/price-input';
import { Icon } from '@/components/ui/icon';
import { Settings } from '@/constants/settings';
import { NightColors } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';
import { CATEGORIES, CONDITIONS, type Details } from '@/lib/market';

const ios = Platform.OS === 'ios';
const { titleMost, descriptionMost } = Settings.market;

type Props = {
  title: string;
  details: Details;
  busy: boolean;
  onChange: (part: Partial<Details>) => void;
  onClose: () => void;
  footer: ReactNode;
  /** Above the details: the photos. */
  children?: ReactNode;
};

/** The page for a new listing, and for changing one. */
export function DetailsForm({ title, details, busy, onChange, onClose, footer, children }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [choosing, setChoosing] = useState<'category' | 'condition' | null>(null);
  const closeMenu = useCallback(() => setChoosing(null), []);
  const choose = (what: 'category' | 'condition') => {
    Keyboard.dismiss();
    setChoosing(what);
  };
  const keyboard = colors === NightColors ? 'dark' : 'light';

  return (
    <View style={styles.page}>
      <FormPage title={title} leave="close" onLeave={onClose} footer={footer}>
        {children}
        <View>
          <Heading text="Details" />
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.label}>Title</Text>
              <TextInput
                accessibilityLabel="Title"
                defaultValue={details.title}
                editable={!busy}
                keyboardAppearance={keyboard}
                maxLength={titleMost}
                placeholder="What is it?"
                placeholderTextColor={colors.textSecondary}
                returnKeyType="done"
                style={styles.input}
                onChangeText={(text) => onChange({ title: text })}
              />
            </View>
            <View style={[styles.row, styles.divided]}>
              <Text style={styles.label}>Price</Text>
              <PriceInput
                accessibilityLabel="Price in dollars"
                editable={!busy}
                placeholder="$0"
                style={styles.input}
                text={details.price}
                onChangeText={(price) => onChange({ price })}
              />
            </View>
            <Choice label="Category" value={details.category} busy={busy} onPress={() => choose('category')} />
            <Choice label="Condition" value={details.condition} busy={busy} onPress={() => choose('condition')} />
          </View>
        </View>
        <View>
          <Heading text="Description" />
          <TextInput
            accessibilityLabel="Description"
            defaultValue={details.description}
            editable={!busy}
            keyboardAppearance={keyboard}
            maxLength={descriptionMost}
            multiline
            placeholder="Anything a buyer should know"
            placeholderTextColor={colors.textSecondary}
            scrollEnabled={false}
            style={[styles.card, styles.description]}
            onChangeText={(description) => onChange({ description })}
          />
        </View>
      </FormPage>
      {choosing === 'category' && (
        <ChoiceMenu
          title="Category"
          options={CATEGORIES}
          picked={details.category}
          onPick={(category) => onChange({ category })}
          onClose={closeMenu}
        />
      )}
      {choosing === 'condition' && (
        <ChoiceMenu
          title="Condition"
          options={CONDITIONS}
          picked={details.condition}
          onPick={(condition) => onChange({ condition })}
          onClose={closeMenu}
        />
      )}
    </View>
  );
}

export function Heading({ text, small }: { text: string; small?: string }) {
  const styles = useStyles();
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {text}
      {small && <Text style={styles.small}>{`  ${small}`}</Text>}
    </Text>
  );
}

type ChoiceProps = { label: string; value: string | null; busy: boolean; onPress: () => void };

function Choice({ label, value, busy, onPress }: ChoiceProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value ?? 'choose'}`}
      android_ripple={{ color: colors.soft }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.divided, pressed && ios && styles.pressed]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, value === null && styles.empty]}>{value ?? 'Choose'}</Text>
      <Icon name="open" size={ios ? 15 : 20} color="textSecondary" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  page: { flex: 1 },
  heading: { marginHorizontal: 4, marginBottom: 8, fontSize: 16, fontWeight: '700', color: colors.text },
  small: { fontSize: 14, fontWeight: '400', color: colors.textSecondary },
  card: { borderRadius: 22, overflow: 'hidden', backgroundColor: colors.card },
  row: { minHeight: 56, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  divided: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  label: { fontSize: 17, fontWeight: '600', color: colors.text },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 14,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'right',
    color: colors.text,
  },
  value: { flex: 1, fontSize: 17, fontWeight: '600', textAlign: 'right', color: colors.text },
  empty: { fontWeight: '400', color: colors.textSecondary },
  description: {
    minHeight: 110,
    paddingTop: 14,
    paddingBottom: 14,
    paddingHorizontal: 18,
    fontSize: 17,
    lineHeight: 24,
    textAlignVertical: 'top',
    color: colors.text,
  },
}));
