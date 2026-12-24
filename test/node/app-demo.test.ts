import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { factsFor } from '../../app/src/companies.ts';
import { FOOD_BY_ID, STORAGE } from '../../app/src/data.ts';
import { DEMO_PRODUCTS, demoState, SAVED_RECEIPT, savedMatch, savedMeal } from '../../app/src/demo.ts';
import { addReceipt, loadState, wastedDollars } from '../../app/src/store.ts';
import { basketTotal } from '../../shared/emissions.ts';
import { eatFirst, wastedKg } from '../../shared/fridge.ts';
import { mergeReceipt } from '../../shared/receipt.ts';
import { swapsFor } from '../../shared/swaps.ts';

const today = '2027-01-03';
const demo = demoState(today);
const brands = (file: string) => (JSON.parse(readFileSync(`public/data/${file}`, 'utf8')) as { brands: { name: string; chain: unknown[] }[] }).brands;

describe('demo', () => {
  it('uses only foods we have, and survives being saved', () => {
    for (const i of [...demo.basket, ...demo.fridge]) expect(FOOD_BY_ID.has(i.foodId!), i.foodId!).toBe(true);
    for (const p of DEMO_PRODUCTS) expect(FOOD_BY_ID.has(p.foodId), p.foodId).toBe(true);
    for (const l of SAVED_RECEIPT) expect(l.foodId === null || FOOD_BY_ID.has(l.foodId), l.raw).toBe(true);
    const keys = [...demo.basket, ...demo.fridge].map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(loadState({ getItem: () => JSON.stringify(demo) })).toEqual(demo);
  });

  it('starts with every checked owner that has a company page, and guessed ones beside them', () => {
    const checked = brands('brands.json').map((b) => b.name);
    const guessed = brands('brand-owners-unverified.json').map((b) => b.name);
    const inBasket = demo.basket.flatMap((i) => i.brand ?? []);
    expect(inBasket.filter((b) => checked.includes(b)).sort()).toEqual(['Clover Leaf', 'Eggo', 'Gerber', 'Kit Kat', 'Kraft peanut butter', "Michelina's", 'Nutella', "President's Choice", 'SkinnyPop', 'Starbucks coffee']);
    for (const b of inBasket) expect(checked.includes(b) || guessed.includes(b), b).toBe(true);
    for (const owner of ['Nestlé', 'Ferrero', 'Kraft Heinz', 'Mars', 'Milton Hershey School Trust', 'FCF', 'Chearavanont family', 'Weston family']) expect(factsFor(owner), owner).not.toBeNull();
    expect(demo.basket.some((i) => i.local)).toBe(true);
    expect(demo.basket.some((i) => swapsFor(FOOD_BY_ID.get(i.foodId!)!, i.grams, [...FOOD_BY_ID.values()]).length)).toBe(true);
  });

  it('keeps the fridge fresh whatever day it is opened', () => {
    const here = eatFirst(demo.fridge, FOOD_BY_ID, STORAGE, today);
    expect(demo.shops.map((s) => s.date)).toEqual(['2026-12-25', '2027-01-01']);
    expect(here[0]!.item.foodId).toBe('chicken-breast');
    for (const { item, daysLeft } of here) expect(daysLeft === null || daysLeft >= 0, item.foodId!).toBe(true);
    expect(new Set(here.map(({ item }) => STORAGE[FOOD_BY_ID.get(item.foodId!)!.storage]!.place))).toEqual(new Set(['fridge', 'counter', 'cupboard', 'freezer']));
    expect(wastedKg(demo.fridge, FOOD_BY_ID)).toBeGreaterThan(0);
    expect(wastedDollars(demo.fridge)).toBeCloseTo(8.98);
  });

  it('the receipt repeats the basket, adds new foods and leaves one to a person', () => {
    const { added, already } = mergeReceipt(demo.basket, SAVED_RECEIPT);
    expect(already).toHaveLength(demo.basket.length);
    expect(added.map((l) => l.foodId)).toEqual(['ground-beef', 'eggs', 'bananas', 'vanilla-yogurt', 'white-bread', null]);
    const { basket } = addReceipt(demo, SAVED_RECEIPT);
    expect(basketTotal(basket, FOOD_BY_ID).notIncluded).toBe(1);
    expect(basket[0]).toMatchObject({ brand: 'Kraft peanut butter', price: 6.99 });
  });

  it('stands in for the AI only when it could not answer', () => {
    const off = { status: 'no-match', code: '0055773001327', name: 'Superfries', brand: 'McCain', reason: 'ai-off' } as const;
    expect(savedMatch(off)).toMatchObject({ status: 'found', foodId: 'frozen-fries', grams: 1500 });
    expect(savedMatch({ ...off, reason: 'none' })).toBeNull();
    expect(savedMatch({ ...off, code: '0000000000000' })).toBeNull();
  });

  it('suggests saved meals only from food that is still there', () => {
    const ids = demo.fridge.filter((i) => i.state === 'here').map((i) => i.foodId!);
    const first = savedMeal(ids)!;
    expect(first.uses).toContain('chicken-breast');
    expect(savedMeal(ids, first.title)!.title).not.toBe(first.title);
    expect(savedMeal(ids.filter((id) => id !== 'chicken-breast'))!.uses).not.toContain('chicken-breast');
    expect(savedMeal(['eggs'])).toBeNull();
  });
});
