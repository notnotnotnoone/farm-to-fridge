import { describe, expect, it } from 'vitest';
import { FOOD_BY_ID } from '../../app/src/data.ts';
import { addItem, emptyState, itemKg, loadState, removeItem, saveState, updateItem } from '../../app/src/store.ts';
import { basketTotal } from '../../shared/emissions.ts';

const item = { foodId: 'bananas', name: 'bananas', brand: null, grams: 1000, gramsFrom: 'typical', local: false } as const;

describe('store', () => {
  it('adds up the spec example', () => {
    const three = ([['peanut-butter', 1000], ['chocolate-hazelnut-spread', 400], ['frozen-waffles', 560]] as const)
      .map(([foodId, grams]) => ({ ...item, key: foodId, foodId, grams }));
    expect(basketTotal(three, FOOD_BY_ID).total).toBeCloseTo(9.1, 1);
  });

  it('keeps the demo apart from the real basket', () => {
    const saved = new Map<string, string>();
    const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
    const mine = addItem(emptyState, item);
    saveState(storage, mine);
    saveState(storage, emptyState, 'ftf.demo');
    expect(loadState(storage)).toEqual(mine);
    expect(loadState(storage, 'ftf.demo')).toEqual(emptyState);
  });

  it('adds, changes and removes items, and reads back what it saved', () => {
    let state = addItem(addItem(emptyState, item), item);
    expect(state.basket[0]!.key).not.toBe(state.basket[1]!.key);
    state = updateItem(state, state.basket[0]!.key, { grams: 500, gramsFrom: 'user' });
    state = removeItem(state, state.basket[1]!.key);
    let saved = '';
    saveState({ setItem: (_key, value) => void (saved = value) }, state);
    expect(loadState({ getItem: () => saved })).toEqual(state);
    expect(state.basket).toMatchObject([{ grams: 500, gramsFrom: 'user' }]);
  });

  it('opens with an empty state when the saved data is junk', () => {
    for (const raw of ['{', '[]', 'null', '{"basket":5}', '{"basket":[null,{"key":1}]}', null]) {
      expect(loadState({ getItem: () => raw }), String(raw)).toEqual(emptyState);
    }
    expect(loadState({ getItem: () => { throw new Error('blocked'); } })).toEqual(emptyState);
  });

  it('gives no kilograms for an item with no usable weight or food, without throwing', () => {
    const base = { ...item, key: 'a' };
    expect([itemKg({ ...base, grams: 0 }), itemKg({ ...base, grams: -5 }), itemKg({ ...base, foodId: null })]).toEqual([0, 0, 0]);
    expect(itemKg(base)).toBeGreaterThan(0);
  });

  it('cleans saved fields that would break a screen', () => {
    const row = { ...item, key: 'a', brand: 7, price: '3.50' };
    const raw = JSON.stringify({
      basket: [row],
      fridge: [{ ...row, boughtOn: '2026-12-23', state: 'rotten' }, { ...row, boughtOn: 'yesterday', state: 'here' }],
      shops: [{ date: '2026-12-23', total: 'lots', items: [] }, { date: '2026-12-23', total: 2, items: [row, null] }],
    });
    const state = loadState({ getItem: () => raw });
    expect(state.basket[0]).toMatchObject({ brand: null, price: null });
    expect(state.fridge).toMatchObject([{ state: 'here', boughtOn: '2026-12-23', brand: null, price: null }]);
    expect(state.fridge).toHaveLength(1);
    expect(state.shops).toHaveLength(1);
    expect(state.shops[0]!.items).toMatchObject([{ brand: null }]);
  });

  it('keeps an item whose food is gone and counts it as not included', () => {
    const raw = JSON.stringify({ basket: [{ ...item, key: 'a', foodId: 'no-such-food' }] });
    const { basket } = loadState({ getItem: () => raw });
    expect(basket).toHaveLength(1);
    expect(basketTotal(basket, FOOD_BY_ID).notIncluded).toBe(1);
  });
});
