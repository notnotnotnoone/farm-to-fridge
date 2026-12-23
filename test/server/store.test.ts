import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../../server/env.ts';
import { memoryStore } from '../../server/store.ts';

afterEach(() => vi.useRealTimers());

describe('memoryStore', () => {
  it('counts, and starts again once the time is up', async () => {
    vi.useFakeTimers();
    const store = memoryStore();
    expect(await store.incrBy('a', 5, 60)).toBe(5);
    expect(await store.incrBy('a', -2, 60)).toBe(3);
    vi.advanceTimersByTime(61_000);
    expect(await store.incrBy('a', 1, 60)).toBe(1);
  });

  it('keeps a value', async () => {
    const store = memoryStore();
    expect(await store.get('k')).toBeNull();
    await store.set('k', 'v');
    expect(await store.get('k')).toBe('v');
  });
});

describe('loadEnv', () => {
  it('has the chosen model, effort and cap', () => {
    const env = loadEnv({});
    expect([env.MATCH_MODEL, env.RECEIPT_MODEL, env.MEAL_MODEL, env.REASONING_EFFORT, env.DAILY_CAP_USD])
      .toEqual(['openai/gpt-6-luna', 'openai/gpt-6-luna', 'openai/gpt-6-luna', 'medium', '2']);
  });

  it('keeps AI off in production until there is a database to hold the cap', () => {
    const vars = { VERCEL_ENV: 'production', OPENROUTER_API_KEY: 'k' };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(loadEnv(vars).OPENROUTER_API_KEY).toBeUndefined();
    expect(loadEnv({ ...vars, KV_REST_API_URL: 'https://x.upstash.io', KV_REST_API_TOKEN: 't' }).OPENROUTER_API_KEY).toBe('k');
    expect(loadEnv({ OPENROUTER_API_KEY: 'k' }).OPENROUTER_API_KEY).toBe('k');
  });
});
