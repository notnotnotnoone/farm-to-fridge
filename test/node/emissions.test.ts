import { expect, test } from 'vitest';
import { basketTotal, footprint, formatKg, kmDriven } from '../../shared/emissions.ts';
import type { BasketItem, Food } from '../../shared/types.ts';

const food = { id: 'x', perKg: { farm: 1, factory: .1, packaging: .2, transport: .3, store: .05, home: .05 } } as Food;

test('multiplies each stage by weight', () => {
  const f = footprint(food, 500);
  expect(f.total).toBeCloseTo(0.85); expect(f.stages.farm).toBeCloseTo(0.5); expect(f.estimate).toBe(false);
});
test('local changes only transport and is an estimate', () => {
  const f = footprint(food, 500, true);
  expect(f.total).toBeCloseTo(0.73195, 5); expect(f.stages.farm).toBeCloseTo(0.5); expect(f.estimate).toBe(true);
});
test('local never raises transport', () => {
  const low = { ...food, perKg: { ...food.perKg, transport: .01 } };
  expect(footprint(low, 1000, true).stages.transport).toBeCloseTo(0.01);
});
test('rejects impossible weights', () => {
  for (const g of [0, -5, NaN, Infinity]) expect(() => footprint(food, g)).toThrow(RangeError);
});
test('basket counts items it could not include', () => {
  const items = [{ key: 'a', foodId: 'x', grams: 1000 }, { key: 'b', foodId: null, grams: 100 },
    { key: 'c', foodId: 'gone', grams: 100 }] as BasketItem[];
  const t = basketTotal(items, new Map([['x', food]]));
  expect(t.total).toBeCloseTo(1.7); expect(t.notIncluded).toBe(2); expect(t.items).toEqual([{ key: 'a', total: t.total }]);
});
test('basket leaves out an item with a bad weight and counts it as not included', () => {
  const items = [{ key: 'a', foodId: 'x', grams: 1000 }, { key: 'b', foodId: 'x', grams: 0 },
    { key: 'c', foodId: 'x', grams: -5 }, { key: 'd', foodId: 'x', grams: NaN },
    { key: 'e', foodId: 'x', grams: Infinity }, { key: 'f', foodId: 'x', grams: '12' }] as unknown as BasketItem[];
  const t = basketTotal(items, new Map([['x', food]]));
  expect(t.total).toBeCloseTo(1.7); expect(t.notIncluded).toBe(5); expect(t.items.map((i) => i.key)).toEqual(['a']);
});
test('empty basket is zero', () => expect(basketTotal([], new Map()).total).toBe(0));
test('driving and display', () => {
  expect(kmDriven(3.62)).toBe(15); expect(kmDriven(0.01)).toBe(1); expect(kmDriven(0)).toBe(0);
  expect([0, 0.04, 0.05, 3.62, 142.4].map(formatKg)).toEqual(['0', '<0.1', '0.1', '3.6', '142']);
});
