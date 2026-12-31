import type { Building } from '@/lib/campus-model';
import { createBuildingSearch, NOT_IN_SOCIAL, walkMinutes } from '@/lib/building-search';
import type { Ground } from '@/lib/map-camera';
import { minutesText } from '@/lib/routes';
import { Settings } from '@/constants/settings';
import details from '@/data/building-departments.json';
import table from '@/data/buildings.json';

/** The model's 97 buildings, in its order, so a building's `id` is its index. */
export const BUILDINGS = table as Building[];

/** Searches the buildings on the phone. Makes no network call. */
export const searchBuildings = createBuildingSearch(BUILDINGS, details.buildings);

/** The same for a post's location. Social refuses a building it doesn't know. */
export const searchPostPlaces = createBuildingSearch(
  BUILDINGS.filter(({ name }) => !NOT_IN_SOCIAL.includes(name)),
  details.buildings
);

/** The building a post names, or null if it's no longer on the map. */
export const buildingNamed = (name: string) =>
  BUILDINGS.find((building) => !building.generic && building.name === name) ?? null;

/** "4 min walk", estimated on the phone. */
export const walkText = (building: Building, from: Ground) =>
  `${minutesText(walkMinutes(building, from, Settings.walk))} walk`;
