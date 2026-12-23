import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkBrand, RATING_NAMES, type Brand, type OwnerLink } from '../../shared/brandCheck.ts';
import { toId } from '../../shared/names.ts';

const ONE = "Lay's is made by PepsiCo.";
const TWO = 'Frito-Lay is a division of PepsiCo, Inc.';
const link = (company: string, sourceUrl: string, extra: Partial<OwnerLink> = {}): OwnerLink => ({
  company, country: 'CA', relation: 'owned', percent: null, sourceUrl, quote: ONE, ...extra,
});

const pages: Record<string, string | null> = {
  'https://a.test/one': `<html><body><p>${ONE}</p></body></html>`,
  'https://a.test/two': `<p>${TWO}</p>`,
  'https://a.test/owners': '<p>Shares: Alpha Corp 54,5 %, Beta Ltd 10.40%, free float 26.32%.</p>',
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
      { name: "Lay's", chain: [link('PepsiCo', 'https://a.test/one'), link('Frito-Lay', 'https://a.test/two', { quote: TWO })] },
      fetchPage,
    );
    expect(ok).toEqual([]);
    const bad = await checkBrand(
      { name: "Lay's", chain: [link('PepsiCo', 'https://a.test/one'), link('Acme', 'https://a.test/two', { quote: TWO })] },
      fetchPage,
    );
    expect(bad.join()).toContain('Acme');
  });

  it('reports a page that does not open', async () => {
    const problems = await checkBrand({ name: "Lay's", chain: [link('PepsiCo', 'https://a.test/gone')] }, fetchPage);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('does not open');
  });

  it('reports a missing company name, ignoring case and accents', async () => {
    const pageFor = async () => '<p>LAYS belongs to Pépsico.</p>';
    expect(await checkBrand({ name: "Lay's", chain: [link('PepsiCo', 'https://a.test/x', { quote: 'LAYS belongs to Pépsico.' })] }, pageFor)).toEqual([]);
    const problems = await checkBrand({ name: "Lay's", chain: [link('Nestlé', 'https://a.test/one')] }, fetchPage);
    expect(problems.join()).toContain('Nestlé');
  });

  it('matches whole words only', async () => {
    const text = 'Marshmallow Fluff is made by Kraft.';
    const problems = await checkBrand(
      { name: 'Fluff', chain: [link('Mars', 'https://a.test/x', { quote: text })] },
      async () => `<p>${text}</p>`,
    );
    expect(problems.join()).toContain('Mars');
  });

  it('ignores scripts and styles, and decodes entities', async () => {
    const page = async () =>
      '<script>var x = "PepsiCo";</script><style>.PepsiCo{}</style><p>Lay&#39;s &amp; M&amp;M&rsquo;s</p>';
    expect((await checkBrand({ name: "Lay's", chain }, page)).join()).toContain('PepsiCo');
    const real = async () => '<p>Lay&#39;s is made by PepsiCo. Ben &amp; Jerry&apos;s too.</p>';
    expect(await checkBrand({ name: "Lay's", chain }, real)).toEqual([]);
    const jerry = link('PepsiCo', 'https://a.test/x', { quote: "Ben & Jerry's too. Lay's is made by PepsiCo." });
    expect((await checkBrand({ name: "Ben & Jerry's", chain: [jerry] }, real)).join()).toContain('not on the page');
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

describe('checkBrand quotes', () => {
  const check = (quote: string, name = "Lay's", company = 'PepsiCo') =>
    checkBrand({ name, chain: [link(company, 'https://a.test/one', { quote })] }, fetchPage);

  it('reports an empty quote', async () => {
    expect((await check('')).join()).toContain('quote is empty');
  });

  it('reports a quote over 300 characters', async () => {
    const long = `${ONE} ${'x '.repeat(150)}`;
    expect((await check(long)).join()).toContain('300');
  });

  it('reports a quote missing either name', async () => {
    expect((await check('PepsiCo')).join()).toContain('"Lay\'s"');
    expect((await check("Lay's")).join()).toContain('"PepsiCo"');
  });

  it('reports a quote that is not on the page', async () => {
    expect((await check("Lay's is owned by PepsiCo.")).join()).toContain('not on the page');
  });

  it('compares the quote as one run of words', async () => {
    expect(await check("LAYS  is made\n by pepsico")).toEqual([]);
  });
});

describe('checkBrand rating name', () => {
  const rated = (ratingName: string | null, top = 'Mars', name = 'Nutella') => {
    const text = `${name} is a ${top} brand.`;
    return checkBrand(
      { name, chain: [link(top, 'https://a.test/x', { quote: text })], ratingName },
      async () => `<p>${text}</p>`,
    );
  };

  it('accepts a rating name that is the top owner, ignoring accents and case', async () => {
    expect(await rated('Nestle', 'Nestlé', 'Kit Kat')).toEqual([]);
    expect(await rated(null)).toEqual([]);
  });

  it('accepts the one listed spelling difference', async () => {
    expect(RATING_NAMES).toEqual({ 'ab-inbev': 'Anheuser-Busch InBev' });
    const problems = await rated('Anheuser-Busch InBev', 'AB InBev', 'Labatt Blue');
    expect(problems).toEqual([]);
  });

  it('reports a rating name that belongs to another company', async () => {
    const problems = await rated('Mars', 'Ferrero');
    expect(problems.join()).toContain('rating name');
  });
});

describe('checkBrand owner chart', () => {
  const owners = (extra: NonNullable<Brand['owners']> = [], ownersSourceUrl = 'https://a.test/owners') =>
    checkBrand(
      {
        name: "Lay's",
        chain,
        ownersSourceUrl,
        owners: [
          { company: 'Alpha Corp', country: null, percent: 54.5, partOf: null, kind: 'company' },
          { company: 'Free float', country: null, percent: 26.32, partOf: null, kind: 'public' },
          ...extra,
        ],
      },
      fetchPage,
    );

  it('accepts percentages written with a comma, a dot or trailing zeros', async () => {
    expect(await owners([{ company: 'Beta Ltd', country: null, percent: 10.4, partOf: null, kind: 'company' }])).toEqual([]);
  });

  it('requires a source url that opens', async () => {
    expect((await owners([], '')).join()).toContain('ownersSourceUrl');
    expect((await owners([], 'https://a.test/gone')).join()).toContain('does not open');
    expect((await owners([], 'http://a.test/owners')).join()).toContain('https');
  });

  it('reports a missing company name and a missing percentage', async () => {
    const noName = await owners([{ company: 'Gamma', country: null, percent: 10.4, partOf: null, kind: 'company' }]);
    expect(noName.join()).toContain('"Gamma"');
    const noPercent = await owners([{ company: 'Beta Ltd', country: null, percent: 11.4, partOf: null, kind: 'company' }]);
    expect(noPercent.join()).toContain('11.4');
  });

  it('checks a public owner by its percentage only, and does not match inside a longer number', async () => {
    expect(await owners()).toEqual([]);
    const inside = await owners([{ company: 'Free float', country: null, percent: 6.32, partOf: null, kind: 'public' }]);
    expect(inside.join()).toContain('6.32');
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
