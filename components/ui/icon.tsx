import { Text, View } from 'react-native';

import { iconFontFamily } from '@/components/ui/icon-font';
import { iconEntry, type IconName } from '@/components/ui/icon-names';
import { type ColorName } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';

export type IconProps = {
  name: IconName;
  size?: number;
  color?: ColorName;
  filled?: boolean;
};

/** Decorative: the button or row around it carries the accessibility label. */
export function Icon({ name, size = 24, color = 'heading', filled = false }: IconProps) {
  const colors = useColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}>
      <Text
        allowFontScaling={false}
        style={{
          fontFamily: iconFontFamily(filled),
          fontSize: size,
          lineHeight: size,
          includeFontPadding: false,
          color: colors[color],
        }}>
        {String.fromCodePoint(iconEntry(name).android)}
      </Text>
    </View>
  );
}
