import type { Building } from './campus-model.ts';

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
