import { describe, expect, it } from 'vitest';
import { parseRoute, toHash } from '../../app/src/router.ts';

describe('routes', () => {
  it('reads a route and falls back to add', () => {
    expect(parseRoute('#item/peanut-butter')).toEqual({ screen: 'item', id: 'peanut-butter' });
    expect(parseRoute('#nonsense')).toEqual({ screen: 'add', id: null });
    expect(parseRoute('')).toEqual({ screen: 'add', id: null });
    expect(toHash({ screen: 'basket', id: null })).toBe('#basket');
  });

  it('keeps a name with spaces and punctuation through the address', () => {
    const route = { screen: 'company', id: "M&M's / Mars" } as const;
    expect(parseRoute(toHash(route))).toEqual(route);
    expect(parseRoute('#company/%E0%A4%A')).toEqual({ screen: 'company', id: null });
  });
});
