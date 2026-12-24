import { useState } from 'react';
import type { FridgeItem } from '../../shared/fridge.ts';
import { basketTotal, footprint, hasUsableGrams } from '../../shared/emissions.ts';
import { mergeReceipt, type ReceiptLine } from '../../shared/receipt.ts';
import type { BasketItem } from '../../shared/types.ts';
import { FOOD_BY_ID } from './data.ts';
import { demoState } from './demo.ts';

export type Shop = { date: string; total: number; items: BasketItem[] };
export type State = { basket: BasketItem[]; fridge: FridgeItem[]; shops: Shop[] };

export const emptyState: State = { basket: [], fridge: [], shops: [] };
const KEY = 'ftf.v1';
const DEMO_KEY = 'ftf.demo';

// Saved data may be from an older version or edited by hand, so only well-formed rows survive.
const isItem = (value: unknown): value is BasketItem => {
  const i = value as BasketItem;
  return (
    !!i && typeof i.key === 'string' && typeof i.name === 'string' && typeof i.grams === 'number' &&
    (i.foodId === null || typeof i.foodId === 'string')
  );
};
// A wrong-typed brand or price would crash the screen that reads it.
const clean = <T extends BasketItem>(item: T): T => ({
  ...item,
  brand: typeof item.brand === 'string' ? item.brand : null,
  ...(item.price !== undefined && { price: typeof item.price === 'number' ? item.price : null }),
});

export function itemKg(item: BasketItem): number {
  const food = FOOD_BY_ID.get(item.foodId ?? '');
  return food && hasUsableGrams(item.grams) ? footprint(food, item.grams, item.local).total : 0;
}

const list = <T>(value: unknown, ok: (v: unknown) => boolean): T[] => (Array.isArray(value) ? (value.filter(ok) as T[]) : []);

export function loadState(storage: Pick<Storage, 'getItem'>, key = KEY): State {
  try {
    const saved = JSON.parse(storage.getItem(key) ?? '{}') as Partial<State> | null;
    return {
      basket: list<BasketItem>(saved?.basket, isItem).map(clean),
      fridge: list<FridgeItem>(saved?.fridge, (v) => isItem(v) && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test((v as FridgeItem).boughtOn))
        .map((i) => clean<FridgeItem>({ ...i, state: i.state === 'ate' || i.state === 'tossed' ? i.state : 'here' })),
      shops: list<Shop>(saved?.shops, (v) => !!v && typeof (v as Shop).date === 'string' && typeof (v as Shop).total === 'number' && Array.isArray((v as Shop).items))
        .map((s) => ({ ...s, items: list<BasketItem>(s.items, isItem).map(clean) })),
    };
  } catch {
    return emptyState;
  }
}

export function saveState(storage: Pick<Storage, 'setItem'>, state: State, key = KEY): void {
  try {
    storage.setItem(key, JSON.stringify(state));
  } catch {
    // Storage is full or blocked: the basket still works until the page closes.
  }
}

let made = 0;
export const newKey = () => `${Date.now().toString(36)}-${(made++).toString(36)}`;

export const addItem = (state: State, item: Omit<BasketItem, 'key'>): State => ({
  ...state,
  basket: [...state.basket, { ...item, key: newKey() }],
});
export const updateItem = (state: State, key: string, patch: Partial<BasketItem>): State => ({
  ...state,
  basket: state.basket.map((i) => (i.key === key ? { ...i, ...patch } : i)),
});
export const removeItem = (state: State, key: string): State => ({
  ...state,
  basket: state.basket.filter((i) => i.key !== key),
});

// Scanned items stand for their receipt lines, and take the price printed there.
export function addReceipt(state: State, lines: ReceiptLine[]): State {
  const { added, already } = mergeReceipt(state.basket, lines);
  const basket = [...state.basket];
  for (const line of already) {
    const at = basket.findIndex((i) => i.foodId === line.foodId && i.price == null);
    if (at >= 0) basket[at] = { ...basket[at]!, price: line.price };
  }
  for (const { name, brand, foodId, grams, gramsFrom, price } of added) {
    basket.push({ key: newKey(), foodId, name, brand, grams, gramsFrom, local: false, price });
  }
  return { ...state, basket };
}

export const localDate = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

export function doneShopping(state: State, today: string): State {
  if (!state.basket.length) return state;
  return {
    basket: [],
    fridge: [...state.fridge, ...state.basket.map((i): FridgeItem => ({ ...i, boughtOn: today, state: 'here' }))],
    shops: [...state.shops, { date: today, total: basketTotal(state.basket, FOOD_BY_ID).total, items: state.basket }],
  };
}

export const markItem = (state: State, key: string, to: FridgeItem['state']): State => ({
  ...state,
  fridge: state.fridge.map((i) => (i.key === key ? { ...i, state: to } : i)),
});

export const wastedDollars = (fridge: FridgeItem[]) =>
  fridge.reduce((sum, i) => sum + (i.state === 'tossed' ? (i.price ?? 0) : 0), 0);

const read = (demo: boolean) => ({ demo, state: loadState(localStorage, demo ? DEMO_KEY : KEY) });

// The demo is saved apart, so a person's own basket is still there when they leave it.
export function useStore() {
  const [{ state, demo }, setAll] = useState(() => read(localStorage.getItem(DEMO_KEY) !== null));
  const set = (change: (s: State) => State) =>
    setAll((before) => {
      const next = change(before.state);
      saveState(localStorage, next, before.demo ? DEMO_KEY : KEY);
      return { ...before, state: next };
    });
  const startDemo = () => {
    const fresh = demoState(localDate());
    saveState(localStorage, fresh, DEMO_KEY);
    setAll({ demo: true, state: fresh });
  };
  const leaveDemo = () => {
    localStorage.removeItem(DEMO_KEY);
    setAll(read(false));
  };
  return { state, set, demo, startDemo, leaveDemo };
}

export type Store = ReturnType<typeof useStore>;
