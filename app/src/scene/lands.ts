import type { Food } from '../../../shared/types.ts';

export type Land = { share: number; model: string }[];
const one = (model: string): Land => [{ share: 1, model }];

// The first rule that matches the food's name wins, so plants come before the dairy words they contain.
const BY_NAME: [RegExp, Land][] = [
  [/\bbuns?\b/, one('field-wheat')],
  [/seed|butternut|squash/, one('field-low')],
  [/turkey/, one('hen')],
  [/hazelnut spread/, [{ share: 0.63, model: 'tree-pods' }, { share: 0.29, model: 'cow' }, { share: 0.08, model: 'tree-nut' }]],
  [/chocolate wafer/, [{ share: 0.68, model: 'tree-pods' }, { share: 0.25, model: 'cow' }, { share: 0.07, model: 'field-wheat' }]],
  [/waffle/, [{ share: 0.74, model: 'cow' }, { share: 0.19, model: 'field-wheat' }, { share: 0.07, model: 'hen' }]],
  [/chocolate|cocoa|candy bar/, [{ share: 0.65, model: 'tree-pods' }, { share: 0.35, model: 'cow' }]],
  [/peanut|\bsoy|tofu|coffee/, one('field-low')],
  [/coconut|banana|\bpalm|\bdates?\b/, one('palm')],
  [/almond|cashew|walnut|pecan|pistachio|hazelnut|\bnuts?\b|tahini/, one('tree-nut')],
  [/\boats?\b|oatmeal/, one('field-wheat')],
  [/\brice\b/, one('paddy')],
  [/\bgrapes?\b|\bwine\b|raisin/, one('vine')],
  [/\bhoney\b/, one('beehive')],
  [/maple|apple|orange|peach|lemon|mandarin|grapefruit/, one('tree-round')],
  [/\blamb\b|mutton/, one('sheep')],
  [/pork|bacon|\bham\b|sausage|pepperoni|salami|hot dog/, one('pig')],
  [/chicken|turkey|poultry|\beggs?\b/, one('hen')],
  [/fish|salmon|tuna|shrimp|seafood|crab|lobster|\bcod\b|sardine|mussel|scallop/, one('fish-pen')],
  [/beef|steak|milk|cheese|butter|cream|yogurt|yoghurt|poutine|gravy/, one('cow')],
  [/burger|meat/, one('cow')],
];

const BY_MODEL: Record<string, string> = {
  apple: 'tree-round', pear: 'tree-round', peach: 'tree-round', cherry: 'tree-round', plum: 'tree-round',
  orange: 'tree-round', lemon: 'tree-round', mango: 'tree-round', avocado: 'tree-round', kiwi: 'vine', grapes: 'vine',
  carrot: 'field-root', potato: 'field-root', 'sweet-potato': 'field-root', onion: 'field-root', garlic: 'field-root', beet: 'field-root',
  lettuce: 'field-leafy', cabbage: 'field-leafy', 'leafy-bunch': 'field-leafy', celery: 'field-leafy', broccoli: 'field-leafy', cauliflower: 'field-leafy',
  corn: 'field-corn', loaf: 'field-wheat', baguette: 'field-wheat', bun: 'field-wheat', bagel: 'field-wheat', tortilla: 'field-wheat',
  flatbread: 'field-wheat', waffle: 'field-wheat', pancake: 'field-wheat', pasta: 'field-wheat', noodles: 'field-wheat', muffin: 'field-wheat',
  cookie: 'field-wheat', donut: 'field-wheat', croissant: 'field-wheat', 'cake-slice': 'field-wheat', pizza: 'field-wheat',
  'box-tall': 'field-wheat', 'rice-bowl': 'paddy', 'ice-cream': 'cow', 'cheese-wedge': 'cow', 'cheese-block': 'cow', 'cheese-round': 'cow', 'cheese-slices': 'cow', steak: 'cow', 'ground-meat': 'cow', roast: 'cow', ribs: 'pig',
};

export function landFor(food: Food): Land {
  const name = food.name.toLowerCase();
  return BY_NAME.find(([words]) => words.test(name))?.[1] ?? one(BY_MODEL[food.look.model] ?? 'field-low');
}

// What the farm stage mostly is, in words. Null keeps the general description.
const SAYS: [RegExp, string][] = [
  [/hazelnut spread/, 'Cocoa first, then butter and milk, then hazelnuts.'],
  [/chocolate|cocoa/, 'Mostly cocoa, then milk.'],
  [/waffle/, 'Mostly the cows behind the butter and milk, then wheat.'],
  [/cheddar|cheese|parmesan|mozzarella|feta|brie|gouda/, 'Dairy cows. It takes a lot of milk to make a little cheese.'],
  [/butter$|^butter|cream|yogurt|yoghurt/, 'Dairy cows and their feed.'],
  [/\begg/, 'Raising the hens and growing their feed.'],
];
const SAYS_BY_MODEL: Record<string, string> = {
  hen: 'Raising the birds and growing their feed.', pig: 'Raising the pigs and growing their feed.', sheep: 'Raising the sheep and growing their feed.',
  palm: 'Growing them on plantations.', 'tree-round': 'Growing the trees and picking the fruit.', 'tree-nut': 'Growing the nut trees.',
  'field-wheat': 'Mostly growing the grain.', paddy: 'Growing the rice. Flooded fields release methane.', vine: 'Growing the vines.',
  'fish-pen': 'Catching or raising the fish.', beehive: 'Keeping the bees.',
};

export function farmSays(food: Food): string | null {
  const name = food.name.toLowerCase();
  const land = landFor(food);
  if (/peanut/.test(name)) return 'Almost all of it is growing peanuts.';
  const said = SAYS.find(([words]) => words.test(name) && !/peanut|almond|cashew|seed|coconut|soy|oat|apple|ice/.test(name))?.[1];
  if (said) return said;
  if (land[0]!.model === 'cow') return /milk/.test(name) ? 'Dairy cows and their feed.' : /beef|steak|burger/.test(name) ? 'Raising the cattle and growing their feed.' : null;
  return land.length === 1 ? (SAYS_BY_MODEL[land[0]!.model] ?? null) : null;
}
