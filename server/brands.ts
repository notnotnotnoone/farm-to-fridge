import type { Brand } from '../shared/brandCheck.ts';
import { toId } from '../shared/names.ts';
import type { Env } from './env.ts';
import { ApiError } from './limits.ts';

export type BrandReply = { status: 'found'; verified: boolean; brand: Brand } | { status: 'unknown' };

type Guess = { name: string; chain: string[] };
type Tables = { checked: Map<string, Brand>; guessed: Map<string, Guess> };

const MAX_NAME_LENGTH = 80;

// The two files are the only sources: a brand in neither is "unknown", with no outside request.
const tables = new WeakMap<Env['readData'], Promise<Tables>>();

async function readBrandFile<T>(env: Env, file: string): Promise<T[]> {
  const text = await env.readData(file);
  if (text === null) throw new ApiError(503, 'lookup-unavailable');
  return (JSON.parse(text) as { brands: T[] }).brands;
}

function loadBrands(env: Env): Promise<Tables> {
  let loaded = tables.get(env.readData);
  if (!loaded) {
    loaded = (async () => {
      const checked = new Map<string, Brand>();
      for (const brand of await readBrandFile<Brand>(env, 'brands.json')) {
        for (const key of [brand.id, brand.name, ...brand.aliases]) checked.set(toId(key), brand);
      }
      const guesses = await readBrandFile<Guess>(env, 'brand-owners-unverified.json');
      return { checked, guessed: new Map(guesses.map((g) => [toId(g.name), g])) };
    })();
    tables.set(env.readData, loaded);
    loaded.catch(() => tables.delete(env.readData));
  }
  return loaded;
}

// An AI guess in the shape of a checked brand, with no sources.
function asBrand(id: string, { name, chain }: Guess): Brand {
  return {
    id, name, aliases: [], category: '',
    chain: chain.map((company) => ({ company, country: '', relation: 'owned', percent: null, sourceUrl: '', quote: '' })),
    ratingName: null, checkedOn: '',
  };
}

export async function lookupBrand(env: Env, name: string | undefined): Promise<BrandReply> {
  const clean = name?.trim() ?? '';
  const key = toId(clean);
  if (!clean || clean.length > MAX_NAME_LENGTH || !key) throw new ApiError(400, 'bad-request');
  const { checked, guessed } = await loadBrands(env);
  const brand = checked.get(key);
  if (brand) return { status: 'found', verified: true, brand };
  const guess = guessed.get(key);
  return guess ? { status: 'found', verified: false, brand: asBrand(key, guess) } : { status: 'unknown' };
}
