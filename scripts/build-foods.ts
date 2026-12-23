import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { toId } from '../shared/names.ts';
import { STAGES } from '../shared/types.ts';
import type { Food, PerStage, Stage, StorageFile } from '../shared/types.ts';

const DATASET = 'agribalyse-31-detail-par-etape';
const FIRST_PAGE = `https://data.ademe.fr/data-fair/api/v1/datasets/${DATASET}/lines?size=3000`;
const USER_AGENT = 'grocery-emissions-app/0.1';
const MIN_ROWS = 2400;

const PREFIX = 'Changement_climatique_-_';
const COLUMN: Record<Stage, string> = {
  farm: `${PREFIX}Agriculture`,
  factory: `${PREFIX}Transformation`,
  packaging: `${PREFIX}Emballage`,
  transport: `${PREFIX}Transport`,
  store: `${PREFIX}Supermarché_et_distribution`,
  home: `${PREFIX}Consommation`,
};

export type AgbEntry = { name: string; perKg: PerStage };
export type FoodMap = Record<
  string,
  { agb: string | null; why?: string; typicalGrams: number; storage: string }
>;
export type SwapGroups = Record<string, string[]>;
export type Looks = Record<string, Food['look']>;

export function parseAgb(rows: Record<string, unknown>[]): Map<string, AgbEntry> {
  const out = new Map<string, AgbEntry>();
  for (const row of rows) {
    const code = String(row.Code_AGB ?? '');
    if (!code) throw new Error('Agribalyse row without Code_AGB');
    if (out.has(code)) throw new Error(`Agribalyse code ${code} appears twice`);
    const perKg = {} as PerStage;
    for (const stage of STAGES) {
      const column = COLUMN[stage];
      if (!(column in row)) throw new Error(`Agribalyse ${code}: missing column ${column}`);
      const value = row[column];
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`Agribalyse ${code}: column ${column} is not a number (${String(value)})`);
      }
      perKg[stage] = value;
    }
    out.set(code, { name: String(row.LCI_Name ?? ''), perKg });
  }
  return out;
}

export function buildFoods(
  agb: Map<string, AgbEntry>,
  map: FoodMap,
  looks: Looks,
  groups: SwapGroups,
  storage: StorageFile,
): Food[] {
  for (const name of Object.keys(looks)) {
    if (!(name in map)) throw new Error(`"${name}" is in looks.json but not in the food map`);
  }
  const ids = new Map<string, string>();
  const foods = new Map<string, Food>();
  for (const [name, entry] of Object.entries(map)) {
    const look = looks[name];
    if (!look) throw new Error(`"${name}" is in the food map but not in looks.json`);
    const id = toId(name);
    const clash = ids.get(id);
    if (clash !== undefined) throw new Error(`"${clash}" and "${name}" both give the id ${id}`);
    ids.set(id, name);
    if (!(entry.storage in storage)) {
      throw new Error(`"${name}": unknown storage class "${entry.storage}"`);
    }
    if (entry.agb === null) {
      if (!entry.why) throw new Error(`"${name}": agb is null but there is no "why"`);
      continue;
    }
    const match = agb.get(entry.agb);
    if (!match) throw new Error(`"${name}": unknown Agribalyse code ${entry.agb}`);
    foods.set(id, {
      id,
      name,
      agb: entry.agb,
      agbName: match.name,
      perKg: match.perKg,
      typicalGrams: entry.typicalGrams,
      swapGroup: null,
      storage: entry.storage,
      look,
    });
  }
  const grouped = new Map<string, string>();
  for (const [group, members] of Object.entries(groups)) {
    for (const id of members) {
      const food = foods.get(id);
      if (!food) throw new Error(`Swap group "${group}" names unknown or left-out food "${id}"`);
      const other = grouped.get(id);
      if (other !== undefined) {
        throw new Error(`Food "${id}" is in two swap groups: "${other}" and "${group}"`);
      }
      grouped.set(id, group);
      food.swapGroup = group;
    }
  }
  return [...foods.values()];
}

async function fetchRows(): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  let url: string | undefined = FIRST_PAGE;
  while (url) {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) throw new Error(`Agribalyse request failed: ${res.status} ${url}`);
    const page = (await res.json()) as { results?: Record<string, unknown>[]; next?: string };
    if (!Array.isArray(page.results)) throw new Error('Agribalyse page has no results');
    rows.push(...page.results);
    url = page.next;
  }
  if (rows.length < MIN_ROWS) {
    throw new Error(`Agribalyse returned ${rows.length} rows, expected at least ${MIN_ROWS}`);
  }
  return rows;
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const total = (perKg: PerStage) => STAGES.reduce((sum, s) => sum + perKg[s], 0);

async function main() {
  const agb = parseAgb(await fetchRows());
  if (process.argv.includes('--list')) {
    mkdirSync('.wrangler', { recursive: true });
    const lines = [...agb].map(([code, a]) => `${code}\t${a.name}\t${total(a.perKg)}`);
    writeFileSync('.wrangler/agb.tsv', lines.join('\n') + '\n');
    console.log(`Wrote ${lines.length} lines to .wrangler/agb.tsv`);
    return;
  }
  const { fallbacks: _fallbacks, ...looks } = readJson<Looks & { fallbacks?: unknown }>(
    'data/looks.json',
  );
  const foods = buildFoods(
    agb,
    readJson<FoodMap>('data/food-map.json'),
    looks,
    readJson<SwapGroups>('data/swap-groups.json'),
    readJson<StorageFile>('data/storage.json'),
  );
  const version = createHash('sha256').update(JSON.stringify(foods)).digest('hex').slice(0, 8);
  mkdirSync('public/data', { recursive: true });
  writeFileSync(
    'public/data/foods.json',
    JSON.stringify({
      version,
      source: `Agribalyse 3.1 (${DATASET}), ADEME`,
      licence: 'Licence Ouverte',
      foods,
    }),
  );
  console.log(`Wrote ${foods.length} foods, version ${version}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
