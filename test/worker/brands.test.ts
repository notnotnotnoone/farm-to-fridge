import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

const table = {
  brands: [
    {
      id: 'lays', name: "Lay's", aliases: ['Lays Chips'], category: 'snacks',
      chain: [{ company: 'PepsiCo', country: 'US', relation: 'owned', percent: null, sourceUrl: 'https://a.test/', quote: "Lay's is made by PepsiCo." }],
      owners: [{ company: 'PepsiCo', country: null, percent: 100, partOf: null, kind: 'company' }],
      ownersSourceUrl: 'https://a.test/owners',
      ratingName: null, checkedOn: '2026-12-22',
    },
  ],
};

const ai = { brands: [{ name: 'Ruffles', chain: ['Frito-Lay', 'PepsiCo'] }, { name: "Lay's", chain: ['Wrong Co'] }] };

function standIn() {
  const asked: string[] = [];
  const ASSETS = {
    fetch: async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      asked.push(url.pathname);
      if (url.pathname === '/data/brand-owners-unverified.json') return Response.json(ai);
      return url.pathname === '/data/brands.json' ? Response.json(table) : new Response('no', { status: 404 });
    },
  };
  return { env: { ...env, ASSETS } as unknown as Env, asked };
}

async function ask(name: string, stand = standIn()) {
  const { default: app } = await import('../../worker/index.ts');
  const res = await app.request(`/api/brand?name=${encodeURIComponent(name)}`, {}, stand.env);
  return { res, body: (await res.json()) as Record<string, unknown>, stand };
}

describe('GET /api/brand', () => {
  it('finds a brand by name, ignoring case, accents and apostrophes', async () => {
    for (const name of ["Lay's", 'LAYS', 'lay’s', 'Láys']) {
      const { res, body } = await ask(name);
      expect(res.status).toBe(200);
      expect(body.status).toBe('found');
      expect((body.brand as { id: string }).id).toBe('lays');
      expect(body.brand).toMatchObject({ chain: [{ quote: "Lay's is made by PepsiCo." }], owners: [{ kind: 'company', country: null }] });
    }
  });

  it('falls back to the AI list with the whole chain, marked unverified', async () => {
    const { body } = await ask('ruffles');
    expect(body).toMatchObject({ status: 'found', verified: false, brand: { id: 'ruffles', chain: [{ company: 'Frito-Lay' }, { company: 'PepsiCo' }] } });
  });

  it('prefers the checked table over the AI list', async () => {
    expect((await ask("Lay's")).body).toMatchObject({ verified: true, brand: { chain: [{ company: 'PepsiCo' }] } });
  });

  it('finds a brand by alias', async () => {
    expect((await ask('lays chips')).body.status).toBe('found');
  });

  it('answers unknown for any other brand, without an outside request', async () => {
    const stand = standIn();
    const real = globalThis.fetch;
    globalThis.fetch = (() => {
      throw new Error('outside request');
    }) as typeof fetch;
    try {
      const { res, body } = await ask('Unknown Brand', stand);
      expect(res.status).toBe(200);
      expect(body).toEqual({ status: 'unknown' });
    } finally {
      globalThis.fetch = real;
    }
    expect(stand.asked).toEqual(['/data/brands.json', '/data/brand-owners-unverified.json']);
  });

  it('rejects an empty name, a name over 80 characters, and a name with no letters', async () => {
    for (const name of ['', '   ', 'x'.repeat(81), '!!!']) {
      const { res, body } = await ask(name);
      expect(res.status).toBe(400);
      expect(body).toEqual({ error: 'bad-request' });
    }
  });

  it('rejects a missing name', async () => {
    const { default: app } = await import('../../worker/index.ts');
    const res = await app.request('/api/brand', {}, standIn().env);
    expect(res.status).toBe(400);
  });
});
