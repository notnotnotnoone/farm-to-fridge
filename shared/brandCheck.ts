export interface OwnerLink {
  company: string;
  country: string;
  relation: 'owned' | 'part-owned' | 'licensed';
  percent: number | null;
  sourceUrl: string;
}

export interface Brand {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  chain: OwnerLink[]; // from the brand upward; the last entry is the top owner
  owners?: { company: string; country: string; percent: number; partOf: string | null }[]; // only for full charts
  ratingName: string | null; // exact name in company-ratings.json
  checkedOn: string;
}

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

// Returns the problems found in a brand's chain; an empty list means every link is backed by its page.
export async function checkBrand(
  brand: Pick<Brand, 'name' | 'chain'>,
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

  for (const [i, link] of brand.chain.entries()) {
    const where = `${brand.name} -> ${link.company}`;
    if (link.percent !== null && !(link.percent >= 0 && link.percent <= 100)) {
      problems.push(`${where}: percent ${link.percent} is outside 0 to 100`);
    }
    if (!/^https:\/\//i.test(link.sourceUrl)) {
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
    for (const name of [below, link.company]) {
      if (!mentions(text, name)) problems.push(`${where}: ${link.sourceUrl} does not mention "${name}"`);
    }
  }
  return problems;
}
