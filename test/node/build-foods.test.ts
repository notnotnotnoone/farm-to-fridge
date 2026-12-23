import { describe, expect, it } from 'vitest';
import { toId } from '../../shared/names.ts';
import { buildFoods, parseAgb } from '../../scripts/build-foods.ts';
import type { StorageFile } from '../../shared/types.ts';

const P = 'Changement_climatique_-_';
const COLS = {
  [`${P}Agriculture`]: 1,
  [`${P}Transformation`]: 2,
  [`${P}Emballage`]: 3,
  [`${P}Transport`]: 4,
  [`${P}Supermarché_et_distribution`]: 5,
  [`${P}Consommation`]: 6,
};
const row = (code: string, name: string, extra: Record<string, unknown> = {}) => ({
  Code_AGB: code,
  LCI_Name: name,
  ...COLS,
  [`${P}biogénique`]: 99,
  [`${P}combustibles_fossiles`]: 98,
  [`${P}changement_d'affectation_des_sols`]: 97,
  ...extra,
});

const storage: StorageFile = {
  fridge: { place: 'fridge', days: 7, text: 'Keep cold.', sourceUrl: 'https://example.org' },
};
const looks = {
  apple: { model: 'apple', colors: { main: '#f00' } },
  pear: { model: 'pear', colors: { main: '#0f0' } },
};
const map = {
  apple: { agb: '1', typicalGrams: 150, storage: 'fridge' },
  pear: { agb: null, why: 'no match', typicalGrams: 180, storage: 'fridge' },
};
const agb = () => parseAgb([row('1', 'Apple, raw')]);

describe('toId', () => {
  it('strips accents and apostrophes and hyphenates the rest', () => {
    expect(toId("Lay's Crème Brûlée")).toBe('lays-creme-brulee');
    expect(toId('Lay\u2019s  chips')).toBe('lays-chips');
  });
});

describe('parseAgb', () => {
  it('puts the six columns on the right stages and ignores the others', () => {
    const food = agb().get('1');
    expect(food).toEqual({
      name: 'Apple, raw',
      perKg: { farm: 1, factory: 2, packaging: 3, transport: 4, store: 5, home: 6 },
    });
  });
  it('names the column when one is missing', () => {
    const r = row('1', 'Apple');
    delete (r as Record<string, unknown>)[`${P}Emballage`];
    expect(() => parseAgb([r])).toThrow(`${P}Emballage`);
  });
  it('names the column when a value is not a number', () => {
    expect(() => parseAgb([row('1', 'Apple', { [`${P}Transport`]: 'x' })])).toThrow(`${P}Transport`);
  });
});

describe('buildFoods', () => {
  it('fills swapGroup and look, and leaves out agb null foods', () => {
    const foods = buildFoods(agb(), map, looks, { fruit: ['apple'] }, storage);
    expect(foods).toHaveLength(1);
    expect(foods[0]).toMatchObject({
      id: 'apple',
      name: 'apple',
      agb: '1',
      agbName: 'Apple, raw',
      typicalGrams: 150,
      swapGroup: 'fruit',
      storage: 'fridge',
      look: looks.apple,
    });
  });
  it('gives swapGroup null when the food is in no group', () => {
    expect(buildFoods(agb(), map, looks, {}, storage)[0]!.swapGroup).toBeNull();
  });
  it('rejects an unknown agb code', () => {
    const m = { ...map, apple: { ...map.apple, agb: '404' } };
    expect(() => buildFoods(agb(), m, looks, {}, storage)).toThrow('404');
  });
  it('rejects a looks food missing from the map', () => {
    const l = { ...looks, plum: looks.pear };
    expect(() => buildFoods(agb(), map, l, {}, storage)).toThrow('plum');
  });
  it('rejects a map name missing from looks', () => {
    const m = { ...map, plum: map.apple };
    expect(() => buildFoods(agb(), m, looks, {}, storage)).toThrow('plum');
  });
  it('rejects agb null without why', () => {
    const m = { ...map, pear: { agb: null, typicalGrams: 1, storage: 'fridge' } };
    expect(() => buildFoods(agb(), m, looks, {}, storage)).toThrow('pear');
  });
  it('rejects an unknown storage class', () => {
    const m = { ...map, apple: { ...map.apple, storage: 'attic' } };
    expect(() => buildFoods(agb(), m, looks, {}, storage)).toThrow('attic');
  });
  it('rejects a swap group naming an unknown food', () => {
    expect(() => buildFoods(agb(), map, looks, { fruit: ['plum'] }, storage)).toThrow('plum');
  });
  it('rejects a swap group naming a left-out food', () => {
    expect(() => buildFoods(agb(), map, looks, { fruit: ['pear'] }, storage)).toThrow('pear');
  });
  it('rejects a food in two groups', () => {
    expect(() =>
      buildFoods(agb(), map, looks, { a: ['apple'], b: ['apple'] }, storage),
    ).toThrow('apple');
  });
  it('rejects two names giving one id', () => {
    const l = { ...looks, 'Apple!': looks.apple };
    const m = { ...map, 'Apple!': { ...map.apple } };
    expect(() => buildFoods(agb(), m, l, {}, storage)).toThrow('apple');
  });
});
