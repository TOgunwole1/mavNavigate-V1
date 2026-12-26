import type { Building } from './campus-model.ts';

const plain = (text: string) =>
  ` ${text.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** The named building an event's place mentions, or null. The longest name wins. */
export function buildingInPlace(place: string, buildings: Building[]): Building | null {
  const words = plain(place);
  let best: Building | null = null;
  for (const building of buildings) {
    if (building.generic) continue;
    const short = plain(building.name.replace(/ Building$/, ''));
    // One word, like "Business", is too little without "Building".
    const found =
      words.includes(plain(building.name)) || (short.trim().includes(' ') && words.includes(short));
    if (found && building.name.length > (best?.name.length ?? 0)) best = building;
  }
  return best;
}
