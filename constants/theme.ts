import { Platform } from 'react-native';

/** UTA's published colors. Screens use these names, never hex codes. */
export const Colors = {
  /** UTA Blue: buttons, selected tab, routes, building pointer. */
  blue: '#0064B1',
  /** Report button and closed paths. Put `text` on top, never white. Never use it for text. */
  orange: '#F58025',
  /** Orange that has to carry white, such as a close button. */
  orangeDark: '#C45517',
  /** Headings and icons. */
  heading: '#003865',
  /** Main text and night screens, in place of black. */
  text: '#061F33',
  textSecondary: '#5B6770',
  disabled: '#A2AAAD',
  line: '#D0D3D4',
  white: '#FFFFFF',

  /** Cards, the Android tab bar, and screen backgrounds on iPhone. */
  surface: '#E7F0F6',
  /** Android buttons and highlights, icon circles. */
  tint: '#CDE0EE',
  soft: '#BDD6E6',
  /** Blue on dark screens. */
  blueOnDark: '#7BAFD4',

  // Only where the color carries the meaning.
  /** Blocked crossing, End. */
  danger: '#D50032',
  studySpot: '#228848',
  event: '#6B3077',
  /** Text on pale red. */
  dangerText: '#672146',

  /** Behind the 3D campus. */
  mapBackground: '#E7F0F6',

  // These differ between the iPhone and Android designs.
  screen: Platform.select({ android: '#F8FBFD', default: '#E7F0F6' }),
  secondaryButton: Platform.select({ android: '#CDE0EE', default: 'rgba(0, 100, 177, 0.14)' }),
} as const;

export type ColorName = keyof typeof Colors;
