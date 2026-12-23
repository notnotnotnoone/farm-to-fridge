import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkBrand, type Brand, type OwnerLink } from '../../shared/brandCheck.ts';
import { toId } from '../../shared/names.ts';

const link = (company: string, sourceUrl: string, extra: Partial<OwnerLink> = {}): OwnerLink => ({
  company, country: 'CA', relation: 'owned', percent: null, sourceUrl, ...extra,
});

const pages: Record<string, string | null> = {
  'https://a.test/one': '<html><body><p>Lay\'s is made by PepsiCo.</p></body></html>',
  'https://a.test/two': '<p>Frito-Lay is a division of PepsiCo, Inc.</p>',
  'https://a.test/gone': null,
};
const fetchPage = async (url: string) => pages[url] ?? null;

const chain = [link('PepsiCo', 'https://a.test/one')];

describe('toId', () => {
  it('makes ids from brand names', () => {
    expect(toId("Lay's")).toBe('lays');
    expect(toId('Nestlé')).toBe('nestle');
    expect(toId('President’s Choice')).toBe('presidents-choice');
  });
});

describe('checkBrand', () => {
  it('accepts a chain whose page names the brand and the company', async () => {
    expect(await checkBrand({ name: "Lay's", chain }, fetchPage)).toEqual([]);
  });

  it('checks each later link against the company below it and its own', async () => {
    const ok = await checkBrand(
      { name: "Lay's", chain: [link('PepsiCo', 'https://a.test/one'), link('Frito-Lay', 'https://a.test/two')] },
      fetchPage,
    );
    expect(ok).toEqual([]);
    const bad = await checkBrand(
      { name: "Lay's", chain: [link('PepsiCo', 'https://a.test/one'), link('Acme', 'https://a.test/two')] },
      fetchPage,
    );
    expect(bad).toHaveLength(1);
    expect(bad[0]).toContain('Acme');
  });

  it('reports a page that does not open', async () => {
    const problems = await checkBrand({ name: "Lay's", chain: [link('PepsiCo', 'https://a.test/gone')] }, fetchPage);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('does not open');
  });

  it('reports a missing company name, ignoring case and accents', async () => {
    const pageFor = async () => '<p>LAYS belongs to Pépsico.</p>';
    expect(await checkBrand({ name: "Lay's", chain }, pageFor)).toEqual([]);
    const problems = await checkBrand({ name: "Lay's", chain: [link('Nestlé', 'https://a.test/one')] }, fetchPage);
    expect(problems.join()).toContain('Nestlé');
  });

  it('matches whole words only', async () => {
    const page = async () => '<p>Marshmallow Fluff is made by Kraft.</p>';
    const problems = await checkBrand({ name: 'Fluff', chain: [link('Mars', 'https://a.test/x')] }, page);
    expect(problems.join()).toContain('Mars');
  });

  it('ignores scripts and styles, and decodes entities', async () => {
    const page = async () =>
      '<script>var x = "PepsiCo";</script><style>.PepsiCo{}</style><p>Lay&#39;s &amp; M&amp;M&rsquo;s</p>';
    expect((await checkBrand({ name: "Lay's", chain }, page)).join()).toContain('PepsiCo');
    const real = async () => '<p>Lay&#39;s is a PepsiCo brand. Ben &amp; Jerry&apos;s too.</p>';
    expect(await checkBrand({ name: "Lay's", chain }, real)).toEqual([]);
    expect(await checkBrand({ name: "Ben & Jerry's", chain }, real)).toEqual([]);
  });

  it('reports an empty chain', async () => {
    expect((await checkBrand({ name: 'X', chain: [] }, fetchPage)).join()).toContain('no owner');
  });

  it('reports a link that is not https and does not fetch it', async () => {
    const asked: string[] = [];
    const problems = await checkBrand(
      { name: "Lay's", chain: [link('PepsiCo', 'http://a.test/one')] },
      async (url) => (asked.push(url), pages[url] ?? null),
    );
    expect(problems.join()).toContain('https');
    expect(asked).toEqual([]);
  });

  it('reports a percent outside 0 to 100', async () => {
    for (const percent of [-1, 100.5]) {
      const problems = await checkBrand(
        { name: "Lay's", chain: [link('PepsiCo', 'https://a.test/one', { percent })] },
        fetchPage,
      );
      expect(problems.join()).toContain('percent');
    }
    expect(await checkBrand({ name: "Lay's", chain: [link('PepsiCo', 'https://a.test/one', { percent: 100 })] }, fetchPage)).toEqual([]);
  });

  it('fetches each url once', async () => {
    const asked: string[] = [];
    await checkBrand(
      { name: "Lay's", chain: [link('PepsiCo', 'https://a.test/one'), link('Frito-Lay', 'https://a.test/one')] },
      async (url) => (asked.push(url), pages[url] ?? null),
    );
    expect(asked).toEqual(['https://a.test/one']);
  });
});

describe('data/brands.json', () => {
  const brands = (JSON.parse(readFileSync('data/brands.json', 'utf8')) as { brands: Brand[] }).brands;
  const ratings = (JSON.parse(readFileSync('data/company-ratings.json', 'utf8')) as { companies: { company: string }[] })
    .companies.map((c) => c.company);

  it('has unique ids that match the names', () => {
    const ids = brands.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const b of brands) expect(b.id).toBe(toId(b.name));
  });

  it('shares no alias between two brands', () => {
    const seen = new Map<string, string>();
    for (const b of brands) {
      for (const key of new Set([toId(b.name), ...b.aliases.map(toId)])) {
        expect(seen.get(key) ?? b.id, `"${key}" is used by two brands`).toBe(b.id);
        seen.set(key, b.id);
      }
    }
  });

  it('uses only rating names that are in the ratings file', () => {
    for (const b of brands) if (b.ratingName !== null) expect(ratings).toContain(b.ratingName);
  });

  it('has owner percentages that add up to no more than 100', () => {
    for (const b of brands) {
      if (b.owners) expect(b.owners.reduce((sum, o) => sum + o.percent, 0)).toBeLessThanOrEqual(100.0001);
    }
  });

  it('has a chain for every brand', () => {
    for (const b of brands) expect(b.chain.length).toBeGreaterThan(0);
  });
});
