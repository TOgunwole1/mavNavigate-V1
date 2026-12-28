import { createContext, use, type ReactNode } from 'react';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import { Colors, NightColors, type Palette } from '@/constants/theme';
import { useDarkSheets, useNight } from '@/hooks/useNight';

const ColorsContext = createContext<Palette>(Colors);

/** Around each sheet: its colors follow the map from day to night. */
export function SheetColors({ children }: { children: ReactNode }) {
  return <ColorsContext value={useDarkSheets() ? NightColors : Colors}>{children}</ColorsContext>;
}

/** Around each page that isn't on the map: night colors after sunset, as on the map. */
export function PageColors({ children }: { children: ReactNode }) {
  return <ColorsContext value={useNight() ? NightColors : Colors}>{children}</ColorsContext>;
}

/** Around a page that is dark by day too. */
export function NightPage({ children }: { children: ReactNode }) {
  return <ColorsContext value={NightColors}>{children}</ColorsContext>;
}

/** The colors where this is drawn: the night ones on a sheet or a page, at night. */
export const useColors = () => use(ColorsContext);

type Named = Record<string, ViewStyle | TextStyle>;

/** Styles for parts that change at night. Returns a hook, and makes each set of styles once. */
export function makeStyles<const T extends Named>(make: (colors: Palette) => T) {
  const day = StyleSheet.create(make(Colors));
  const night = StyleSheet.create(make(NightColors));
  return () => (useColors() === NightColors ? night : day);
}
