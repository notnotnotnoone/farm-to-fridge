import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkAll, fetchHtml, run } from '../../scripts/check-brands.ts';

afterEach(() => vi.unstubAllGlobals());

const html = (body: string, extra: Partial<Response> & { url?: string } = {}, type = 'text/html; charset=utf-8') => {
  const res = new Response(body, { headers: { 'content-type': type } });
  if (extra.url) Object.defineProperty(res, 'url', { value: extra.url });
  return res;
};
const stubFetch = (reply: () => Response | Promise<Response>) => vi.stubGlobal('fetch', vi.fn(async () => reply()));

describe('fetchHtml', () => {
  it('returns the text of a normal page', async () => {
    stubFetch(() => html('<p>hi</p>', { url: 'https://a.test/' }));
    expect(await fetchHtml('https://a.test/')).toBe('<p>hi</p>');
  });

  it('refuses a non-https url without asking', async () => {
    stubFetch(() => html('<p>hi</p>'));
    expect(await fetchHtml('http://a.test/')).toBeNull();
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('refuses a redirect that ends on http', async () => {
    stubFetch(() => html('<p>hi</p>', { url: 'http://a.test/' }));
    expect(await fetchHtml('https://a.test/')).toBeNull();
  });

  it('counts a reply over 2 MB as not opening', async () => {
    stubFetch(() => html('x'.repeat(2_000_001), { url: 'https://a.test/' }));
    expect(await fetchHtml('https://a.test/')).toBeNull();
  });

  it('counts a non-HTML type as not opening', async () => {
    stubFetch(() => html('%PDF', { url: 'https://a.test/' }, 'application/pdf'));
    expect(await fetchHtml('https://a.test/')).toBeNull();
  });

  it('counts a non-200 as not opening', async () => {
    stubFetch(() => new Response('no', { status: 404, headers: { 'content-type': 'text/html' } }));
    expect(await fetchHtml('https://a.test/')).toBeNull();
  });

  it('counts a timeout or a thrown error as not opening', async () => {
    stubFetch(() => {
      throw new DOMException('timed out', 'TimeoutError');
    });
    expect(await fetchHtml('https://a.test/')).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('down'))));
    expect(await fetchHtml('https://a.test/')).toBeNull();
  });

  it('asks for a short wait and sends the generic user agent', async () => {
    stubFetch(() => html('ok', { url: 'https://a.test/' }));
    await fetchHtml('https://a.test/');
    const init = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
    expect((init.headers as Record<string, string>)['User-Agent']).toBe('grocery-emissions-app/0.1');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});

const quote = 'Lay is made by PepsiCo.';
const brand = (name: string, url: string) => ({
  name,
  chain: [{ company: 'PepsiCo', country: 'US', relation: 'owned' as const, percent: null, sourceUrl: url, quote }],
});

describe('checkAll', () => {
  it('fetches each url once across brands', async () => {
    const asked: string[] = [];
    const problems = await checkAll(
      [brand('Lay', 'https://a.test/1'), brand('Lay', 'https://a.test/1'), brand('Lay', 'https://a.test/2')],
      async (url) => (asked.push(url), `<p>${quote}</p>`),
    );
    expect(problems).toEqual([]);
    expect(asked.sort()).toEqual(['https://a.test/1', 'https://a.test/2']);
  });
});

describe('run', () => {
  const folder = () => {
    const root = mkdtempSync(join(tmpdir(), 'brands-'));
    mkdirSync(join(root, 'data'));
    writeFileSync(join(root, 'data', 'company-ratings.json'), '{"companies":[]}');
    return root;
  };
  const withBrands = (root: string) =>
    writeFileSync(join(root, 'data', 'brands.json'), JSON.stringify({ brands: [brand('Lay', 'https://a.test/1')] }));

  it('copies both files when every row passes', async () => {
    const root = folder();
    try {
      withBrands(root);
      const result = await run(root, async () => `<p>${quote}</p>`);
      expect(result.problems).toEqual([]);
      expect(readFileSync(join(root, 'public', 'data', 'brands.json'), 'utf8')).toContain('PepsiCo');
      expect(existsSync(join(root, 'public', 'data', 'company-ratings.json'))).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('copies nothing and reports the problems when any row fails', async () => {
    const root = folder();
    try {
      withBrands(root);
      const result = await run(root, async () => null);
      expect(result.problems.length).toBeGreaterThan(0);
      expect(existsSync(join(root, 'public'))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
