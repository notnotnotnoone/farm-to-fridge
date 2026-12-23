import { STAGES } from './types.ts';
import type { BasketItem, Food, Footprint, PerStage } from './types.ts';

// kg CO2e per kg of food for a local supply chain.
// 100 km assumed trip x 0.25561 kg CO2e/km (UK government 2025, average diesel van)
// / 0.40 t average load (UK 2026 methodology, van payload table) / 1000 = 0.0639.
export const LOCAL_TRANSPORT_PER_KG = 0.0639;

// kg CO2e per km for an average car (US EPA, 400 g per mile).
const KG_PER_KM_DRIVEN = 0.2486;

export const hasUsableGrams = (grams: unknown): grams is number =>
  typeof grams === 'number' && Number.isFinite(grams) && grams > 0;

export function footprint(food: Food, grams: number, local = false): Footprint {
  if (!Number.isFinite(grams) || grams <= 0) {
    throw new RangeError(`grams must be a positive finite number, got ${grams}`);
  }
  const kg = grams / 1000;
  const perKg: PerStage = local
    ? { ...food.perKg, transport: Math.min(food.perKg.transport, LOCAL_TRANSPORT_PER_KG) }
    : food.perKg;
  const stages = {} as PerStage;
  let total = 0;
  for (const stage of STAGES) {
    stages[stage] = perKg[stage] * kg;
    total += stages[stage];
  }
  return { total, stages, estimate: local };
}

export function basketTotal(
  items: BasketItem[],
  foods: ReadonlyMap<string, Food>,
): Footprint & { items: { key: string; total: number }[]; notIncluded: number } {
  const stages = Object.fromEntries(STAGES.map((s) => [s, 0])) as PerStage;
  const counted: { key: string; total: number }[] = [];
  let total = 0;
  let notIncluded = 0;
  let estimate = false;
  for (const item of items) {
    const food = item.foodId === null ? undefined : foods.get(item.foodId);
    if (!food || !hasUsableGrams(item.grams)) {
      notIncluded++;
      continue;
    }
    const f = footprint(food, item.grams, item.local);
    for (const stage of STAGES) stages[stage] += f.stages[stage];
    total += f.total;
    estimate ||= f.estimate;
    counted.push({ key: item.key, total: f.total });
  }
  return { total, stages, estimate, items: counted, notIncluded };
}

export function kmDriven(kg: number): number {
  if (kg <= 0) return 0;
  return Math.max(1, Math.round(kg / KG_PER_KM_DRIVEN));
}

export function formatKg(kg: number): string {
  if (kg <= 0) return '0';
  const rounded = Math.round(kg * 10) / 10;
  if (rounded === 0) return '<0.1';
  return rounded >= 100 ? String(Math.round(kg)) : rounded.toFixed(1);
}
