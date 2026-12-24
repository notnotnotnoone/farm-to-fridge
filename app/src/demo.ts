import type { ProductReply } from '../../server/products.ts';
import type { Meal } from '../../server/meals.ts';
import { basketTotal } from '../../shared/emissions.ts';
import type { FridgeItem } from '../../shared/fridge.ts';
import type { ReceiptLine } from '../../shared/receipt.ts';
import type { BasketItem } from '../../shared/types.ts';
import { FOOD_BY_ID } from './data.ts';
import type { State } from './store.ts';

// Sample groceries for someone with none nearby. Prices and dates are made up. Foods, brands, sizes
// and scores are real: the brands are the ones with checked owners, or whose owner is well known.

type Row = [foodId: string, grams: number, more?: Partial<BasketItem>];

const item = (key: string, [foodId, grams, more]: Row): BasketItem => ({
  key, foodId, name: FOOD_BY_ID.get(foodId)?.name ?? foodId, brand: null, grams, gramsFrom: 'listing', local: false, ...more,
});

const BASKET: Row[] = [
  ['peanut-butter', 1000, { name: 'Kraft smooth peanut butter', brand: 'Kraft peanut butter', nutriScore: 'c' }],
  ['chocolate-hazelnut-spread', 375, { name: 'Nutella', brand: 'Nutella', nutriScore: 'e' }],
  ['chocolate-wafer-bar', 180, { name: 'Kit Kat', brand: 'Kit Kat', nutriScore: 'e' }],
  // The brand is "Starbucks coffee" because the licence leaves out Starbucks bottled drinks.
  ['baby-food', 128, { name: 'Gerber fruit purée', brand: 'Gerber' }],
  ['coffee-beans', 340, { name: 'Starbucks coffee beans', brand: 'Starbucks coffee' }],
  ['frozen-waffles', 560, { name: 'Eggo waffles', brand: 'Eggo', nutriScore: 'd' }],
  ['cheddar', 400, { name: 'Armstrong old cheddar', brand: 'Armstrong', nutriScore: 'd' }],
  ['2-milk', 2060, { name: 'Neilson 2% milk', brand: 'Neilson', nutriScore: 'b' }],
  // The four with the longest checked chains: to a school, Taiwan, Thailand and back to Canada.
  ['popcorn', 125, { name: 'SkinnyPop popcorn', brand: 'SkinnyPop', nutriScore: 'c' }],
  ['canned-tuna', 170, { name: 'Clover Leaf tuna', brand: 'Clover Leaf', nutriScore: 'a' }],
  ['frozen-lasagna', 255, { name: 'Michelina’s lasagna', brand: "Michelina's", gramsFrom: 'typical' }],
  ['maple-syrup', 500, { name: 'PC maple syrup', brand: "President's Choice", nutriScore: 'c' }],
  ['apples', 1000, { gramsFrom: 'typical', local: true }],
];

type Bought = Row | [...Row, FridgeItem['state']];
const SHOPS: { daysAgo: number; items: Bought[] }[] = [
  {
    daysAgo: 9,
    items: [
      ['strawberries', 454, { price: 4.99 }, 'tossed'], ['salad-mix', 350, { price: 3.99 }, 'tossed'], ['salmon-fillet', 454, { price: 13.99 }, 'ate'],
      ['bagels', 330, { price: 3.49 }, 'ate'], ['parmesan', 200, { price: 8.99 }], ['white-rice', 1000, { price: 3.99 }],
    ],
  },
  {
    daysAgo: 2,
    items: [
      ['chicken-breast', 500, { price: 9.49 }], ['broccoli', 500, { price: 2.99 }], ['greek-yogurt', 650, { price: 5.99 }], ['spinach', 300, { price: 3.99 }],
      ['carrots', 1000, { price: 2.49 }], ['white-bread', 675, { price: 3.29 }], ['tomatoes', 500, { price: 2.99 }], ['spaghetti', 500, { price: 2.29 }],
      ['pasta-sauce', 680, { price: 3.49 }], ['frozen-berries', 750, { price: 6.99 }],
    ],
  },
];

function before(today: string, days: number): string {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

export function demoState(today: string): State {
  const shops = SHOPS.map(({ daysAgo, items }, s) => ({
    date: before(today, daysAgo),
    items: items.map((row, i) => ({ ...item(`demo-${s}-${i}`, row as Row), state: row[3] ?? 'here' })),
  }));
  return {
    basket: BASKET.map((row, i) => item(`demo-${i}`, row)),
    fridge: shops.flatMap(({ date, items }) => items.map((i): FridgeItem => ({ ...i, boughtOn: date }))),
    shops: shops.map(({ date, items }) => {
      const bought = items.map(({ state: _, ...i }): BasketItem => i);
      return { date, items: bought, total: basketTotal(bought, FOOD_BY_ID).total };
    }),
  };
}

// Real products from the barcode list. `ai` marks a name that isn't a food in our list, so AI has to match it.
export const DEMO_PRODUCTS: { code: string; name: string; brand: string; foodId: string; ai?: boolean }[] = [
  { code: '0055773001327', name: 'Superfries', brand: 'McCain', foodId: 'frozen-fries', ai: true },
  { code: '0062942001002', name: 'Creamy Vanilla Ice Cream', brand: 'Chapman’s', foodId: 'ice-cream', ai: true },
  { code: '0068721022336', name: 'White Bread', brand: 'Dempster’s', foodId: 'white-bread' },
  { code: '0066096123306', name: 'Butter', brand: 'Lactantia', foodId: 'salted-butter', ai: true },
  { code: '0064200116442', name: 'Spaghetti', brand: 'Catelli', foodId: 'spaghetti' },
  { code: '0025293001503', name: 'Almond Milk', brand: 'Silk', foodId: 'almond-milk' },
];

// Stands in for the AI match, only when the AI could not answer.
const SAVED_MATCHES: Record<string, { grams: number; nutriScore: 'c' | 'e' }> = {
  '0055773001327': { grams: 1500, nutriScore: 'c' },
  '0062942001002': { grams: 2160, nutriScore: 'c' },
  '0066096123306': { grams: 454, nutriScore: 'e' },
};
export function savedMatch(reply: ProductReply): ProductReply | null {
  if (reply.status !== 'no-match' || reply.reason === 'none') return null;
  const saved = SAVED_MATCHES[reply.code];
  const product = DEMO_PRODUCTS.find((p) => p.code === reply.code);
  if (!saved || !product) return null;
  return { status: 'found', code: reply.code, name: reply.name, brand: reply.brand, foodId: product.foodId, closest: false, gramsFrom: 'listing', ...saved };
}

// The picture is drawn from these lines by scripts/build-receipt.ts, so the two always agree.
export const DEMO_RECEIPT = '/demo/receipt.jpg';
const line = (raw: string, price: number, foodId: string | null, name: string, brand: string | null, grams: number | null): ReceiptLine => ({
  raw, name, brand, foodId, price, closest: false, unsure: foodId === null,
  grams: grams ?? FOOD_BY_ID.get(foodId ?? '')?.typicalGrams ?? 0, gramsFrom: grams === null ? 'typical' : 'receipt',
});
export const SAVED_RECEIPT: ReceiptLine[] = [
  line('KRFT PNT BTR SMTH 1KG', 6.99, 'peanut-butter', 'Smooth peanut butter', 'Kraft', 1000),
  line('NUTELLA 375G', 5.49, 'chocolate-hazelnut-spread', 'Nutella', 'Nutella', 375),
  line('KIT KAT 4X45G', 4.99, 'chocolate-wafer-bar', 'Kit Kat', 'Kit Kat', 180),
  line('GERBER ORG PEAR BAN 128G', 2.49, 'baby-food', 'Gerber fruit purée', 'Gerber', 128),
  line('STARBKS WHL BEANS 340G', 12.99, 'coffee-beans', 'Starbucks coffee beans', 'Starbucks', 340),
  line('EGGO WFL ORIG 560G', 5.49, 'frozen-waffles', 'Eggo waffles', 'Eggo', 560),
  line('ARMSTRNG OLD CHED 400G', 8.49, 'cheddar', 'Armstrong old cheddar', 'Armstrong', 400),
  line('NEILSON 2% MLK 2L', 4.99, '2-milk', 'Neilson 2% milk', 'Neilson', 2000),
  line('SKINNYPOP ORIG 125G', 4.79, 'popcorn', 'SkinnyPop popcorn', 'SkinnyPop', 125),
  line('CLVR LF FLKD TUNA 170G', 2.29, 'canned-tuna', 'Clover Leaf flaked tuna', 'Clover Leaf', 170),
  line('MICHELINAS LASAGNA 255G', 2.99, 'frozen-lasagna', 'Michelina’s lasagna', "Michelina's", 255),
  line('PC MAPLE SYRUP 500G', 9.99, 'maple-syrup', 'PC maple syrup', "President's Choice", 500),
  line('GALA APPLES 1.000KG', 4.39, 'apples', 'Gala apples', null, 1000),
  line('LN GRND BEEF 0.454KG', 8.99, 'ground-beef', 'Lean ground beef', null, 454),
  line('LRG WHT EGGS 12CT', 4.49, 'eggs', 'Large eggs', null, null),
  line('BANANAS 1.100KG', 1.91, 'bananas', 'Bananas', null, 1100),
  line('ACTIVIA VAN YOG 650G', 5.79, 'vanilla-yogurt', 'Activia vanilla yogurt', 'Activia', 650),
  line('DMPSTR WHT BRD 570G', 3.99, 'white-bread', 'Dempster’s white bread', "Dempster's", 570),
  // Our food list has no tea leaves or bags, so this one is left for a person.
  line('TETLEY ORNG PEKOE 72S', 6.99, null, 'Orange pekoe tea', 'Tetley', null),
];

const SAVED_MEALS: Meal[] = [
  {
    title: 'Chicken and broccoli spaghetti', uses: ['chicken-breast', 'broccoli', 'spaghetti', 'parmesan'],
    steps: ['Boil the spaghetti. Add the broccoli for the last 3 minutes.', 'Cut the chicken small and fry it in oil until no pink is left.', 'Drain, then toss everything with a little pasta water.', 'Grate the parmesan on top.'],
  },
  {
    title: 'Tomato and spinach pasta', uses: ['spinach', 'tomatoes', 'spaghetti', 'pasta-sauce'],
    steps: ['Boil the spaghetti.', 'Chop the tomatoes and warm them in the pasta sauce.', 'Stir in the spinach until it wilts.', 'Mix with the drained spaghetti.'],
  },
  {
    title: 'Yogurt with warm berries', uses: ['greek-yogurt', 'frozen-berries'],
    steps: ['Warm the berries in a pan until they go soft.', 'Spoon them over the yogurt.'],
  },
];
// A saved meal that can be made from what is still there, and isn't the one already shown.
export const savedMeal = (foodIds: string[], shown?: string): Meal | null => {
  const possible = SAVED_MEALS.filter((m) => m.uses.every((id) => foodIds.includes(id)));
  return possible[(possible.findIndex((m) => m.title === shown) + 1) % possible.length] ?? null;
};
