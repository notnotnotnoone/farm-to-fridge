import { describe, expect, it } from 'vitest';
import { FOOD_BY_ID } from '../../app/src/data.ts';
import { addItem, emptyState, loadSample, loadState, removeItem, saveState, updateItem } from '../../app/src/store.ts';
import { basketTotal } from '../../shared/emissions.ts';

const item = { foodId: 'bananas', name: 'bananas', brand: null, grams: 1000, gramsFrom: 'typical', local: false } as const;

describe('store', () => {
  it('the sample basket matches the spec example', () => {
    const { basket } = loadSample(emptyState);
    const three = basket.filter((i) => ['peanut-butter', 'chocolate-hazelnut-spread', 'frozen-waffles'].includes(i.foodId!));
    expect(three.map((i) => i.grams).sort()).toEqual([1000, 400, 560].sort());
    expect(basketTotal(three, FOOD_BY_ID).total).toBeCloseTo(9.1, 1);
    for (const i of basket) expect(FOOD_BY_ID.has(i.foodId!), i.foodId!).toBe(true);
    expect(new Set(basket.map((i) => i.key)).size).toBe(basket.length);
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

  it('keeps an item whose food is gone and counts it as not included', () => {
    const raw = JSON.stringify({ basket: [{ ...item, key: 'a', foodId: 'no-such-food' }] });
    const { basket } = loadState({ getItem: () => raw });
    expect(basket).toHaveLength(1);
    expect(basketTotal(basket, FOOD_BY_ID).notIncluded).toBe(1);
  });
});
