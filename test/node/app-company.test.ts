import { describe, expect, it } from 'vitest';
import type { BrandReply } from '../../server/brands.ts';
import { RATINGS } from '../../app/src/data.ts';
import { groupByOwner, ownerRating } from '../../app/src/owners.ts';
import { itemFromProduct } from '../../app/src/scan.ts';

const found = (verified: boolean, company: string, ratingName: string | null): BrandReply => ({
  status: 'found', verified,
  brand: { id: 'x', name: 'x', aliases: [], category: '', ratingName, checkedOn: '',
    chain: [{ company, country: '', relation: 'owned', percent: null, sourceUrl: '', quote: '' }] },
});
const rating = (...replies: BrandReply[]) =>
  ownerRating(groupByOwner(replies.map((reply, i) => ({ brand: `b${i}`, kg: 1, reply })))[0]!.brands, RATINGS);

describe('company ratings', () => {
  it('ranks a company reached through a checked chain', () => {
    expect(rating(found(true, 'Nestlé', 'Nestle'))).toMatchObject({ outOf: RATINGS.companies.length, total: 53.2 });
    expect(rating(found(false, 'Nestlé', null), found(true, 'Nestlé', 'Nestle'))).not.toBeNull();
  });

  it('does not rank a company missing from the ratings, or one reached only by an AI guess', () => {
    expect(rating(found(true, 'Ferrero family', null))).toBeNull();
    expect(rating(found(false, 'Nestle', 'Nestle'))).toBeNull();
    expect(rating({ status: 'unknown' })).toBeNull();
  });
});

describe('itemFromProduct', () => {
  it('keeps the Nutri-Score', () => {
    const reply = { code: '1', name: 'PB', brand: null, status: 'found', foodId: 'peanut-butter', closest: false, grams: 750, gramsFrom: 'listing', nutriScore: 'c' } as const;
    expect(itemFromProduct(reply)).toMatchObject({ nutriScore: 'c' });
  });
});
