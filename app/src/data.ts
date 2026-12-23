import ratings from '../../data/company-ratings.json';
import storage from '../../data/storage.json';
import foodFile from '../../public/data/foods.json';
import type { Food, StorageFile } from '../../shared/types.ts';

// Bundled, so totals work with a weak signal.
export const FOODS = foodFile.foods as unknown as Food[];
export const FOOD_BY_ID: ReadonlyMap<string, Food> = new Map(FOODS.map((f) => [f.id, f]));
export const STORAGE = storage as StorageFile;
export const RATINGS = ratings;
