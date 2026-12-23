import { singularWords } from '../../shared/names.ts';
import type { Food } from '../../shared/types.ts';

// Every typed word must start a word of the food name. Shorter names come first.
export function searchFoods(query: string, foods: Food[], limit = 20): Food[] {
  const wanted = singularWords(query);
  if (!wanted.length) return [];
  return foods
    .filter((food) => {
      const words = singularWords(food.name);
      return wanted.every((q) => words.some((w) => w.startsWith(q)));
    })
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name))
    .slice(0, limit);
}
