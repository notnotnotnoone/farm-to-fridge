import { describe, expect, it } from 'vitest';
import { fitWithin, RECEIPT_MESSAGES } from '../../app/src/photo.ts';
import { addItem, addReceipt, emptyState } from '../../app/src/store.ts';
import type { ReceiptLine } from '../../shared/receipt.ts';

const line = (foodId: string | null, name: string, grams = 1000): ReceiptLine =>
  ({ raw: name.toUpperCase(), name, brand: null, foodId, grams, gramsFrom: 'receipt', closest: false, unsure: foodId === null, price: 4.5 });

describe('fitWithin', () => {
  it('shrinks the long side to 1600 and leaves small photos alone', () => {
    expect(fitWithin(4000, 3000)).toEqual({ w: 1600, h: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ w: 1200, h: 1600 });
    expect(fitWithin(800, 600)).toEqual({ w: 800, h: 600 });
  });
});

describe('addReceipt', () => {
  it('counts a scanned food once and remembers its price', () => {
    const scanned = addItem(emptyState, { foodId: 'peanut-butter', name: 'Kraft PB', brand: null, grams: 1000, gramsFrom: 'listing', local: false });
    const state = addReceipt(scanned, [line('peanut-butter', 'Peanut butter'), line('eggs', 'Eggs', 600), line(null, 'Mystery', 0)]);
    expect(state.basket.map((i) => i.foodId)).toEqual(['peanut-butter', 'eggs', null]);
    expect(state.basket[0]).toMatchObject({ name: 'Kraft PB', price: 4.5 });
    expect(state.basket[1]).toMatchObject({ grams: 600, gramsFrom: 'receipt', price: 4.5 });
  });

  it('has a message for each way reading can fail', () => {
    for (const code of ['offline', 'bad-type', 'too-large', 'unreadable', 'ai-off', 'daily-cap', 'slow-down']) {
      expect(RECEIPT_MESSAGES[code], code).toBeTruthy();
    }
  });
});
