import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Platform, Pressable, TextInput, View, type TextInputInstance } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { NightColors } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/useColors';

const ios = Platform.OS === 'ios';

export type SearchFieldHandle = { clear: () => void };

type Props = {
  ref?: Ref<SearchFieldHandle>;
  placeholder: string;
  autoFocus?: boolean;
  /** Said by screen readers. */
  label?: string;
  maxLength?: number;
  /** What it starts with. */
  initialText?: string;
  /** On a white page, where Android's white box wouldn't show. */
  filled?: boolean;
  onChangeText: (text: string) => void;
  /** The keyboard's search key. */
  onSubmit?: () => void;
};

/**
 * The search box for buildings, Social and Marketplace. It keeps its own text: writing it back with `value` while someone types
 * quickly doubles or drops letters on Android.
 */
export function SearchField({
  ref,
  placeholder,
  autoFocus,
  label = 'Search buildings',
  maxLength,
  initialText = '',
  filled = false,
  onChangeText,
  onSubmit,
}: Props) {
  const colors = useColors();
  const styles = useStyles();
  const input = useRef<TextInputInstance>(null);
  const [typed, setTyped] = useState(initialText !== '');
  const change = (text: string) => {
    setTyped(text !== '');
    onChangeText(text);
  };
  const clear = () => {
    input.current?.clear();
    change('');
  };
  useImperativeHandle(ref, () => ({ clear }));

  return (
    <View style={[styles.field, filled && !ios && styles.filled]}>
      <Icon name="search" size={22} color="textSecondary" />
      <TextInput
        ref={input}
        autoFocus={autoFocus}
        defaultValue={initialText}
        accessibilityLabel={label}
        maxLength={maxLength}
        autoCorrect={false}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        keyboardAppearance={colors === NightColors ? 'dark' : 'light'}
        returnKeyType="search"
        style={styles.input}
        onChangeText={change}
        onSubmitEditing={onSubmit}
      />
      {typed && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          style={styles.clear}
          onPress={clear}>
          <Icon name="close" size={20} color="textSecondary" />
        </Pressable>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  field: {
    minHeight: ios ? 50 : 56,
    paddingLeft: 16,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 28,
    backgroundColor: colors.card,
    borderWidth: ios ? 1 : 0,
    borderColor: colors.soft,
  },
  filled: { backgroundColor: colors.fill },
  input: { flex: 1, minWidth: 0, paddingVertical: 10, fontSize: 17, color: colors.text },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
