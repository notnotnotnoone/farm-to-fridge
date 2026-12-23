import { describe, expect, test } from 'vitest';
import { swapsFor } from '../../shared/swaps.ts';
import { rankCompany } from '../../shared/ranking.ts';
import type { RatingsFile } from '../../shared/ranking.ts';
import { eatFirst, wastedKg } from '../../shared/fridge.ts';
import type { FridgeItem } from '../../shared/fridge.ts';
import { mergeReceipt } from '../../shared/receipt.ts';
import type { ReceiptLine } from '../../shared/receipt.ts';
import type { BasketItem, Food, StorageFile } from '../../shared/types.ts';
import ratingsJson from '../../data/company-ratings.json' with { type: 'json' };

function mk(id: string, farm: number, agb: string, swapGroup: string | null = 'protein', storage = id): Food {
  return {
    id, name: id, agb, agbName: agb, swapGroup, storage, typicalGrams: 1000,
    perKg: { farm, factory: 0, packaging: 0, transport: 0, store: 0, home: 0 },
    look: { model: 'm', colors: {} },
  };
}

describe('swapsFor', () => {
  const beef = mk('beef', 35.7, 'A');
  const foods = [
    beef, mk('tofu', 1.0, 'B'), mk('chicken', 9, 'C'), mk('pork', 12, 'D'),
    mk('lamb', 30, 'E'), mk('beef2', 34, 'A'), mk('apple', 0.4, 'F', 'fruit'), mk('nogroup', 0.1, 'G', null),
  ];
  test('lowest first, max 3, same group only', () => {
    const r = swapsFor(beef, 1000, foods);
    expect(r.map((s) => s.foodId)).toEqual(['tofu', 'chicken', 'pork']);
  });
  test('percentLess and savesKg', () => {
    const [tofu] = swapsFor(beef, 1000, foods);
    expect(tofu.percentLess).toBe(97);
    expect(tofu.total).toBeCloseTo(1.0);
    expect(tofu.savesKg).toBeCloseTo(34.7);
  });
  test('scales with grams', () => {
    expect(swapsFor(beef, 500, foods)[0].total).toBeCloseTo(0.5);
  });
  test('skips foods less than 10% lower and the same agb', () => {
    const f = [mk('a', 10, 'X'), mk('b', 9.5, 'Y'), mk('c', 9, 'Z'), mk('d', 5, 'X')];
    expect(swapsFor(f[0], 1000, f).map((s) => s.foodId)).toEqual(['c']);
  });
  test('no group gives []', () => {
    expect(swapsFor(foods[7], 1000, foods)).toEqual([]);
  });
  test('lowest in its group gives []', () => {
    expect(swapsFor(foods[1], 1000, foods)).toEqual([]);
  });
});

describe('rankCompany', () => {
  const ratings = ratingsJson as RatingsFile;
  test('tied rank', () => {
    const r = rankCompany('Anheuser-Busch InBev', ratings)!;
    expect(r).toMatchObject({ rank: 120, tied: true, outOf: 346, total: 18 });
    expect(r.parts.governance).toBe(33.3);
  });
  test('untied rank', () => {
    expect(rankCompany('Nestle', ratings)).toMatchObject({ rank: 4, tied: false, total: 53.2 });
  });
  test('only exact names count', () => {
    expect(rankCompany('Metro', ratings)).toBeNull();
  });
  test('null name', () => {
    expect(rankCompany(null, ratings)).toBeNull();
  });
});

describe('eatFirst', () => {
  const foods = new Map<string, Food>(
    ['milk', 'rice', 'peas', 'bread', 'jam'].map((id) => [id, mk(id, 1, id)]),
  );
  const place = (p: 'fridge' | 'freezer' | 'counter' | 'cupboard', days: number | null) => ({ place: p, days, text: '', sourceUrl: '' });
  const storage: StorageFile = {
    milk: place('fridge', 5), rice: place('cupboard', null), peas: place('freezer', null),
    bread: place('counter', null), jam: place('fridge', null),
  };
  const item = (key: string, foodId: string | null, boughtOn: string, state: FridgeItem['state'] = 'here'): FridgeItem => ({
    key, foodId, name: key, brand: null, grams: 100, gramsFrom: 'user', local: false, boughtOn, state,
  });
  test('only items still here, soonest first, past first', () => {
    const items = [item('a', 'milk', '2026-12-21'), item('b', 'milk', '2026-12-10'), item('c', 'milk', '2026-12-20', 'ate')];
    const r = eatFirst(items, foods, storage, '2026-12-21');
    expect(r.map((x) => [x.item.key, x.daysLeft])).toEqual([['b', -6], ['a', 5]]);
  });
  test('bought 2026-12-20 with 2 days, on 2026-12-21, gives 1', () => {
    const s: StorageFile = { milk: place('fridge', 2) };
    expect(eatFirst([item('a', 'milk', '2026-12-20')], foods, s, '2026-12-21')[0].daysLeft).toBe(1);
  });
  test('correct across the 2027-03-14 clock change', () => {
    const s: StorageFile = { milk: place('fridge', 5) };
    expect(eatFirst([item('a', 'milk', '2027-03-12')], foods, s, '2027-03-15')[0].daysLeft).toBe(2);
  });
  test('no known time sorts last, then fridge, counter, cupboard, freezer; ties keep input order', () => {
    const items = [
      item('rice', 'rice', '2026-12-21'), item('peas', 'peas', '2026-12-21'), item('bread', 'bread', '2026-12-21'),
      item('jam', 'jam', '2026-12-21'), item('jam2', 'jam', '2026-12-21'), item('milk', 'milk', '2026-12-21'),
    ];
    const r = eatFirst(items, foods, storage, '2026-12-21');
    expect(r.map((x) => x.item.key)).toEqual(['milk', 'jam', 'jam2', 'bread', 'rice', 'peas']);
    expect(r[1].daysLeft).toBeNull();
  });
  test('unknown food or missing storage sorts after everything and does not crash', () => {
    const items = [
      item('none', null, '2026-12-21'), item('ghost', 'ghost', '2026-12-21'),
      item('peas', 'peas', '2026-12-21'), item('milk', 'milk', '2026-12-21'),
    ];
    const r = eatFirst(items, foods, { ...storage, milk: undefined as never }, '2026-12-21');
    expect(r.map((x) => x.item.key)).toEqual(['peas', 'none', 'ghost', 'milk']);
    expect(r.every((x) => x.daysLeft === null)).toBe(true);
  });
});

describe('wastedKg', () => {
  const foods = new Map<string, Food>([['x', mk('x', 2, 'X')]]);
  const base = { name: 'x', brand: null, gramsFrom: 'user' as const, boughtOn: '2026-12-20' };
  test('adds only tossed items and respects local', () => {
    const items: FridgeItem[] = [
      { ...base, key: '1', foodId: 'x', grams: 1000, local: false, state: 'tossed' },
      { ...base, key: '2', foodId: 'x', grams: 1000, local: false, state: 'ate' },
      { ...base, key: '3', foodId: 'x', grams: 1000, local: true, state: 'tossed' },
      { ...base, key: '4', foodId: 'x', grams: 1000, local: false, state: 'here' },
      { ...base, key: '5', foodId: null, grams: 1000, local: false, state: 'tossed' },
    ];
    // local: transport is 0 here, so the same 2 kg; use a food with transport to see the difference
    expect(wastedKg(items, foods)).toBeCloseTo(4);
    const t = new Map<string, Food>([['x', { ...mk('x', 2, 'X'), perKg: { farm: 2, factory: 0, packaging: 0, transport: 1, store: 0, home: 0 } }]]);
    expect(wastedKg(items, t)).toBeCloseTo(3 + 2.0639);
  });
  test('leaves out a tossed item with a bad weight', () => {
    const bad = [0, -1, NaN, Infinity].map((grams, i): FridgeItem => ({
      ...base, key: `b${i}`, foodId: 'x', grams, local: false, state: 'tossed',
    }));
    const good: FridgeItem = { ...base, key: 'g', foodId: 'x', grams: 1000, local: false, state: 'tossed' };
    expect(wastedKg([...bad, good], foods)).toBeCloseTo(2);
  });
});

describe('mergeReceipt', () => {
  const line = (raw: string, foodId: string | null, brand: string | null, grams: number): ReceiptLine => ({
    raw, name: raw, brand, foodId, grams, gramsFrom: 'receipt', closest: false, unsure: false, price: null,
  });
  const scanned = (foodId: string | null, brand: string | null, grams: number): BasketItem => ({
    key: 'k', foodId, name: 'n', brand, grams, gramsFrom: 'listing', local: false,
  });
  test('two eggs lines and one scanned eggs', () => {
    const lines = [line('e1', 'eggs', null, 600), line('e2', 'eggs', null, 600)];
    const r = mergeReceipt([scanned('eggs', null, 600)], lines);
    expect(r.already).toHaveLength(1);
    expect(r.added).toHaveLength(1);
  });
  test('same brand wins over closer weight', () => {
    const lines = [line('a', 'eggs', 'Other', 600), line('b', 'eggs', 'Happy', 100)];
    const r = mergeReceipt([scanned('eggs', 'Happy', 600)], lines);
    expect(r.already.map((l) => l.raw)).toEqual(['b']);
    expect(r.added.map((l) => l.raw)).toEqual(['a']);
  });
  test('brands match whatever the capitals, accents or spacing', () => {
    const lines = [line('a', 'eggs', 'Other', 600), line('b', 'eggs', 'Kraft', 100)];
    const r = mergeReceipt([scanned('eggs', 'KRAFT', 600)], lines);
    expect(r.already.map((l) => l.raw)).toEqual(['b']);
  });
  test('closest weight when brands do not decide', () => {
    const lines = [line('a', 'eggs', null, 100), line('b', 'eggs', null, 550)];
    const r = mergeReceipt([scanned('eggs', null, 600)], lines);
    expect(r.already.map((l) => l.raw)).toEqual(['b']);
  });
  test('lines with no food are always added', () => {
    const lines = [line('a', null, null, 100)];
    const r = mergeReceipt([scanned(null, null, 100)], lines);
    expect(r.added).toHaveLength(1);
    expect(r.already).toHaveLength(0);
  });
  test('empty basket adds everything', () => {
    const lines = [line('a', 'eggs', null, 1), line('b', 'milk', null, 1)];
    expect(mergeReceipt([], lines)).toEqual({ added: lines, already: [] });
  });
  test('inputs are not changed', () => {
    const basket = [scanned('eggs', null, 600)];
    const lines = [line('a', 'eggs', null, 600), line('b', 'eggs', null, 600)];
    const b = structuredClone(basket);
    const l = structuredClone(lines);
    mergeReceipt(basket, lines);
    expect(basket).toEqual(b);
    expect(lines).toEqual(l);
  });
});
