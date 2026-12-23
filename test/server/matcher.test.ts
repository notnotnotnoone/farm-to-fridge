import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../server/app.ts';
import { foodMatcher } from '../../server/matcher.ts';
import { testEnv, testStore } from './helpers.ts';

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const says = (content: string, cost?: number) =>
  Response.json({ choices: [{ message: { content } }], usage: cost === undefined ? {} : { cost } });
const query = { name: 'Kraft Smooth PB', brand: 'Kraft', category: 'peanut-butters' };
let db = testStore();
const env = (extra = {}) => testEnv({ store: db.store, OPENROUTER_API_KEY: 'k', ...extra });
beforeEach(() => void (db = testStore()));
const spent = async () => Number(await db.store.get(`spend:${new Date().toISOString().slice(0, 10)}`));
const post = (e = env()) => app.request('/api/match', { method: 'POST', body: JSON.stringify({ name: 'mystery goo' }) }, e);

describe('foodMatcher', () => {
  it('is off without a key', () => expect(foodMatcher(testEnv())).toBeNull());

  it('turns the answer into a food id, sending the model, effort and every food name', async () => {
    fetchMock.mockResolvedValue(says('{"food":"peanut butter","closest":false}', 0.0004));
    expect(await foodMatcher(env())!(query)).toEqual({ foodId: 'peanut-butter', closest: false });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe('https://openrouter.ai/api/v1/chat/completions');
    const body = JSON.parse(String(init!.body));
    expect(body).toMatchObject({ model: 'm', reasoning: { effort: 'medium' } });
    expect(body.messages[0].content).toContain('chocolate hazelnut spread');
    expect(JSON.parse(body.messages[1].content)).toEqual(query);
    expect(await spent()).toBe(400);
  });

  it('answers none as no food', async () => {
    fetchMock.mockResolvedValue(says('{"food":"none"}'));
    expect(await foodMatcher(env())!(query)).toEqual({ foodId: null, closest: false });
    expect(await spent()).toBe(5000); // no cost in the reply: the reservation stays
  });

  it('gives no match and caches nothing for an unlisted food, bad text or a server error', async () => {
    for (const reply of [says('{"food":"unicorn steak"}'), says('sorry, no'), new Response('down', { status: 500 })]) {
      fetchMock.mockResolvedValueOnce(reply);
      const res = await post();
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: 'ai-off' });
    }
    expect(db.matches()).toEqual([]);
  });

  it('makes no outside request once the cap is zero', async () => {
    expect((await post(env({ DAILY_CAP_USD: '0' }))).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
