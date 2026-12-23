import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toId } from '../../shared/names.ts';
import { STAGES } from '../../shared/types.ts';
import type { Food, StorageFile } from '../../shared/types.ts';

type FoodsFile = { version: string; source: string; licence: string; foods: Food[] };
type FoodMap = Record<string, { agb: string | null; why?: string; typicalGrams: number; storage: string }>;
type Looks = Record<string, { model: string; colors: Record<string, string> }> & { fallbacks?: unknown };

const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const { foods } = read<FoodsFile>('public/data/foods.json');
const storage = read<StorageFile>('data/storage.json');
const foodMap = read<FoodMap>('data/food-map.json');
const swapGroups = read<Record<string, string[]>>('data/swap-groups.json');
const { fallbacks: _fallbacks, ...looks } = read<Looks>('data/looks.json');

const byId = (id: string): Food => {
  const food = foods.find((f) => f.id === id);
  if (!food) throw new Error(`no food with id ${id}`);
  return food;
};
const total = (id: string) => STAGES.reduce((s, k) => s + byId(id).perKg[k], 0);
const storageOf = (id: string) => storage[byId(id).storage]!;

test.each([
  ['peanut-butter', 4.06],
  ['chocolate-hazelnut-spread', 9.1],
  ['honey', 1.57],
  ['strawberry-jam', 1.75],
  ['ground-beef', 35.7],
  ['chicken-breast', 5.58],
  ['tofu', 1.0],
  ['carrots', 0.4],
])('%s total', (id, kg) => expect(total(id)).toBeCloseTo(kg, 1));

test('carrot transport', () => expect(byId('carrots').perKg.transport).toBeCloseTo(0.262, 3));

test('ids are unique and well formed', () => {
  const ids = foods.map((f) => f.id);
  for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  expect(new Set(ids).size).toBe(ids.length);
});

test('every food is complete', () => {
  for (const food of foods) {
    expect(food.agb, food.id).toBeTruthy();
    expect(food.agbName, food.id).toBeTruthy();
    for (const stage of STAGES) {
      const v = food.perKg[stage];
      expect(Number.isFinite(v) && v >= 0, `${food.id} ${stage}`).toBe(true);
    }
    expect(food.typicalGrams, food.id).toBeGreaterThanOrEqual(1);
    expect(food.typicalGrams, food.id).toBeLessThanOrEqual(20000);
    expect(storage[food.storage], `${food.id} storage`).toBeDefined();
    expect(food.look.model, food.id).toBeTruthy();
  }
});

test('raw meat maps to raw entries', () => {
  for (const id of ['ground-beef', 'beef-steak', 'pork-chops', 'chicken-thighs', 'salmon-fillet']) {
    expect(byId(id).agbName, id).toMatch(/raw/i);
  }
});

test('every looks.json food is mapped or has a reason', () => {
  for (const name of Object.keys(looks)) {
    const entry = foodMap[name];
    expect(entry, `${name} is not in the food map`).toBeDefined();
    if (entry!.agb === null) expect(entry!.why, name).toBeTruthy();
  }
});

test('swap groups hold 2+ known ids and no food is in two', () => {
  const known = new Set(foods.map((f) => f.id));
  const seen = new Map<string, string>();
  for (const [group, members] of Object.entries(swapGroups)) {
    expect(members.length, group).toBeGreaterThanOrEqual(2);
    for (const id of members) {
      expect(known.has(id), `${group}: ${id}`).toBe(true);
      expect(seen.has(id), `${id} is in ${seen.get(id)} and ${group}`).toBe(false);
      seen.set(id, group);
    }
  }
});

test('storage classes have a source', () => {
  for (const [name, s] of Object.entries(storage)) {
    // The only class allowed without a source: no published time was found for it.
    if (s.text === 'No published time found') {
      expect(s.days, name).toBeNull();
      expect(s.sourceUrl, name).toBe('');
      continue;
    }
    expect(s.sourceUrl, name).toMatch(/^https:\/\//);
    // Tomatoes are the only counter class without a day count: "keep out of the fridge".
    if (s.days === null) expect(['cupboard', 'freezer', 'counter'], name).toContain(s.place);
    else expect(s.days, name).toBeGreaterThan(0);
  }
});

test('storage texts are short and name no foods', () => {
  for (const [name, s] of Object.entries(storage)) {
    expect(s.text.length, name).toBeLessThanOrEqual(40);
    expect(s.text, name).not.toMatch(/[();]/);
  }
});

test('foods with a cooked or prepared storage time have a day count', () => {
  for (const id of ['cooked-rice', 'fried-rice', 'sushi', 'sandwich', 'sub-sandwich', 'ham', 'poutine']) {
    const s = storageOf(id);
    expect(s.days, id).not.toBeNull();
  }
});

test('there are at most 50 storage classes', () => {
  expect(Object.keys(storage).length).toBeLessThanOrEqual(50);
});

test.each([
  ['greek yogurt', 'Yogurt, Greek-style, plain'],
  ['milk chocolate', 'Milk chocolate bar'],
  ['flour tortillas', 'Wheat tortilla wrap, to be filled'],
  ['mangoes', 'Mango, pulp, raw'],
  ['quinoa', 'Quinoa, raw'],
  ['kale', 'Curly kale, raw'],
])('%s maps to its Agribalyse entry', (name, agbName) => {
  expect(byId(toId(name)).agbName).toBe(agbName);
});

test('swap groups have a food at least 10% below another in the group', () => {
  for (const [group, members] of Object.entries(swapGroups)) {
    const totals = members.map(total);
    expect(Math.min(...totals), group).toBeLessThanOrEqual(0.9 * Math.max(...totals));
  }
});

test('there are 40 to 80 swap groups', () => {
  const n = Object.keys(swapGroups).length;
  expect(n).toBeGreaterThanOrEqual(40);
  expect(n).toBeLessThanOrEqual(80);
});

test('raw poultry and eggs', () => {
  expect(storageOf('chicken-breast').days).toBe(2);
  expect(storageOf('eggs').days).toBe(21);
});

test('ids in the food map match the ids in the built file', () => {
  const ids = new Set(foods.map((f) => f.id));
  for (const [name, entry] of Object.entries(foodMap)) {
    if (entry.agb !== null) expect(ids.has(toId(name)), name).toBe(true);
  }
});

// Ice cream weighs 0.54 kg per litre (21 CFR 135.110), so a 946 ml tub is about 510 g.
test.each([
  ['ice-cream', 510],
  ['frozen-yogurt', 510],
  ['ice-cream-tub', 810],
])('%s typical weight', (id, grams) => {
  expect(byId(id).typicalGrams).toBe(grams);
  expect(foodMap[id.replaceAll('-', ' ')]!.typicalGrams).toBe(grams);
});
