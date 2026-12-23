import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../server/app.ts';
import { testEnv } from './helpers.ts';

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const env = () => testEnv({ OPENROUTER_API_KEY: 'k' });
const jpeg = (size = 10) => new Uint8Array(size).fill(1).map((b, i) => [0xff, 0xd8, 0xff][i] ?? b);
const send = (body: Uint8Array, type = 'image/jpeg', e = env()) =>
  app.request('/api/receipt', { method: 'POST', body: body as BodyInit, headers: { 'Content-Type': type, 'x-real-ip': '9.9.9.9' } }, e);
const says = (lines: unknown) => Response.json({ choices: [{ message: { content: JSON.stringify({ lines }) } }], usage: { cost: 0.001 } });
const line = (over: object = {}) => ({ raw: 'PNT BTR 1KG', name: 'Peanut butter', brand: 'Kraft', food: 'peanut butter', grams: 1000, price: 6.49, unsure: false, ...over });

describe('POST /api/receipt', () => {
  it('turns the reply into lines with food ids, weights and prices', async () => {
    fetchMock.mockResolvedValue(says([
      line(),
      line({ raw: 'EGGS LG', name: 'Eggs', brand: null, food: 'eggs', grams: null, price: null }),
      line({ raw: 'ZZ THING', name: 'Zz thing', food: 'unicorn', grams: 50 }),
      line({ raw: 'MYSTERY', name: 'Mystery', food: null, grams: null }),
    ]));
    const res = await send(jpeg());
    expect(res.status).toBe(200);
    const { lines } = (await res.json()) as { lines: unknown[] };
    expect(lines).toEqual([
      { raw: 'PNT BTR 1KG', name: 'Peanut butter', brand: 'Kraft', foodId: 'peanut-butter', grams: 1000, gramsFrom: 'receipt', closest: false, unsure: false, price: 6.49 },
      { raw: 'EGGS LG', name: 'Eggs', brand: null, foodId: 'eggs', grams: 600, gramsFrom: 'typical', closest: false, unsure: false, price: null },
      { raw: 'ZZ THING', name: 'Zz thing', brand: 'Kraft', foodId: null, grams: 50, gramsFrom: 'receipt', closest: false, unsure: true, price: 6.49 },
      { raw: 'MYSTERY', name: 'Mystery', brand: 'Kraft', foodId: null, grams: 0, gramsFrom: 'typical', closest: false, unsure: true, price: 6.49 },
    ]);
    const body = JSON.parse(String(fetchMock.mock.calls[0]![1]!.body));
    expect(body.model).toBe('r');
    expect(JSON.stringify(body.messages)).toContain('data:image/jpeg;base64,/9j/');
    expect(body.messages[0].content).toContain('peanut butter');
  });

  it('cuts long text, drops bad numbers and keeps at most 80 lines', async () => {
    fetchMock.mockResolvedValue(says(Array.from({ length: 90 }, () => line({ name: 'x'.repeat(200), grams: -5, price: -1 }))));
    const { lines } = (await (await send(jpeg())).json()) as { lines: { name: string; grams: number; price: number | null }[] };
    expect(lines).toHaveLength(80);
    expect(lines[0]).toMatchObject({ grams: 1000, price: null });
    expect(lines[0]!.name).toHaveLength(120);
  });

  it('refuses what is not a small JPEG, without paying for anything', async () => {
    const wrongType = await send(jpeg(), 'image/heic');
    expect([wrongType.status, await wrongType.json()]).toEqual([415, { error: 'bad-type' }]);
    const notJpeg = await send(new Uint8Array([1, 2, 3, 4]));
    expect(notJpeg.status).toBe(415);
    const big = await send(jpeg(1_500_001));
    expect([big.status, await big.json()]).toEqual([413, { error: 'too-large' }]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says unreadable when there are no items, and ai-off without a key', async () => {
    fetchMock.mockResolvedValue(says([]));
    const none = await send(jpeg());
    expect([none.status, await none.json()]).toEqual([422, { error: 'unreadable' }]);
    const off = await send(jpeg(), 'image/jpeg', testEnv());
    expect([off.status, await off.json()]).toEqual([503, { error: 'ai-off' }]);
  });
});
