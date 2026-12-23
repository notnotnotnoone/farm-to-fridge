import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, statfsSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { StringDecoder } from 'node:string_decoder';
import { createGunzip } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { normalizeBarcode, shardOf } from '../shared/barcode.ts';
import type { ProductRow } from '../shared/barcode.ts';

const SOURCE = 'https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz';
const USER_AGENT = 'grocery-emissions-app/0.1';
const MIN_PRODUCTS = 80_000;
const MIN_FREE_BYTES = 3 * 1024 ** 3;
const OUT_DIR = 'public/data/products';
const NEW_DIR = 'public/data/products-new';
const OLD_DIR = 'public/data/products-old';

const COLUMNS = [
  'code',
  'product_name',
  'brands',
  'product_quantity',
  'nutriscore_grade',
  'categories_tags',
  'countries_tags',
] as const;
type Positions = Record<(typeof COLUMNS)[number], number>;

const positionsByHeader = new WeakMap<string[], Positions>();

function positionsOf(header: string[]): Positions {
  let positions = positionsByHeader.get(header);
  if (!positions) {
    positions = {} as Positions;
    for (const name of COLUMNS) {
      const index = header.indexOf(name);
      if (index < 0) throw new Error(`Open Food Facts download has no column "${name}"`);
      positions[name] = index;
    }
    positionsByHeader.set(header, positions);
  }
  return positions;
}

// Some codes in the download lost their leading zeros.
function restoreZeros(code: string): string {
  if (code.length < 8) return code.padStart(8, '0');
  if (code.length === 8) return code;
  return code.padStart(13, '0');
}

export function parseRow(header: string[], line: string): { code: string; row: ProductRow } | null {
  const at = positionsOf(header);
  const cells = line.split('\t');
  if (cells.length !== header.length) return null;

  const countries = cells[at.countries_tags]!.split(',');
  if (!countries.includes('en:canada')) return null;
  const name = cells[at.product_name]!.trim();
  if (!name) return null;
  const barcode = normalizeBarcode(restoreZeros(cells[at.code]!.trim()));
  if (barcode?.kind !== 'product') return null;

  const brand = cells[at.brands]!.split(',')[0]!.trim() || null;
  const quantity = cells[at.product_quantity]!.trim();
  const grams = Number(quantity);
  const score = cells[at.nutriscore_grade]!.trim();
  const englishTags = cells[at.categories_tags]!.split(',').filter((tag) => tag.startsWith('en:'));
  const category = englishTags.at(-1)?.slice(3) || null;

  return {
    code: barcode.code,
    row: [
      name,
      brand,
      quantity !== '' && grams >= 1 && grams <= 50_000 ? grams : null,
      /^[a-e]$/.test(score) ? (score as 'a') : null,
      category,
    ],
  };
}

const filledFields = (row: ProductRow) => row.filter((field) => field !== null).length;

async function readProducts(): Promise<Map<string, ProductRow>> {
  const response = await fetch(SOURCE, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok || !response.body) {
    throw new Error(`Open Food Facts download failed: HTTP ${response.status}`);
  }
  const products = new Map<string, ProductRow>();
  let header: string[] | null = null;
  let lines = 0;

  const takeLine = (line: string) => {
    if (header === null) {
      header = line.split('\t');
      positionsOf(header);
      return;
    }
    if (++lines % 500_000 === 0) console.log(`${lines} lines read, ${products.size} products kept`);
    const parsed = parseRow(header, line);
    if (!parsed) return;
    const existing = products.get(parsed.code);
    if (!existing || filledFields(parsed.row) > filledFields(existing)) {
      products.set(parsed.code, parsed.row);
    }
  };

  // A dropped connection or a truncated gzip makes the pipeline throw, so nothing is swapped in.
  await pipeline(
    Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
    createGunzip(),
    async (source: AsyncIterable<Buffer>) => {
      const decoder = new StringDecoder('utf8');
      let rest = '';
      for await (const chunk of source) {
        const parts = (rest + decoder.write(chunk)).split('\n');
        rest = parts.pop()!;
        for (const part of parts) takeLine(part.endsWith('\r') ? part.slice(0, -1) : part);
      }
      rest += decoder.end();
      if (rest) takeLine(rest);
    },
  );
  if (header === null) throw new Error('Open Food Facts download was empty');
  return products;
}

function writeShards(products: Map<string, ProductRow>, dir: string) {
  const shards = new Map<string, Record<string, ProductRow>>();
  for (let i = 0; i < 1000; i++) shards.set(String(i).padStart(3, '0'), {});
  for (const [code, row] of products) shards.get(shardOf(code))![code] = row;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [shard, entries] of shards) {
    writeFileSync(`${dir}/${shard}.json`, JSON.stringify(entries));
  }
  writeFileSync(
    `${dir}/about.json`,
    JSON.stringify({
      count: products.size,
      date: new Date().toISOString().slice(0, 10),
      source: SOURCE,
      licence: 'ODbL 1.0',
    }),
  );
}

function swapIn() {
  rmSync(OLD_DIR, { recursive: true, force: true });
  if (existsSync(OUT_DIR)) renameSync(OUT_DIR, OLD_DIR);
  renameSync(NEW_DIR, OUT_DIR);
  rmSync(OLD_DIR, { recursive: true, force: true });
}

async function main() {
  mkdirSync('public/data', { recursive: true });
  const { bavail, bsize } = statfsSync('public/data');
  if (bavail * bsize < MIN_FREE_BYTES) throw new Error('Less than 3 GB of disk is free');

  const started = Date.now();
  const products = await readProducts();
  if (products.size < MIN_PRODUCTS) {
    throw new Error(`Kept ${products.size} products, expected at least ${MIN_PRODUCTS}; products not replaced`);
  }
  writeShards(products, NEW_DIR);
  swapIn();

  const bytes = readdirSync(OUT_DIR).reduce((sum, f) => sum + statSync(`${OUT_DIR}/${f}`).size, 0);
  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(
    `Wrote ${products.size} products in ${readdirSync(OUT_DIR).length - 1} files, ${(bytes / 1e6).toFixed(1)} MB, ${seconds} s`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
