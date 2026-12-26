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
  dangerSoft: '#F9D3DC',

  /** Around the student's position. */
  positionHalo: 'rgba(0, 100, 177, 0.18)',
  /** Behind the 3D campus. */
  mapBackground: '#F4F3EE',

  // These differ between the iPhone and Android designs.
  screen: Platform.select({ android: '#F8FBFD', default: '#E7F0F6' }),
  secondaryButton: Platform.select({ android: '#CDE0EE', default: 'rgba(0, 100, 177, 0.14)' }),
} as const;

export type ColorName = keyof typeof Colors;

/** The campus ground, sampled from the approved map screens. */
export const GroundColors: Record<string, string> = {
  Ground_Base: '#F4F3EE',
  Water: '#99B6C8',
  Parking_Lots: '#DCDDD8',
  Streets: '#FFFFF7',
  Walkways: '#FFFBF2',
  Lawns: '#D4DEC5',
  Lawns_Curbs: '#C6D3B4',
  Athletic_Fields: '#C6D3B4',
  Athletic_Fields_Curbs: '#C6D3B4',
};

/** The 2D map, sampled from the approved 2D screens. */
export const FlatMapColors = {
  ground: {
    Ground_Base: '#FFFFFF',
    Water: '#B4DCF5',
    Parking_Lots: '#E7EBEE',
    Streets: '#FFFFFF',
    Walkways: '#FFFFFF',
    Lawns: '#DDEFD7',
    Lawns_Curbs: '#DDEFD7',
    Athletic_Fields: '#DDEFD7',
    Athletic_Fields_Curbs: '#DDEFD7',
  } as Record<string, string>,
  buildings: '#E8E0D3',
  shadows: '#C4C8C9',
};
