import { describe, expect, it } from 'vitest';
import { createScanGate, itemFromProduct } from '../../app/src/scan.ts';

describe('createScanGate', () => {
  it('lets one code through once while the camera keeps seeing it', () => {
    const gate = createScanGate(4000);
    expect([gate('055', 0), gate('055', 100), gate('066', 200), gate('055', 3000), gate('055', 8000)])
      .toEqual([true, false, true, false, true]);
  });
});

describe('itemFromProduct', () => {
  const base = { code: '1', name: 'Smooth PB', brand: 'Kraft' };

  it('turns a matched product into an item with its listed weight', () => {
    const reply = { ...base, status: 'found', foodId: 'peanut-butter', closest: false, grams: 750, gramsFrom: 'listing', nutriScore: 'c' } as const;
    expect(itemFromProduct(reply)).toEqual({ foodId: 'peanut-butter', name: 'Smooth PB', brand: 'Kraft', grams: 750, gramsFrom: 'listing', local: false, nutriScore: 'c' });
  });

  it('keeps an unmatched product as an item with no food', () => {
    expect(itemFromProduct({ ...base, status: 'no-match', reason: 'none' }))
      .toEqual({ foodId: null, name: 'Smooth PB', brand: 'Kraft', grams: 0, gramsFrom: 'typical', local: false });
  });

  it('gives nothing for an unknown or store-printed code', () => {
    expect(itemFromProduct({ status: 'unknown-product', code: '1' })).toBeNull();
    expect(itemFromProduct({ status: 'in-store', code: '1' })).toBeNull();
  });
});
