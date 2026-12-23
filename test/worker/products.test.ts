import { env, exports } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../worker/limits.ts';
import { lookupProduct, matchName, type FoodMatcher } from '../../worker/products.ts';

// Codes with valid check digits; IN_STORE starts with 2.
const CODE = '0057858072352';
const OTHER = '0064100000018';
const IN_STORE = '0200000000004';
// A code that is in no real product file, for the route tests.
const ABSENT = '9999999999994';

const foods = {
  version: 'v1',
  foods: [
    { id: 'peanut-butter', name: 'peanut butter', typicalGrams: 1000 },
    { id: 'jam', name: 'jam', typicalGrams: 250 },
    { id: 'plain-rice', name: 'plain rice', typicalGrams: 900 },
    { id: 'hamburger', name: 'hamburger', typicalGrams: 200 },
    { id: 'hamburger-bun', name: 'hamburger bun', typicalGrams: 300 },
    { id: 'ketchup', name: 'ketchup', typicalGrams: 500 },
    { id: 'butter', name: 'butter', typicalGrams: 250 },
    { id: 'peaches', name: 'peaches', typicalGrams: 400 },
    { id: 'candy', name: 'candy', typicalGrams: 100 },
    { id: 'honey', name: 'honey', typicalGrams: 500 },
  ],
};

type Rows = Record<string, unknown[]>;

// A stand-in for the static files, so tests do not need public/data/products.
function standIn(rows: Rows, shardReply?: () => Response) {
  const asked: string[] = [];
  const ASSETS = {
    fetch: async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      asked.push(url.pathname);
      if (url.pathname === '/data/foods.json') return Response.json(foods);
      const shard = /^\/data\/products\/(\d{3})\.json$/.exec(url.pathname)?.[1];
      if (shard && shardReply) return shardReply();
      const inShard = Object.fromEntries(Object.entries(rows).filter(([code]) => code.endsWith(shard ?? 'x')));
      if (shard && Object.keys(inShard).length) return Response.json(inShard);
      return new Response('not found', { status: 404 });
    },
  };
  const AI_LIMIT = { limit: async () => ({ success: true }) };
  return { env: { ...env, ASSETS, AI_LIMIT } as unknown as Env, asked };
}

const request = (ip = '10.7.0.1') => new Request('http://a/', { headers: { 'CF-Connecting-IP': ip } });
const limiter = () => {
  const calls = { n: 0 };
  return { calls, AI_LIMIT: { limit: async () => ({ success: ++calls.n <= 15 }) } };
};
const jam: FoodMatcher = async () => ({ foodId: 'jam', closest: true });

const offReply = (product: Record<string, unknown> | null) =>
  Response.json(product ? { status: 1, product } : { status: 0 });

const fetchMock = vi.fn<typeof fetch>();
beforeEach(async () => {
  await env.DB.exec('DELETE FROM matches');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('lookupProduct with a product in the static file', () => {
  const rows: Rows = { [CODE]: ['Hard Bread', 'Purity', 400, 'b', 'breads'], [OTHER]: ['Mystery', null, null, null, null] };

  it('finds the food with no outside request, and the second lookup skips the matcher', async () => {
    const { env: e } = standIn(rows);
    const matcher = vi.fn(jam);
    const first = await lookupProduct(e, request(), CODE, undefined, matcher);
    expect(first).toEqual({
      status: 'found', code: CODE, name: 'Hard Bread', brand: 'Purity', foodId: 'jam',
      closest: true, grams: 400, gramsFrom: 'listing', nutriScore: 'b',
    });
    await lookupProduct(e, request(), CODE, undefined, matcher);
    expect(matcher).toHaveBeenCalledTimes(1);
    expect(matcher).toHaveBeenCalledWith({ name: 'Hard Bread', brand: 'Purity', category: 'breads' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses the typical weight when none is listed', async () => {
    const { env: e } = standIn(rows);
    const reply = await lookupProduct(e, request(), OTHER, undefined, async () => ({ foodId: 'plain-rice', closest: false }));
    expect(reply).toMatchObject({ status: 'found', grams: 900, gramsFrom: 'typical', nutriScore: null, brand: null });
  });

  it('matches an exact food name without the matcher, ignoring case and spacing', async () => {
    const { env: e } = standIn({ [CODE]: ['  Peanut   BUTTER ', null, null, null, 'peanut-butters'] });
    const matcher = vi.fn(jam);
    const reply = await lookupProduct(e, request(), CODE, undefined, matcher);
    expect(reply).toMatchObject({ status: 'found', foodId: 'peanut-butter', closest: false });
    expect(matcher).not.toHaveBeenCalled();
  });

  it('prefers a cached answer over the matcher', async () => {
    const { env: e } = standIn(rows);
    await env.DB.prepare("INSERT INTO matches VALUES ('v1:code:' || ?1, 'plain-rice', 0, 'x')").bind(CODE).run();
    const matcher = vi.fn(jam);
    const reply = await lookupProduct(e, request(), CODE, undefined, matcher);
    expect(reply).toMatchObject({ foodId: 'plain-rice', closest: false });
    expect(matcher).not.toHaveBeenCalled();
  });

  it('treats a cached food that is no longer in the list as not cached', async () => {
    const { env: e } = standIn(rows);
    await env.DB.prepare("INSERT INTO matches VALUES ('v1:code:' || ?1, 'gone-food', 0, 'x')").bind(CODE).run();
    const reply = await lookupProduct(e, request(), CODE, undefined, jam);
    expect(reply).toMatchObject({ foodId: 'jam' });
  });

  it('gives no-match ai-off, with the name, when the matcher is null, throws, or hits the cap, and does not cache', async () => {
    const { env: e } = standIn(rows);
    const throwing: FoodMatcher = async () => {
      throw new Error('boom');
    };
    const capped: FoodMatcher = async () => {
      throw new ApiError(429, 'daily-cap');
    };
    for (const matcher of [null, throwing, capped]) {
      const reply = await lookupProduct(e, request(), CODE, undefined, matcher);
      expect(reply).toEqual({ status: 'no-match', code: CODE, name: 'Hard Bread', brand: 'Purity', reason: 'ai-off' });
    }
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM matches').first<{ n: number }>())!.n).toBe(0);
  });

  it('gives no-match none and caches it when the matcher answers null', async () => {
    const { env: e } = standIn(rows);
    const matcher = vi.fn<FoodMatcher>(async () => ({ foodId: null, closest: false }));
    expect(await lookupProduct(e, request(), CODE, undefined, matcher)).toMatchObject({ status: 'no-match', reason: 'none' });
    expect(await lookupProduct(e, request(), CODE, undefined, matcher)).toMatchObject({ status: 'no-match', reason: 'none' });
    expect(matcher).toHaveBeenCalledTimes(1);
  });

  it('counts a matcher answer that is not in the food list as a failed call: ai-off, not cached', async () => {
    const { env: e } = standIn(rows);
    const reply = await lookupProduct(e, request(), CODE, undefined, async () => ({ foodId: 'made-up', closest: true }));
    expect(reply).toMatchObject({ status: 'no-match', reason: 'ai-off' });
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM matches').first<{ n: number }>())!.n).toBe(0);
    const fixed = await lookupProduct(e, request(), CODE, undefined, jam);
    expect(fixed).toMatchObject({ status: 'found', foodId: 'jam' });
  });

  it('keeps a cached answer when the database cannot be read, and stores only the day', async () => {
    const { env: e } = standIn(rows);
    const broken = { ...e, DB: { prepare: () => { throw new Error('db down'); } } } as unknown as Env;
    const matcher = vi.fn(jam);
    expect(await lookupProduct(broken, request(), CODE, undefined, matcher)).toMatchObject({ status: 'found', foodId: 'jam' });
    expect(await lookupProduct(broken, request(), CODE, undefined, null)).toMatchObject({ status: 'no-match', reason: 'ai-off' });
    await lookupProduct(e, request(), CODE, undefined, jam);
    const row = await env.DB.prepare('SELECT created_at FROM matches').first<{ created_at: string }>();
    expect(row!.created_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('lookupProduct and the visitor limit', () => {
  const rows: Rows = { [CODE]: ['Hard Bread', null, null, null, null] };

  it('checks once per request even when both Open Food Facts and the matcher run', async () => {
    const { env: e } = standIn({});
    const lim = limiter();
    fetchMock.mockResolvedValue(offReply({ product_name: 'Hard Bread' }));
    await lookupProduct({ ...e, AI_LIMIT: lim.AI_LIMIT } as unknown as Env, request(), CODE, undefined, jam);
    expect(lim.calls.n).toBe(1);
  });

  it('does not use up the limit when the matcher is null or the answer is cached', async () => {
    const { env: e } = standIn(rows);
    const lim = limiter();
    const limited = { ...e, AI_LIMIT: lim.AI_LIMIT } as unknown as Env;
    await lookupProduct(limited, request(), CODE, undefined, null);
    expect(lim.calls.n).toBe(0);
    await lookupProduct(limited, request(), CODE, undefined, jam);
    expect(lim.calls.n).toBe(1);
    await lookupProduct(limited, request(), CODE, undefined, jam);
    expect(lim.calls.n).toBe(1);
  });

  it('answers no-match slow-down with the name, before calling the matcher, but never for a cached lookup', async () => {
    const { env: e } = standIn(rows);
    const refuse = { ...e, AI_LIMIT: { limit: async () => ({ success: false }) } } as unknown as Env;
    const matcher = vi.fn(jam);
    const reply = await lookupProduct(refuse, request(), CODE, undefined, matcher);
    expect(reply).toEqual({ status: 'no-match', code: CODE, name: 'Hard Bread', brand: null, reason: 'slow-down' });
    expect(matcher).not.toHaveBeenCalled();
    await lookupProduct(e, request(), CODE, undefined, jam);
    await expect(lookupProduct(refuse, request(), CODE, undefined, matcher)).resolves.toMatchObject({ status: 'found' });
  });

  it('still answers 429 slow-down when the product needs Open Food Facts', async () => {
    const { env: e } = standIn({});
    const refuse = { ...e, AI_LIMIT: { limit: async () => ({ success: false }) } } as unknown as Env;
    const err = await lookupProduct(refuse, request(), CODE, undefined, jam).catch((x) => x);
    expect(err).toMatchObject({ status: 429, code: 'slow-down' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('lookupProduct and Open Food Facts', () => {
  it('asks Open Food Facts with the user agent and reads the reply like the static file is read', async () => {
    const { env: e } = standIn({});
    fetchMock.mockResolvedValue(
      offReply({
        product_name: ' Long Grain Rice ', brands: 'Acme, Other', product_quantity: '75000',
        nutriscore_grade: 'z', categories_tags: ['en:cereals', 'fr:riz', 'en:rices'],
      }),
    );
    const matcher = vi.fn<FoodMatcher>(async () => ({ foodId: 'plain-rice', closest: false }));
    const reply = await lookupProduct(e, request(), CODE, undefined, matcher);
    expect(reply).toMatchObject({ status: 'found', name: 'Long Grain Rice', brand: 'Acme', grams: 900, gramsFrom: 'typical', nutriScore: null });
    expect(matcher).toHaveBeenCalledWith({ name: 'Long Grain Rice', brand: 'Acme', category: 'rices' });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(
      `https://world.openfoodfacts.org/api/v2/product/${CODE}?fields=code,product_name,brands,quantity,product_quantity,nutriscore_grade,categories_tags`,
    );
    expect(new Headers(init!.headers).get('User-Agent')).toBe(env.OFF_USER_AGENT);
  });

  it('weighs a frozen dessert sold by volume at 0.54 kg per litre', async () => {
    const { env: e } = standIn({});
    fetchMock.mockResolvedValue(
      offReply({ product_name: 'Ice', product_quantity: 1750, quantity: '1.75 L', categories_tags: ['en:ice-creams'] }),
    );
    const reply = await lookupProduct(e, request(), CODE, undefined, async () => ({ foodId: 'jam', closest: true }));
    expect(reply).toMatchObject({ status: 'found', grams: 945, gramsFrom: 'listing' });
  });

  it('uses a listed weight in range and a Nutri-Score a to e', async () => {
    const { env: e } = standIn({});
    fetchMock.mockResolvedValue(offReply({ product_name: 'Rice', product_quantity: 500, nutriscore_grade: 'c' }));
    expect(await lookupProduct(e, request(), CODE, undefined, async () => ({ foodId: 'plain-rice', closest: false }))).toMatchObject({
      grams: 500, gramsFrom: 'listing', nutriScore: 'c',
    });
  });

  it('carries on to Open Food Facts when a shard is missing, not 200, or not JSON', async () => {
    for (const shardReply of [
      () => new Response('nope', { status: 404 }),
      () => new Response('oops', { status: 500 }),
      () => new Response('<html>app</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
    ]) {
      const { env: e } = standIn({}, shardReply);
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(offReply(null));
      expect(await lookupProduct(e, request(), CODE, undefined, null)).toEqual({ status: 'unknown-product', code: CODE });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  });

  it('gives unknown-product for status 0, a 404 with status 0, and a reply with no product name', async () => {
    const { env: e } = standIn({});
    for (const reply of [offReply(null), Response.json({ status: 0 }, { status: 404 }), offReply({ product_name: '  ' })]) {
      fetchMock.mockResolvedValueOnce(reply);
      expect(await lookupProduct(e, request(), CODE, undefined, jam)).toEqual({ status: 'unknown-product', code: CODE });
    }
  });

  it('gives 503 lookup-unavailable, uncached, for a 503, a timeout, bad JSON, or a reply over 1 MB', async () => {
    const { env: e } = standIn({});
    const failures: Array<() => Promise<Response>> = [
      async () => new Response('down', { status: 503 }),
      async () => {
        throw new DOMException('timed out', 'TimeoutError');
      },
      async () => new Response('<html>', { status: 200 }),
      async () => new Response(JSON.stringify({ status: 1, product: { product_name: 'x'.repeat(1_100_000) } })),
    ];
    for (const failure of failures) {
      fetchMock.mockReset();
      fetchMock.mockImplementation(failure);
      const err = await lookupProduct(e, request(), CODE, undefined, jam).catch((x) => x);
      expect(err).toMatchObject({ status: 503, code: 'lookup-unavailable' });
    }
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM matches').first<{ n: number }>())!.n).toBe(0);
  });

  it('follows a redirect within openfoodfacts.org but not off it', async () => {
    const { env: e } = standIn({});
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 301, headers: { Location: 'https://ca.openfoodfacts.org/x' } }));
    fetchMock.mockResolvedValueOnce(offReply(null));
    expect(await lookupProduct(e, request(), CODE, undefined, null)).toMatchObject({ status: 'unknown-product' });
    expect(String(fetchMock.mock.calls[1]![0])).toBe('https://ca.openfoodfacts.org/x');

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: 'https://evil.example/x' } }));
    const err = await lookupProduct(e, request(), CODE, undefined, null).catch((x) => x);
    expect(err).toMatchObject({ status: 503, code: 'lookup-unavailable' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('lookupProduct codes', () => {
  it('answers in-store with no lookups, and 400 bad-barcode for a bad code or format', async () => {
    const { env: e, asked } = standIn({});
    expect(await lookupProduct(e, request(), IN_STORE, undefined, jam)).toEqual({ status: 'in-store', code: IN_STORE });
    expect(asked.filter((p) => p.includes('products'))).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    for (const [code, format] of [['123', undefined], [CODE, 'ean_8'], [CODE, 'nope']] as const) {
      const err = await lookupProduct(e, request(), code, format as never, jam).catch((x) => x);
      expect(err).toMatchObject({ status: 400, code: 'bad-barcode' });
    }
  });
});

describe('lookupProduct with a scanned name that is also a food name', () => {
  const ask = async (name: string, category: string | null, matcher: FoodMatcher | null, clear = true) => {
    if (clear) await env.DB.exec('DELETE FROM matches');
    return lookupProduct(standIn({ [CODE]: [name, null, null, null, category] }).env, request(), CODE, undefined, matcher);
  };

  it('trusts the exact name when the category agrees, in singular form, ignoring case and accents', async () => {
    const matcher = vi.fn(jam);
    expect(await ask('Honey', 'honeys', matcher)).toMatchObject({ foodId: 'honey', closest: false });
    expect(await ask('Peanut Butter', 'peanut-butters', matcher)).toMatchObject({ foodId: 'peanut-butter', closest: false });
    expect(await ask('HONEY', 'Honeys', matcher)).toMatchObject({ foodId: 'honey', closest: false });
    expect(matcher).not.toHaveBeenCalled();
  });

  it.each([
    ['HAMBURGER', 'hamburger-buns'],
    ['Ketchup', 'potato-crisps'],
    ['Butter', 'margarines'],
    ['Peaches', 'peach-candies'],
    ['Peaches', 'candies'],
  ])('ignores the exact name "%s" when the category is %s', async (name, category) => {
    const matcher = vi.fn<FoodMatcher>(async () => ({ foodId: 'jam', closest: true }));
    expect(await ask(name, category, matcher)).toMatchObject({ status: 'found', foodId: 'jam', closest: true });
    expect(matcher).toHaveBeenCalledWith({ name, brand: null, category });
    expect(await ask(name, category, null)).toMatchObject({ status: 'no-match', name, reason: 'ai-off' });
  });

  it('asks the matcher first when there is no category, and keeps the exact name as a closest guess', async () => {
    const matcher = vi.fn<FoodMatcher>(async () => ({ foodId: 'plain-rice', closest: false }));
    expect(await ask('Butter', null, matcher)).toMatchObject({ foodId: 'plain-rice', closest: false });
    expect(await ask('Butter', null, null)).toMatchObject({ status: 'found', foodId: 'butter', closest: true });
    const failing = async () => { throw new Error('boom'); };
    expect(await ask('Butter', null, failing)).toMatchObject({ status: 'found', foodId: 'butter', closest: true });
    const unlisted = async () => ({ foodId: 'made-up', closest: false });
    expect(await ask('Butter', null, unlisted)).toMatchObject({ status: 'found', foodId: 'butter', closest: true });
  });

  it('uses a cached answer before the exact name when there is no category or the category disagrees', async () => {
    await env.DB.prepare("INSERT INTO matches VALUES ('v1:code:' || ?1, 'plain-rice', 0, 'x')").bind(CODE).run();
    expect(await ask('Butter', null, null, false)).toMatchObject({ foodId: 'plain-rice', closest: false });
    expect(await ask('Butter', 'margarines', null, false)).toMatchObject({ foodId: 'plain-rice', closest: false });
  });
});

describe('lookupProduct with an 8-digit code that is valid as EAN-8 and as UPC-E', () => {
  const EAN8 = '06200077';
  const EXPANDED = '0062000000077';
  const cola = (): unknown[] => ['Cola', null, 355, null, 'sodas'];

  it.each([
    ['upc_e', { [EAN8]: cola() }, EAN8],
    ['upc_e', { [EXPANDED]: cola() }, EXPANDED],
    [undefined, { [EAN8]: cola() }, EAN8],
    [undefined, { [EXPANDED]: cola() }, EXPANDED],
  ] as const)('with format %s finds the form the file holds (%#)', async (format, rows, want) => {
    const { env: e } = standIn(rows);
    const reply = await lookupProduct(e, request(), EAN8, format, jam);
    expect(reply).toMatchObject({ status: 'found', code: want, name: 'Cola' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('with format ean_8 only the EAN-8 form is tried', async () => {
    const { env: e } = standIn({ [EXPANDED]: cola() });
    fetchMock.mockResolvedValue(offReply(null));
    expect(await lookupProduct(e, request(), EAN8, 'ean_8', jam)).toEqual({ status: 'unknown-product', code: EAN8 });
  });

  it('goes to Open Food Facts with the first form only', async () => {
    const { env: e } = standIn({});
    fetchMock.mockImplementation(async () => offReply(null));
    expect(await lookupProduct(e, request(), EAN8, undefined, jam)).toEqual({ status: 'unknown-product', code: EAN8 });
    expect(String(fetchMock.mock.calls[0]![0])).toContain(`/product/${EAN8}?`);
    fetchMock.mockClear();
    expect(await lookupProduct(e, request(), EAN8, 'upc_e', jam)).toEqual({ status: 'unknown-product', code: EXPANDED });
    expect(String(fetchMock.mock.calls[0]![0])).toContain(`/product/${EXPANDED}?`);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('answers in-store, with no lookups, for an EAN-8 starting with 2', async () => {
    const { env: e, asked } = standIn({});
    expect(await lookupProduct(e, request(), '20000004', undefined, jam)).toEqual({ status: 'in-store', code: '20000004' });
    expect(asked.filter((p) => p.includes('products'))).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('matchName', () => {
  it('treats differently written names as one cached entry', async () => {
    const { env: e } = standIn({});
    const matcher = vi.fn<FoodMatcher>(jam);
    expect(await matchName(e, request(), '  Bakeapple JAM ', matcher)).toEqual({ foodId: 'jam', closest: true });
    await matchName(e, request(), 'bakeapple   jam', matcher);
    expect(matcher).toHaveBeenCalledTimes(1);
    const key = (await env.DB.prepare('SELECT key FROM matches').first<{ key: string }>())!.key;
    expect(key).toBe('v1:name:bakeapple jam');
  });

  it('returns an exact food name without the matcher, even when the matcher is null', async () => {
    const { env: e } = standIn({});
    expect(await matchName(e, request(), 'Peanut Butter', null)).toEqual({ foodId: 'peanut-butter', closest: false });
  });

  it('gives 503 ai-off for an uncached name when the matcher is null or fails, without using the visitor limit', async () => {
    const { env: e } = standIn({});
    const lim = limiter();
    const limited = { ...e, AI_LIMIT: lim.AI_LIMIT } as unknown as Env;
    const err = await matchName(limited, request(), 'something else', null).catch((x) => x);
    expect(err).toMatchObject({ status: 503, code: 'ai-off' });
    expect(lim.calls.n).toBe(0);
    const failing = await matchName(e, request(), 'something else', async () => {
      throw new Error('boom');
    }).catch((x) => x);
    expect(failing).toMatchObject({ status: 503, code: 'ai-off' });
  });

  it('caches a null answer and ignores a cached food that is no longer listed', async () => {
    const { env: e } = standIn({});
    const matcher = vi.fn<FoodMatcher>(async () => ({ foodId: null, closest: false }));
    expect(await matchName(e, request(), 'mystery', matcher)).toEqual({ foodId: null, closest: false });
    await matchName(e, request(), 'mystery', matcher);
    expect(matcher).toHaveBeenCalledTimes(1);
    await env.DB.prepare("INSERT INTO matches VALUES ('v1:name:old', 'gone-food', 0, 'x')").run();
    expect(await matchName(e, request(), 'old', jam)).toEqual({ foodId: 'jam', closest: true });
  });
});

describe('matchName and the database', () => {
  it('treats a database error on read as a cache miss', async () => {
    const { env: e } = standIn({});
    const broken = { ...e, DB: { prepare: () => { throw new Error('db down'); } } } as unknown as Env;
    expect(await matchName(broken, request(), 'something', jam)).toEqual({ foodId: 'jam', closest: true });
    const err = await matchName(broken, request(), 'something', null).catch((x) => x);
    expect(err).toMatchObject({ status: 503, code: 'ai-off' });
  });

  it('gives 503 ai-off, uncached, when the matcher names a food that is not listed', async () => {
    const { env: e } = standIn({});
    const err = await matchName(e, request(), 'something', async () => ({ foodId: 'made-up', closest: true })).catch((x) => x);
    expect(err).toMatchObject({ status: 503, code: 'ai-off' });
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM matches').first<{ n: number }>())!.n).toBe(0);
  });
});

describe('routes', () => {
  const get = (path: string) => exports.default.fetch(`http://a${path}`);
  const post = (body: BodyInit) => exports.default.fetch('http://a/api/match', { method: 'POST', body });

  it('answers a bad barcode and an unknown format with 400 bad-barcode', async () => {
    for (const path of ['/api/product/123', `/api/product/${CODE}?format=nope`]) {
      const res = await get(path);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'bad-barcode' });
    }
  });

  it('answers an in-store code', async () => {
    const res = await get(`/api/product/${IN_STORE}`);
    expect(await res.json()).toEqual({ status: 'in-store', code: IN_STORE });
  });

  it('shows the product name with ai-off when the matcher is off, and 503 when Open Food Facts is down', async () => {
    // Built inside the call: a body made outside the request cannot be read by the Worker.
    fetchMock.mockImplementationOnce(async () => offReply({ product_name: 'Hard Bread' }));
    const res = await get(`/api/product/${ABSENT}?format=ean_13`);
    expect(await res.json()).toMatchObject({ status: 'no-match', name: 'Hard Bread', reason: 'ai-off' });
    fetchMock.mockImplementationOnce(async () => new Response('down', { status: 503 }));
    const down = await get(`/api/product/${ABSENT}`);
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ error: 'lookup-unavailable' });
  });

  it('matches an exact food name and answers 503 ai-off for any other', async () => {
    const ok = await post(JSON.stringify({ name: 'Peanut Butter' }));
    expect(await ok.json()).toEqual({ foodId: 'peanut-butter', closest: false });
    const off = await post(JSON.stringify({ name: 'dragonfruit sorbet' }));
    expect(off.status).toBe(503);
    expect(await off.json()).toEqual({ error: 'ai-off' });
  });

  it('answers 400 bad-request for an empty, blank, overlong or non-JSON body', async () => {
    for (const body of [
      JSON.stringify({ name: '' }), JSON.stringify({ name: '   ' }), JSON.stringify({ name: 'a'.repeat(121) }),
      JSON.stringify({ name: 5 }), 'not json', '',
    ]) {
      const res = await post(body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'bad-request' });
    }
  });
});
