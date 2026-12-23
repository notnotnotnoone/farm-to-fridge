// Checks a running server (npm run dev:api) end to end. Usage: node scripts/smoke.ts [base-address]
// It prints one line per check and exits 1 if any check fails.

export {};

const base = process.argv[2] ?? 'http://127.0.0.1:8787';
const TIMEOUT_MS = 10_000;

// Store-printed code: 12 digits starting with 2. Check digit 9 works out as
// (10 - (3 * (2+2+4+6+8+0) + (1+3+5+7+9)) % 10) % 10 = (10 - 91 % 10) % 10 = 9.
const STORE_CODE = '212345678909';

type Check = { name: string; run: () => Promise<{ ok: boolean; detail: string }> };

async function getJson(path: string): Promise<{ status: number; body: any }> {
  const res = await fetch(new URL(path, base), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { status: res.status, body: await res.json() };
}

async function postJson(path: string, payload: unknown): Promise<{ status: number; body: any }> {
  const res = await fetch(new URL(path, base), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return { status: res.status, body: await res.json() };
}

// The reply must carry the full 13-digit code and the product name from the file.
// Without AI, a product whose name is not an exact food name answers ai-off. That counts as ok.
function productCheck(label: string, code: string, expectedCode: string, name: string): Check {
  return {
    name: label,
    run: async () => {
      const { status, body } = await postJson('/api/product', { code });
      const ok =
        status === 200 &&
        body.code === expectedCode &&
        body.name === name &&
        (body.status === 'found' || (body.status === 'no-match' && body.reason === 'ai-off'));
      return { ok, detail: `HTTP ${status} ${JSON.stringify(body)}` };
    },
  };
}

const checks: Check[] = [
  {
    name: '/api/health',
    run: async () => {
      const { status, body } = await getJson('/api/health');
      return { ok: status === 200 && body.ok === true, detail: `HTTP ${status} ${JSON.stringify(body)}` };
    },
  },
  productCheck('Purity Hard Bread 0057858072352', '0057858072352', '0057858072352', 'Hard Bread'),
  productCheck(
    'Kinder Bueno 062020000682',
    '062020000682',
    '0062020000682', // the 13-digit form of the UPC-A the shopper scanned
    'Milk chocolate covered wafers with smooth milk hazelnut filling',
  ),
  {
    name: `store-printed code ${STORE_CODE}`,
    run: async () => {
      const { status, body } = await postJson('/api/product', { code: STORE_CODE });
      return {
        ok: status === 200 && body.status === 'in-store' && body.code === '0' + STORE_CODE,
        detail: `HTTP ${status} ${JSON.stringify(body)}`,
      };
    },
  },
  {
    name: 'brand Labatt Blue',
    run: async () => {
      const { status, body } = await getJson('/api/brand?name=' + encodeURIComponent('Labatt Blue'));
      const ok = status === 200 && body.status === 'found' && body.brand?.name === 'Labatt Blue';
      return { ok, detail: `HTTP ${status} status ${body.status}, ${body.brand?.chain?.length ?? 0} chain links` };
    },
  },
  {
    name: 'match "Peanut Butter"',
    run: async () => {
      const { status, body } = await postJson('/api/match', { name: 'Peanut Butter' });
      return { ok: status === 200 && body.foodId === 'peanut-butter', detail: `HTTP ${status} ${JSON.stringify(body)}` };
    },
  },
  {
    name: 'brand unknown',
    run: async () => {
      const { status, body } = await getJson('/api/brand?name=' + encodeURIComponent('Zzyzx Test Brand'));
      return { ok: status === 200 && body.status === 'unknown', detail: `HTTP ${status} ${JSON.stringify(body)}` };
    },
  },
];

let failed = 0;
for (const check of checks) {
  let result: { ok: boolean; detail: string };
  try {
    result = await check.run();
  } catch (err) {
    result = { ok: false, detail: `request failed: ${err instanceof Error ? err.message : String(err)}` };
  }
  if (!result.ok) failed++;
  console.log(`${result.ok ? 'ok' : 'FAIL'}  ${check.name}: ${result.detail}`);
}

if (failed > 0) {
  console.log(`${failed} of ${checks.length} checks failed`);
  process.exit(1);
}
console.log(`all ${checks.length} checks ok`);
