import { footprint } from './emissions.ts';
import type { Food } from './types.ts';

const MAX_SWAPS = 3;
// A swap must have at least this much lower emissions to be worth suggesting.
const MIN_SAVING = 0.1;

export function swapsFor(
  food: Food,
  grams: number,
  foods: Food[],
): { foodId: string; total: number; percentLess: number; savesKg: number }[] {
  if (food.swapGroup === null) return [];
  const own = footprint(food, grams).total;
  return foods
    .filter((f) => f.id !== food.id && f.swapGroup === food.swapGroup && f.agb !== food.agb)
    .map((f) => ({ foodId: f.id, total: footprint(f, grams).total }))
    .filter((s) => s.total <= own * (1 - MIN_SAVING))
    .sort((a, b) => a.total - b.total)
    .slice(0, MAX_SWAPS)
    .map((s) => ({
      foodId: s.foodId,
      total: s.total,
      percentLess: Math.round((1 - s.total / own) * 100),
      savesKg: own - s.total,
    }));
}
