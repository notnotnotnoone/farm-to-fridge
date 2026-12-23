import { footprint, hasUsableGrams } from './emissions.ts';
import type { BasketItem, Food, StorageFile } from './types.ts';

export interface FridgeItem extends BasketItem {
  boughtOn: string; // YYYY-MM-DD
  state: 'here' | 'ate' | 'tossed';
}

const PLACE_ORDER = ['fridge', 'counter', 'cupboard', 'freezer'];

function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

export function eatFirst(
  items: FridgeItem[],
  foods: ReadonlyMap<string, Food>,
  storage: StorageFile,
  today: string,
): { item: FridgeItem; daysLeft: number | null }[] {
  return items
    .filter((item) => item.state === 'here')
    .map((item) => {
      const food = item.foodId === null ? undefined : foods.get(item.foodId);
      const rule = food ? storage[food.storage] : undefined;
      const daysLeft = rule?.days == null ? null : rule.days - (dayNumber(today) - dayNumber(item.boughtOn));
      const place = rule === undefined ? PLACE_ORDER.length : PLACE_ORDER.indexOf(rule.place);
      return { item, daysLeft, place };
    })
    .sort((a, b) => {
      if (a.daysLeft !== null && b.daysLeft !== null) return a.daysLeft - b.daysLeft;
      if (a.daysLeft !== null) return -1;
      if (b.daysLeft !== null) return 1;
      return a.place - b.place;
    })
    .map(({ item, daysLeft }) => ({ item, daysLeft }));
}

export function wastedKg(items: FridgeItem[], foods: ReadonlyMap<string, Food>): number {
  let total = 0;
  for (const item of items) {
    if (item.state !== 'tossed') continue;
    const food = item.foodId === null ? undefined : foods.get(item.foodId);
    if (food && hasUsableGrams(item.grams)) total += footprint(food, item.grams, item.local).total;
  }
  return total;
}
