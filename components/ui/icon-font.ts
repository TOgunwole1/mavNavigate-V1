import * as Font from 'expo-font';
import { Platform, type ColorValue, type ImageSourcePropType } from 'react-native';

import { ICONS, type IconName } from '@/components/ui/icon-names';

const REGULAR = 'MaterialSymbolsRounded';
const FILLED = 'MaterialSymbolsRounded-Filled';

export const iconFontFamily = (filled: boolean) => (filled ? FILLED : REGULAR);

/** iPhone uses SF Symbols, so it loads no font. */
export const iconFonts: Record<string, number> =
  Platform.OS === 'ios'
    ? {}
    : {
        [REGULAR]: require('@/assets/fonts/MaterialSymbolsRounded.ttf'),
        [FILLED]: require('@/assets/fonts/MaterialSymbolsRounded-Filled.ttf'),
      };

/** Icon families for the Android tab bar, which takes pictures instead of components. */
function tabIconFamily(filled: boolean) {
  return {
    async getImageSource(
      name: IconName,
      size: number,
      color: ColorValue
    ): Promise<ImageSourcePropType | null> {
      if (Platform.OS !== 'android') return null;
      await Font.loadAsync(iconFonts);
      return Font.renderToImageAsync(String.fromCodePoint(ICONS[name].android), {
        fontFamily: iconFontFamily(filled),
        size,
        lineHeight: size,
        color: typeof color === 'string' ? color : undefined,
      });
    },
  };
}

export const TabIcons = tabIconFamily(false);
export const TabIconsFilled = tabIconFamily(true);
