import { describe, expect, it } from 'vitest';
import { FOOD_BY_ID } from '../../app/src/data.ts';
import { addItem, doneShopping, emptyState, localDate, markItem, wastedDollars } from '../../app/src/store.ts';
import { wastedKg } from '../../shared/fridge.ts';

const item = { foodId: 'eggs', name: 'Eggs', brand: null, grams: 600, gramsFrom: 'receipt', local: false, price: 4 } as const;
const shopped = doneShopping(addItem(addItem(emptyState, item), { ...item, foodId: 'bananas', name: 'Bananas', grams: 1000, price: null }), '2026-12-23');

describe('fridge', () => {
  it('moves the whole basket in and records the shop', () => {
    expect(shopped.basket).toEqual([]);
    expect(shopped.fridge.map((i) => [i.name, i.boughtOn, i.state])).toEqual([['Eggs', '2026-12-23', 'here'], ['Bananas', '2026-12-23', 'here']]);
    expect(shopped.shops).toHaveLength(1);
    expect(shopped.shops[0]).toMatchObject({ date: '2026-12-23' });
    expect(shopped.shops[0]!.total).toBeCloseTo(2.04, 1);
    expect(doneShopping(shopped, '2026-12-24')).toBe(shopped);
  });

  it('counts tossed food in kilograms and, when it has a price, dollars', () => {
    const tossed = markItem(markItem(shopped, shopped.fridge[0]!.key, 'tossed'), shopped.fridge[1]!.key, 'tossed');
    expect(wastedKg(tossed.fridge, FOOD_BY_ID)).toBeCloseTo(shopped.shops[0]!.total);
    expect(wastedDollars(tossed.fridge)).toBe(4);
    const undone = markItem(tossed, shopped.fridge[0]!.key, 'here');
    expect(wastedDollars(undone.fridge)).toBe(0);
  });

  it("dates a shop by the person's own day, not the UTC day", () => {
    expect(localDate(new Date(2026, 11, 23, 23, 30))).toBe('2026-12-23');
    expect(localDate(new Date(2027, 0, 5, 0, 10))).toBe('2027-01-05');
  });
});
