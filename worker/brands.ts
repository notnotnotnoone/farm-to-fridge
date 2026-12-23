import type { Brand } from '../shared/brandCheck.ts';
import { toId } from '../shared/names.ts';
import { ApiError } from './limits.ts';

export type BrandReply = { status: 'found'; brand: Brand } | { status: 'unknown' };

const MAX_NAME_LENGTH = 80;

// The table is the only source: a brand that is not in it is "unknown", with no outside request.
const tables = new WeakMap<Fetcher, Promise<Map<string, Brand>>>();

function loadBrands(env: Env): Promise<Map<string, Brand>> {
  let loaded = tables.get(env.ASSETS);
  if (!loaded) {
    loaded = (async () => {
      const res = await env.ASSETS.fetch('https://assets.local/data/brands.json');
      if (!res.ok) throw new ApiError(503, 'lookup-unavailable');
      const file = (await res.json()) as { brands: Brand[] };
      const byKey = new Map<string, Brand>();
      for (const brand of file.brands) {
        for (const key of [brand.id, brand.name, ...brand.aliases]) byKey.set(toId(key), brand);
      }
      return byKey;
    })();
    tables.set(env.ASSETS, loaded);
    loaded.catch(() => tables.delete(env.ASSETS));
  }
  return loaded;
}

export async function lookupBrand(env: Env, name: string | undefined): Promise<BrandReply> {
  const clean = name?.trim() ?? '';
  const key = toId(clean);
  if (!clean || clean.length > MAX_NAME_LENGTH || !key) throw new ApiError(400, 'bad-request');
  const brand = (await loadBrands(env)).get(key);
  return brand ? { status: 'found', brand } : { status: 'unknown' };
}
