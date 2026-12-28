import type { Building } from '@/lib/campus-model';
import { createBuildingSearch, walkMinutes } from '@/lib/building-search';
import type { Ground } from '@/lib/map-camera';
import { minutesText } from '@/lib/routes';
import { Settings } from '@/constants/settings';
import details from '@/data/building-departments.json';
import table from '@/data/buildings.json';

/** The model's 131 buildings, in its order, so a building's `id` is its index. */
export const BUILDINGS = table as Building[];

/** Searches the 91 named buildings on the phone. Makes no network call. */
export const searchBuildings = createBuildingSearch(BUILDINGS, details.buildings);

/** The building a post names, or null if it's no longer on the map. */
export const buildingNamed = (name: string) =>
  BUILDINGS.find((building) => !building.generic && building.name === name) ?? null;

/** "4 min walk", estimated on the phone. */
export const walkText = (building: Building, from: Ground) =>
  `${minutesText(walkMinutes(building, from, Settings.walk))} walk`;
