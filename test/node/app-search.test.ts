import { describe, expect, it } from 'vitest';
import { FOODS } from '../../app/src/data.ts';
import { searchFoods } from '../../app/src/search.ts';

const names = (q: string) => searchFoods(q, FOODS).map((f) => f.name);

describe('searchFoods', () => {
  it('finds a food by the start of each word, in any order', () => {
    expect(names('banan')[0]).toBe('bananas');
    expect(names('butter pea')[0]).toBe('peanut butter');
    expect(names('EGG')[0]).toBe('eggs');
  });

  it('gives nothing for nothing and at most 20 results', () => {
    expect(names('   ')).toEqual([]);
    expect(names('zzzz')).toEqual([]);
    expect(names('c').length).toBeLessThanOrEqual(20);
  });
});
