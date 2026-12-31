import { METERS_PER_UNIT } from './campus-coordinates.ts';
import type { Building } from './campus-model.ts';
import type { Ground } from './map-camera.ts';

type Details = Record<string, { searchAliases?: string[] }>;

/** Lower case, no accents or punctuation, so "Chemistry & Physics" finds "chemistry and physics". */
const simplify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Lower is better; null is no match. */
function rank(query: string, entry: { name: string; codes: string[]; all: string }) {
  if (entry.codes[0] === query) return 0;
  if (entry.codes.includes(query)) return 1;
  if (entry.name.startsWith(query)) return 2;
  if (` ${entry.name}`.includes(` ${query}`)) return 3;
  if (entry.codes.some((code) => code.startsWith(query))) return 4;
  if (entry.name.includes(query)) return 5;
  return query.split(' ').every((word) => ` ${entry.all}`.includes(` ${word}`)) ? 6 : null;
}

/** Named on the map since Dec 30, 2026, but not yet in Social's own list of buildings. */
export const NOT_IN_SOCIAL = [
  'Facilities Management Complex',
  'University Police (west campus)',
  'Brazos Park',
  'Park North',
  'Park Central',
  'Starbucks',
];

/** Leaves out the buildings with no known name. An empty search lists every named building. */
export function createBuildingSearch(buildings: Building[], details: Details) {
  const entries = buildings
    .filter((building) => !building.generic)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((building) => {
      const aliases = (details[building.name]?.searchAliases ?? []).map(simplify);
      const name = simplify(building.name);
      const abbr = building.abbr ? simplify(building.abbr) : '';
      return { building, name, codes: [abbr, ...aliases], all: [name, abbr, ...aliases].join(' ') };
    });

  return (text: string): Building[] => {
    const query = simplify(text);
    if (query === '') {
      return text.trim() === '' ? entries.map((entry) => entry.building) : [];
    }
    return entries
      .map((entry) => ({ building: entry.building, rank: rank(query, entry) }))
      .filter((match) => match.rank !== null)
      .sort((a, b) => a.rank! - b.rank!)
      .map((match) => match.building);
  };
}

/** In a straight line to the building's middle, in the model's units. */
const away = ({ center: [x, , z] }: Building, from: Ground) => Math.hypot(x - from.x, z - from.z);

export const nearestFirst = (buildings: Building[], from: Ground): Building[] =>
  [...buildings].sort((a, b) => away(a, from) - away(b, from));

type Walk = { metersPerMinute: number; longerBy: number };

/** An estimate, worked out on the phone: only a route the student asks for may send their position. */
export const walkMinutes = (building: Building, from: Ground, { metersPerMinute, longerBy }: Walk) =>
  (away(building, from) * METERS_PER_UNIT * longerBy) / metersPerMinute;
