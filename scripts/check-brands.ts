import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkBrand, type Brand } from '../shared/brandCheck.ts';

const USER_AGENT = 'grocery-emissions-app/0.1';
const TIMEOUT_MS = 8000;
const MAX_BYTES = 2_000_000;
const AT_A_TIME = 4;
const COPIES = ['data/brands.json', 'data/company-ratings.json'];

// Returns the page's HTML, or null for anything that is not a normal HTML page: errors, timeouts, PDFs, big files.
export async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok || !res.url.startsWith('https://')) return null;
    if (!/^(text\/html|application\/xhtml\+xml)\b/i.test(res.headers.get('content-type') ?? '')) return null;
    const reader = res.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
  } catch {
    return null;
  }
}

// Checks every brand, a few at a time. Each URL is fetched once, even when brands share it.
export async function checkAll(
  brands: Pick<Brand, 'name' | 'chain'>[],
  fetchPage: (url: string) => Promise<string | null> = fetchHtml,
): Promise<string[]> {
  const pages = new Map<string, Promise<string | null>>();
  const once = (url: string) => {
    let page = pages.get(url);
    if (!page) pages.set(url, (page = fetchPage(url)));
    return page;
  };
  const results: string[][] = [];
  let next = 0;
  const worker = async () => {
    while (next < brands.length) {
      const i = next++;
      results[i] = await checkBrand(brands[i]!, once);
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_A_TIME, brands.length) }, worker));
  return results.flat();
}

async function main() {
  const { brands } = JSON.parse(readFileSync('data/brands.json', 'utf8')) as { brands: Brand[] };
  const problems = await checkAll(brands);
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    console.error(`${problems.length} problem(s). Nothing copied.`);
    process.exit(1);
  }
  mkdirSync('public/data', { recursive: true });
  for (const file of COPIES) copyFileSync(file, file.replace(/^data\//, 'public/data/'));
  console.log(`${brands.length} brand(s) checked and copied to public/data.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
