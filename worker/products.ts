import { barcodeForms, shardOf, type BarcodeFormat, type ProductRow } from '../shared/barcode.ts';
import { cleanNutriScore, firstBrand, lastEnglishCategory, listedGrams } from '../shared/product-fields.ts';
import { singularWords } from '../shared/names.ts';
import type { Food } from '../shared/types.ts';
import { ApiError, checkVisitor } from './limits.ts';

export type ProductReply =
  | { status: 'found'; code: string; name: string; brand: string | null; foodId: string; closest: boolean;
      grams: number; gramsFrom: 'listing' | 'typical'; nutriScore: 'a' | 'b' | 'c' | 'd' | 'e' | null }
  | { status: 'no-match'; code: string; name: string; brand: string | null; reason: 'none' | 'ai-off' | 'slow-down' }
  | { status: 'unknown-product'; code: string }
  | { status: 'in-store'; code: string };

// The only seam for the matching model. A null matcher means "AI off".
export type FoodMatcher = (q: { name: string; brand: string | null; category: string | null }) => Promise<{ foodId: string | null; closest: boolean }>;

type Match = { foodId: string | null; closest: boolean };
type FoodList = {
  version: string;
  byId: Map<string, Food>;
  idByName: Map<string, string>;
  words: Map<string, Set<string>>;
};

const OFF_TIMEOUT_MS = 6000;
const OFF_MAX_BYTES = 1_000_000;
const OFF_MAX_REDIRECTS = 3;
const OFF_FIELDS = 'code,product_name,brands,quantity,product_quantity,nutriscore_grade,categories_tags';
const FORMATS: readonly string[] = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

export const normalizeName = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');
export const isBarcodeFormat = (value: string): value is BarcodeFormat => FORMATS.includes(value);

const unavailable = () => new ApiError(503, 'lookup-unavailable');

// Product names and web replies are data. They are only compared and passed to the matcher.
const foodLists = new WeakMap<Fetcher, Promise<FoodList>>();

export function loadFoods(env: Env): Promise<FoodList> {
  let loaded = foodLists.get(env.ASSETS);
  if (!loaded) {
    loaded = (async () => {
      const res = await env.ASSETS.fetch('https://assets.local/data/foods.json');
      if (!res.ok) throw unavailable();
      const file = (await res.json()) as { version: string; foods: Food[] };
      const idByName = new Map<string, string>();
      for (const food of file.foods) idByName.set(normalizeName(food.name), food.id);
      const words = new Map(file.foods.map((f) => [f.id, new Set(singularWords(f.name))]));
      return { version: file.version, byId: new Map(file.foods.map((f) => [f.id, f])), idByName, words };
    })();
    foodLists.set(env.ASSETS, loaded);
    loaded.catch(() => foodLists.delete(env.ASSETS));
  }
  return loaded;
}

// A missing shard, a non-200 or a reply that is not JSON all mean "not in our file".
async function staticRow(env: Env, code: string): Promise<ProductRow | null> {
  try {
    const res = await env.ASSETS.fetch(`https://assets.local/data/products/${shardOf(code)}.json`);
    if (!res.ok) return null;
    const row = ((await res.json()) as Record<string, unknown>)[code];
    return Array.isArray(row) && typeof row[0] === 'string' ? (row as ProductRow) : null;
  } catch {
    return null;
  }
}

const isOffHost = (url: URL) =>
  url.protocol === 'https:' && (url.hostname === 'openfoodfacts.org' || url.hostname.endsWith('.openfoodfacts.org'));

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) throw unavailable();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > OFF_MAX_BYTES) {
      await reader.cancel();
      throw unavailable();
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
}

async function fetchFromOpenFoodFacts(env: Env, code: string): Promise<ProductRow | null> {
  let url = new URL(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=${OFF_FIELDS}`);
  try {
    for (let hops = 0; ; hops++) {
      const res = await fetch(url, {
        headers: { 'User-Agent': env.OFF_USER_AGENT },
        redirect: 'manual',
        signal: AbortSignal.timeout(OFF_TIMEOUT_MS),
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('Location');
        const next = location ? new URL(location, url) : null;
        if (!next || !isOffHost(next) || hops >= OFF_MAX_REDIRECTS) throw unavailable();
        url = next;
        continue;
      }
      const body = JSON.parse(await readCapped(res)) as { status?: unknown; product?: Record<string, unknown> };
      if (body.status === 0) return null;
      if (!res.ok || body.status !== 1 || typeof body.product !== 'object' || body.product === null) throw unavailable();
      const product = body.product;
      const name = typeof product.product_name === 'string' ? product.product_name.trim() : '';
      if (!name) return null;
      const tags = Array.isArray(product.categories_tags)
        ? product.categories_tags.filter((tag): tag is string => typeof tag === 'string')
        : [];
      return [
        name,
        firstBrand(product.brands),
        listedGrams(product.product_quantity, product.quantity, tags),
        cleanNutriScore(product.nutriscore_grade),
        lastEnglishCategory(tags),
      ];
    }
  } catch (err) {
    throw err instanceof ApiError ? err : unavailable();
  }
}

async function readCache(env: Env, foods: FoodList, key: string): Promise<Match | null> {
  let row: { food_id: string | null; closest: number } | null;
  try {
    row = await env.DB.prepare('SELECT food_id, closest FROM matches WHERE key = ?1')
      .bind(key)
      .first<{ food_id: string | null; closest: number }>();
  } catch {
    return null; // A database that cannot be read is a cache miss.
  }
  if (!row) return null;
  if (row.food_id !== null && !foods.byId.has(row.food_id)) return null;
  return { foodId: row.food_id, closest: row.closest === 1 };
}

async function writeCache(env: Env, key: string, match: Match): Promise<void> {
  try {
    await env.DB.prepare('INSERT OR REPLACE INTO matches(key, food_id, closest, created_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(key, match.foodId, match.closest ? 1 : 0, new Date().toISOString().slice(0, 10))
      .run();
  } catch {
    // A missed cache write only costs a repeat call.
  }
}

// Runs the matcher after one visitor check. Returns null when the matcher failed or the cap was reached.
async function askMatcher(
  foods: FoodList,
  visitor: () => Promise<void>,
  match: FoodMatcher,
  query: Parameters<FoodMatcher>[0],
): Promise<Match | null> {
  await visitor();
  try {
    const answer = await match(query);
    if (answer.foodId === null) return { foodId: null, closest: false };
    // A food that is not in the list is a failed call, so it is not cached.
    return foods.byId.has(answer.foodId) ? { foodId: answer.foodId, closest: answer.closest } : null;
  } catch {
    return null;
  }
}

function once(run: () => Promise<void>): () => Promise<void> {
  let started: Promise<void> | null = null;
  return () => (started ??= run());
}

// Does the product's category agree with the food its name spells out?
// It agrees when it shares a word with the food name and does not itself name a different food
// (a "hamburger-buns" category names "hamburger bun", not "hamburger").
function categoryAgrees(foods: FoodList, foodId: string, category: string): boolean {
  const food = foods.words.get(foodId)!;
  const words = new Set(singularWords(category));
  if (![...food].some((word) => words.has(word))) return false;
  for (const [otherId, other] of foods.words) {
    if (otherId === foodId || other.size === 0) continue;
    const insideFood = [...other].every((word) => food.has(word));
    if (!insideFood && [...other].every((word) => words.has(word))) return false;
  }
  return true;
}

export async function lookupProduct(
  env: Env,
  request: Request,
  code: string,
  format: BarcodeFormat | undefined,
  match: FoodMatcher | null,
): Promise<ProductReply> {
  if (format !== undefined && !isBarcodeFormat(format)) throw new ApiError(400, 'bad-barcode');
  const forms = barcodeForms(code, format);
  const barcode = forms[0];
  if (!barcode) throw new ApiError(400, 'bad-barcode');
  if (barcode.kind === 'in-store') return { status: 'in-store', code: barcode.code };

  const visitor = once(() => checkVisitor(env, request));
  const foods = await loadFoods(env);
  // An 8-digit code can be an EAN-8 and a UPC-E; the file may hold either form.
  let found: { code: string; row: ProductRow } | null = null;
  for (const form of forms) {
    const row = await staticRow(env, form.code);
    if (row) {
      found = { code: form.code, row };
      break;
    }
  }
  if (!found) {
    await visitor();
    const row = await fetchFromOpenFoodFacts(env, barcode.code);
    if (!row) return { status: 'unknown-product', code: barcode.code };
    found = { code: barcode.code, row };
  }
  const [name, brand, listedGrams, nutriScore, category] = found.row;
  const productCode = found.code;

  // A scanned name that is exactly a food name is only trusted when the category agrees.
  let match1: Match | null = null;
  let guess: Match | null = null;
  const exact = foods.idByName.get(normalizeName(name));
  if (exact) {
    if (category === null) guess = { foodId: exact, closest: true };
    else if (categoryAgrees(foods, exact, category)) match1 = { foodId: exact, closest: false };
  }
  const key = `${foods.version}:code:${productCode}`;
  if (!match1) match1 = await readCache(env, foods, key);
  if (!match1 && match) {
    try {
      match1 = await askMatcher(foods, visitor, match, { name, brand, category });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'slow-down') {
        return { status: 'no-match', code: productCode, name, brand, reason: 'slow-down' };
      }
      throw err;
    }
    if (match1) await writeCache(env, key, match1);
  }
  match1 ??= guess;
  if (!match1) return { status: 'no-match', code: productCode, name, brand, reason: 'ai-off' };
  if (match1.foodId === null) return { status: 'no-match', code: productCode, name, brand, reason: 'none' };

  const grams = listedGrams ?? foods.byId.get(match1.foodId)!.typicalGrams;
  return {
    status: 'found', code: productCode, name, brand, foodId: match1.foodId, closest: match1.closest,
    grams, gramsFrom: listedGrams === null ? 'typical' : 'listing', nutriScore,
  };
}

export async function matchName(env: Env, request: Request, name: string, match: FoodMatcher | null): Promise<Match> {
  const foods = await loadFoods(env);
  const clean = normalizeName(name);
  const exact = foods.idByName.get(clean);
  if (exact) return { foodId: exact, closest: false };

  const key = `${foods.version}:name:${clean}`;
  const cached = await readCache(env, foods, key);
  if (cached) return cached;
  if (!match) throw new ApiError(503, 'ai-off');

  const answer = await askMatcher(foods, once(() => checkVisitor(env, request)), match, {
    name: clean,
    brand: null,
    category: null,
  });
  if (!answer) throw new ApiError(503, 'ai-off');
  await writeCache(env, key, answer);
  return answer;
}
