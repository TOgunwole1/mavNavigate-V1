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
  /** Behind the 3D campus, and the haze that the city fades into. */
  mapBackground: '#EEF1EF',

  // These differ between the iPhone and Android designs.
  screen: Platform.select({ android: '#F8FBFD', default: '#E7F0F6' }),
  secondaryButton: Platform.select({ android: '#CDE0EE', default: 'rgba(0, 100, 177, 0.14)' }),
} as const;

export type ColorName = keyof typeof Colors;

/** The 3D campus and the city around it, in daylight. Approved Dec 24, 2026. */
export const SolidMapColors = {
  ground: {
    Ground_Base: '#E9EBE6',
    City_Green: '#D3E4C3',
    City_Water: '#A5D0EA',
    City_Rail: '#CFD4D6',
    City_Streets: '#FFFFFF',
    City_Roads: '#FFFFFF',
    Water: '#8FC5E8',
    Parking_Lots: '#DFE3E4',
    Streets: '#FFFFFF',
    Walkways: '#FDF8EC',
    Lawns: '#C3DFA9',
    Lawns_Curbs: '#B2D096',
    Athletic_Fields: '#A3D08A',
    Athletic_Fields_Curbs: '#93C179',
  } as Record<string, string>,
  city: '#E3E5E2',
  walls: { tan: '#C9A883', red: '#B98672', glass: '#8EA3B4' },
  windows: { plain: '#D9DFE3', glass: '#BCD3E2' },
  roofs: '#F6EEE0',
  roofEdges: '#FFFAF0',
  trees: '#B9E08F',
  shadows: '#C3CCD0',
  /** The light from above, from below, and from the sun. */
  sky: '#FFFFFF',
  bounce: '#D9E2E8',
  sun: '#FFF3DF',
};

/** The 2D map, sampled from the approved 2D screens. */
export const FlatMapColors = {
  ground: {
    Ground_Base: '#FFFFFF',
    City_Green: '#EDF6EA',
    City_Water: '#D3EAF8',
    City_Rail: '#E1E5E7',
    City_Streets: '#F1F3F5',
    City_Roads: '#E7EBEE',
    Water: '#B4DCF5',
    Parking_Lots: '#E7EBEE',
    Streets: '#FFFFFF',
    Walkways: '#FFFFFF',
    Lawns: '#DDEFD7',
    Lawns_Curbs: '#DDEFD7',
    Athletic_Fields: '#DDEFD7',
    Athletic_Fields_Curbs: '#DDEFD7',
  } as Record<string, string>,
  city: '#F4F2EE',
  buildings: '#E8E0D3',
  shadows: '#C4C8C9',
};
