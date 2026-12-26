import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import type { IconProps } from '@/components/ui/icon';
import { iconEntry } from '@/components/ui/icon-names';
import { useColors } from '@/hooks/useColors';

/** Decorative: the button or row around it carries the accessibility label. */
export function Icon({ name, size = 24, color = 'heading', filled = false }: IconProps) {
  const colors = useColors();
  const entry = iconEntry(name);
  return (
    <View accessibilityElementsHidden style={{ width: size, height: size }}>
      <SymbolView
        name={(filled && entry.iosFilled) || entry.ios}
        size={size}
        tintColor={colors[color]}
        resizeMode="scaleAspectFit"
      />
    </View>
  );
}
