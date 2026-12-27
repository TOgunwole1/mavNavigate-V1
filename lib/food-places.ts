import data from '@/data/food.json';
import type { FoodPlace, FoodTerm } from '@/lib/food';

/** Ships with the app, so Grubs makes no network call. */
export const FOOD_PLACES: FoodPlace[] = data.places;
export const FOOD_TERM: FoodTerm = data.term;
