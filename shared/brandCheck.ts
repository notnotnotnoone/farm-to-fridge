import { toId } from './names.ts';

export interface OwnerLink {
  company: string;
  country: string;
  relation: 'owned' | 'part-owned' | 'licensed';
  percent: number | null;
  sourceUrl: string;
  quote: string; // text copied from the page, at most 300 characters, naming both companies the link needs
}

export interface Brand {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  chain: OwnerLink[]; // from the brand upward; the last entry is the top owner
  owners?: { company: string; country: string | null; percent: number; partOf: string | null; kind: 'company' | 'public' }[]; // only for full charts
  ownersSourceUrl?: string; // required when owners is present
  ratingName: string | null; // exact name in company-ratings.json, for the top owner
  checkedOn: string;
}

const MAX_QUOTE = 300;

// Where the ratings file spells a top owner differently from the pages. Keys are toId of the chain name.
export const RATING_NAMES: Record<string, string> = { 'ab-inbev': 'Anheuser-Busch InBev' };

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: '-', mdash: '-', hellip: '...',
};

function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (whole, dec, hex, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

// What a reader sees: no scripts, styles or tags, common entities decoded.
export function visibleText(html: string): string {
  const withoutCode = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, ' ');
  return decodeEntities(withoutCode.replace(/<[^>]*>/g, ' '));
}

// Lower case, no accents, no apostrophes, words separated by single spaces.
function words(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['\u2018\u2019]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const mentions = (pageWords: string, name: string) => {
  const wanted = words(name);
  return wanted !== '' && ` ${pageWords} `.includes(` ${wanted} `);
};

const isHttps = (url: string) => url.toLowerCase().startsWith('https://');

// A percentage as a page may write it: "54.53", "54,53", or "10.4" for 10.40. Not inside a longer number.
function hasPercent(text: string, percent: number): boolean {
  const [whole = '', fraction = ''] = String(percent).split('.');
  const tail = fraction ? `[.,]${fraction}0*` : '(?:[.,]0+)?';
  return new RegExp(String.raw`(?<![\d.,])${whole}${tail}(?!\d)`).test(text);
}

type Checked = Pick<Brand, 'name' | 'chain'> & Partial<Pick<Brand, 'owners' | 'ownersSourceUrl' | 'ratingName'>>;

// Returns the problems found in a brand's chain; an empty list means every link is backed by its page.
export async function checkBrand(
  brand: Checked,
  fetchPage: (url: string) => Promise<string | null>,
): Promise<string[]> {
  if (brand.chain.length === 0) return [`${brand.name}: no owner in the chain`];
  const problems: string[] = [];
  const pages = new Map<string, Promise<string | null>>();
  const read = (url: string) => {
    let page = pages.get(url);
    if (!page) pages.set(url, (page = fetchPage(url).catch(() => null)));
    return page;
  };

  const top = brand.chain[brand.chain.length - 1]!.company;
  if (brand.ratingName != null && toId(brand.ratingName) !== toId(top) && RATING_NAMES[toId(top)] !== brand.ratingName) {
    problems.push(`${brand.name}: rating name "${brand.ratingName}" is not the top owner "${top}"`);
  }

  for (const [i, link] of brand.chain.entries()) {
    const where = `${brand.name} -> ${link.company}`;
    if (link.percent !== null && !(link.percent >= 0 && link.percent <= 100)) {
      problems.push(`${where}: percent ${link.percent} is outside 0 to 100`);
    }
    if (!isHttps(link.sourceUrl)) {
      problems.push(`${where}: ${link.sourceUrl} is not an https link`);
      continue;
    }
    const html = await read(link.sourceUrl);
    if (html === null) {
      problems.push(`${where}: ${link.sourceUrl} does not open`);
      continue;
    }
    const text = words(visibleText(html));
    const below = i === 0 ? brand.name : brand.chain[i - 1]!.company;
    const needed = [below, link.company];
    for (const name of needed) {
      if (!mentions(text, name)) problems.push(`${where}: ${link.sourceUrl} does not mention "${name}"`);
    }

    const quote = link.quote ?? '';
    if (quote.trim() === '') {
      problems.push(`${where}: quote is empty`);
      continue;
    }
    if (quote.length > MAX_QUOTE) problems.push(`${where}: quote is longer than ${MAX_QUOTE} characters`);
    const quoteWords = words(quote);
    for (const name of needed) {
      if (!mentions(quoteWords, name)) problems.push(`${where}: quote does not mention "${name}"`);
    }
    if (!mentions(text, quote)) problems.push(`${where}: quote is not on the page ${link.sourceUrl}`);
  }

  if (brand.owners) await checkOwners(brand, brand.owners, read, problems);
  return problems;
}

async function checkOwners(
  brand: Checked,
  owners: NonNullable<Brand['owners']>,
  read: (url: string) => Promise<string | null>,
  problems: string[],
): Promise<void> {
  const where = `${brand.name} owners`;
  const url = brand.ownersSourceUrl;
  if (!url) {
    problems.push(`${where}: ownersSourceUrl is missing`);
    return;
  }
  if (!isHttps(url)) {
    problems.push(`${where}: ${url} is not an https link`);
    return;
  }
  const html = await read(url);
  if (html === null) {
    problems.push(`${where}: ${url} does not open`);
    return;
  }
  const visible = visibleText(html);
  const text = words(visible);
  for (const owner of owners) {
    if (!(owner.percent >= 0 && owner.percent <= 100)) problems.push(`${where}: percent ${owner.percent} is outside 0 to 100`);
    if (owner.kind === 'company' && !mentions(text, owner.company)) {
      problems.push(`${where}: ${url} does not mention "${owner.company}"`);
    }
    if (!hasPercent(visible, owner.percent)) {
      problems.push(`${where}: ${url} does not show ${owner.percent} for "${owner.company}"`);
    }
  }
}
