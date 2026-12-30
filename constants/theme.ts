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
  /** On orange and on the pale colors, which stay the same at night. */
  onBright: '#061F33',

  /** Cards, the Android tab bar, and screen backgrounds on iPhone. */
  surface: '#E7F0F6',
  /** Android buttons and highlights, icon circles. */
  tint: '#CDE0EE',
  soft: '#BDD6E6',
  // The map at night, from the approved night screens. Text on it is `surface`.
  /** Behind the map. */
  nightMap: '#0D2033',
  /** Search and, on iPhone, the map buttons. */
  nightControl: '#0E2F4A',
  nightEdge: 'rgba(255, 255, 255, 0.28)',

  /** Blue on dark screens. */
  blueOnDark: '#7BAFD4',

  // Only where the color carries the meaning.
  /** Blocked crossing, End. */
  danger: '#D50032',
  studySpot: '#228848',
  event: '#6B3077',
  /** The same purple as text or an icon. */
  eventText: '#6B3077',
  /** Behind `eventText`, such as an event's type. */
  eventSoft: '#F3ECF5',
  /** Text on pale red. */
  dangerText: '#672146',
  dangerSoft: '#F9D3DC',
  /** Behind `dangerSoft` text on the night map. */
  dangerNight: '#8E2C48',
  /** Nothing wrong: a clear crossing, all quiet. */
  clear: '#1B6B39',
  clearOnDark: '#CDE7D5',
  /** The same green as an icon or text on a card, and an error outside a pale red box. */
  clearText: '#1B6B39',
  errorText: '#672146',
  /** Behind `text`: a place with room, and a busy one. */
  clearSoft: '#CDE7D5',
  orangeSoft: '#F8CFA9',
  /** Over and done with, under `onBright`: a sold item. */
  grayPill: '#D0D3D4',

  /** Over the map, behind the Android report menu. */
  menuVeil: 'rgba(248, 251, 253, 0.9)',
  /** Over a page, behind a menu that belongs to it. */
  pageVeil: 'rgba(6, 31, 51, 0.45)',
  /** Over a photo, outside the circle that is kept. */
  cropVeil: 'rgba(13, 32, 51, 0.62)',
  /** Around the student's position. */
  positionHalo: 'rgba(0, 100, 177, 0.18)',
  /** Behind the 3D campus, and the haze that the city fades into. */
  mapBackground: '#EEF1EF',

  // These differ between the iPhone and Android designs.
  screen: Platform.select({ android: '#F8FBFD', default: '#E7F0F6' }),
  /** Cards, lists and the search box on a sheet. */
  card: Platform.select({ android: '#E7F0F6', default: '#FFFFFF' }),
  /** Opens the way to something that can't be undone, under `errorText`. */
  dangerButton: '#F9D3DC',
  /** Behind a blocked student's initials. */
  avatarGray: '#5B6770',
  secondaryButton: Platform.select({ android: '#CDE0EE', default: 'rgba(0, 100, 177, 0.14)' }),

  // Pages that aren't sheets.
  /** Behind On Campus and an event. */
  page: Platform.select({ android: '#F8FBFD', default: '#FFFFFF' }),
  /** Search box, filters and lists on `page`. */
  fill: '#E7F0F6',
  /** The filter that's on, under white. */
  chosen: Platform.select({ android: '#0064B1', default: '#061F33' }),
  /** Blue icons, where blue isn't behind white. */
  accent: '#0064B1',
  /** A badge or button on a photo, under `eventText`. */
  onPhoto: '#FFFFFF',
  /** Over a blurred photo. Even on a black one, `text` and `eventText` keep 4.5:1. `textSecondary` doesn't. */
  photoWash: 'rgba(255, 255, 255, 0.75)',
} as const;

export type ColorName = keyof typeof Colors;
export type Palette = Record<ColorName, string>;

/** Sheets, tabs and pages at night (the developer's choice, Dec 25 and 26, 2026). Every other color stays. */
export const NightColors: Palette = {
  ...Colors,
  screen: Colors.nightMap,
  card: '#1A3A56',
  text: Colors.surface,
  textSecondary: '#B4C6D3',
  heading: Colors.tint,
  tint: '#2C4F6E',
  soft: '#3A6080',
  line: 'rgba(255, 255, 255, 0.16)',
  secondaryButton: 'rgba(123, 175, 212, 0.22)',
  dangerButton: 'rgba(249, 211, 220, 0.14)',
  clearText: Colors.clearOnDark,
  errorText: Colors.dangerSoft,
  eventText: '#DDB8E6',
  eventSoft: '#43294F',
  page: Colors.nightMap,
  fill: '#1A3A56',
  chosen: Colors.blue,
  accent: Colors.blueOnDark,
  onPhoto: '#1A3A56',
  // The same, on a white photo.
  photoWash: 'rgba(13, 32, 51, 0.82)',
};

/** The 3D campus and the city around it. Approved Dec 24, 2026. */
const dayMap = {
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
    Construction: '#F0C3A0',
  } as Record<string, string>,
  city: '#E3E5E2',
  walls: { tan: '#C9A883', red: '#B98672', glass: '#8EA3B4' },
  windows: { plain: '#D9DFE3', glass: '#BCD3E2' },
  roofs: '#F6EEE0',
  roofEdges: '#FFFAF0',
  trees: '#B9E08F',
  shadows: '#C3CCD0',
  /** Behind everything, and the haze that the city fades into. */
  background: Colors.mapBackground as string,
  /** The light from above, from below and from the sun, and how strong it is. */
  sky: '#FFFFFF',
  bounce: '#D9E2E8',
  sun: '#FFF3DF',
  skyStrength: 2.15,
  sunStrength: 1.55,
  /** Lit windows, by night. */
  lamps: null as { bright: string; dim: string; strength: number } | null,
};

const nightMap: typeof dayMap = {
  ground: {
    Ground_Base: '#10263B',
    City_Green: '#163A3B',
    City_Water: '#123F63',
    City_Rail: '#1D364C',
    City_Streets: '#1F3C56',
    City_Roads: '#54606A',
    Water: '#164D78',
    Parking_Lots: '#1A3248',
    Streets: '#2C4A64',
    Walkways: '#24425C',
    Lawns: '#1B4744',
    Lawns_Curbs: '#215250',
    Athletic_Fields: '#1F5A4C',
    Athletic_Fields_Curbs: '#27695A',
    Construction: '#5B4A44',
  } as Record<string, string>,
  city: '#1A334B',
  walls: { tan: '#40505F', red: '#4A4450', glass: '#33495F' },
  windows: dayMap.windows,
  roofs: '#4A5F74',
  roofEdges: '#6986A0',
  trees: '#3F7D6B',
  shadows: '#0A1A2A',
  background: Colors.nightMap,
  sky: '#FFFFFF',
  bounce: '#D9E2E8',
  sun: '#A9C8FF',
  skyStrength: 1.7,
  sunStrength: 1.1,
  lamps: { bright: '#FFD891', dim: '#D99A4A', strength: 0.85 },
};

export const SolidMapColors = { day: dayMap, night: nightMap };

/** The 2D map: by day sampled from the approved 2D screens, by night in the 3D map's colors. */
const dayFlatMap = {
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
    Construction: '#F6D9C2',
  } as Record<string, string>,
  city: '#F4F2EE',
  buildings: '#E8E0D3',
  shadows: '#C4C8C9',
};

export const FlatMapColors = {
  day: dayFlatMap,
  night: {
    ground: nightMap.ground,
    city: '#1A334B',
    buildings: '#3E5468',
    shadows: '#0A1A2A',
  } satisfies typeof dayFlatMap,
};
