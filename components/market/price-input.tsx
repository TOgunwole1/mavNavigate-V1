import { useState } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import { NightColors } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';
import { parsePrice, priceText } from '@/lib/market';

type Props = Pick<TextInputProps, 'accessibilityLabel' | 'editable' | 'placeholder' | 'style'> & {
  /** As typed. */
  text: string;
  onChangeText: (text: string) => void;
};

/**
 * A price to type. Leaving it writes it out properly, "$1,200". That puts a new box in its place, since
 * writing into one while someone types quickly doubles or drops letters on Android.
 */
export function PriceInput({ text, onChangeText, ...input }: Props) {
  const colors = useColors();
  const [version, setVersion] = useState(0);
  const tidy = () => {
    const price = parsePrice(text);
    if (price === null || priceText(price) === text) return;
    onChangeText(priceText(price));
    setVersion(version + 1);
  };
  return (
    <TextInput
      key={version}
      defaultValue={text}
      inputMode="decimal"
      keyboardAppearance={colors === NightColors ? 'dark' : 'light'}
      maxLength={12}
      placeholderTextColor={colors.textSecondary}
      onBlur={tidy}
      onChangeText={onChangeText}
      {...input}
    />
  );
}
