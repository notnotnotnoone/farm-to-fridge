import { describe, expect, it } from 'vitest';
import { FOOD_BY_ID, FOODS } from '../../app/src/data.ts';
import { landFor } from '../../app/src/scene/lands.ts';
import { build, MODELS } from '../../app/src/scene/models.js';

const main = (id: string) => landFor(FOOD_BY_ID.get(id)!)[0]!.model;

describe('landFor', () => {
  it('gives every food real farm props whose shares add to 1, and a food model that builds', () => {
    for (const food of FOODS) {
      const land = landFor(food);
      expect(land.reduce((a, p) => a + p.share, 0), food.name).toBeCloseTo(1);
      for (const p of land) expect(MODELS, `${food.name}: ${p.model}`).toHaveProperty(p.model);
      expect(MODELS, food.name).toHaveProperty(food.look.model);
      expect(() => build(food.look.model, food.look.colors), food.name).not.toThrow();
    }
  }, 60_000);

  it('puts foods on the farm they come from', () => {
    expect([main('peanut-butter'), main('cheddar'), main('chicken-breast'), main('eggs'), main('bananas'), main('2-milk')])
      .toEqual(['field-low', 'cow', 'hen', 'hen', 'palm', 'cow']);
    expect(landFor(FOOD_BY_ID.get('chocolate-hazelnut-spread')!).map((p) => p.model)).toEqual(['tree-pods', 'cow', 'tree-nut']);
  });
});
