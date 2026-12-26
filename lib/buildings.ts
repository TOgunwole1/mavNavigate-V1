import type { Building } from '@/lib/campus-model';
import { createBuildingSearch } from '@/lib/building-search';
import details from '@/data/building-departments.json';
import table from '@/data/buildings.json';

/** The model's 131 buildings, in its order, so a building's `id` is its index. */
export const BUILDINGS = table as Building[];

/** Searches the 91 named buildings on the phone. Makes no network call. */
export const searchBuildings = createBuildingSearch(BUILDINGS, details.buildings);
