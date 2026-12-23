import { describe, expect, it } from 'vitest';
import type { BrandReply } from '../../server/brands.ts';
import { groupByOwner, isCanadian, stepsTo } from '../../app/src/owners.ts';

const found = (verified: boolean, ...chain: string[]): BrandReply => ({
  status: 'found', verified,
  brand: {
    id: 'x', name: 'x', aliases: [], category: '', ratingName: null, checkedOn: '',
    chain: chain.map((company) => ({ company, country: '', relation: 'owned', percent: null, sourceUrl: '', quote: '' })),
  },
});

describe('owners', () => {
  it('merges brands under one top owner, however the company is written, biggest first', () => {
    const groups = groupByOwner([
      { brand: 'Kraft', kg: 1, reply: found(false, 'Kraft Heinz Company', 'Berkshire Hathaway Inc.') },
      { brand: 'KitKat', kg: 2, reply: found(false, 'Nestlé S.A.') },
      { brand: 'Purina', kg: 3, reply: found(true, 'Purina', 'Nestle') },
      { brand: 'Zz', kg: 9, reply: { status: 'unknown' } },
      { brand: 'KitKat', kg: 2, reply: found(false, 'Nestlé S.A.') },
    ]);
    expect(groups.map((g) => [g.owner, g.kg, g.brands.map((b) => b.brand)])).toEqual([
      ['Unknown', 9, ['Zz']],
      ['Nestlé S.A.', 7, ['KitKat', 'Purina']],
      ['Berkshire Hathaway Inc.', 1, ['Kraft']],
    ]);
    expect(groups[1]!.brands.map((b) => b.verified)).toEqual([false, true]);
    expect(groups[2]!.brands[0]!.chain).toEqual(['Kraft Heinz Company', 'Berkshire Hathaway Inc.']);
    expect(groups[0]!.brands[0]).toMatchObject({ chain: [], verified: false });
  });

  it('counts the steps from a brand to a company', () => {
    expect(stepsTo(['Purina', 'Nestlé'], 'Nestlé')).toBe(2);
    expect(stepsTo(['Nestlé S.A.'], 'Nestlé')).toBe(1);
    expect(stepsTo(['Lactalis'], 'Nestlé')).toBeNull();
  });

  it('knows the Canadian top owners on the reviewed list, and no others', () => {
    expect(isCanadian('Weston family')).toBe(true);
    expect(isCanadian('Mars family')).toBe(false);
    expect(isCanadian('Unknown')).toBe(false);
  });
});
