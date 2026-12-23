import { readFile } from 'node:fs/promises';
import type { Env } from '../../server/env.ts';
import { memoryStore, type Store } from '../../server/store.ts';

export const readPublic = (path: string) => readFile(`public/data/${path}`, 'utf8').catch(() => null);

export function testStore() {
  const map = new Map<string, string>();
  const base = memoryStore(map);
  const visits = { n: 0 };
  const store: Store = {
    ...base,
    incrBy: (key, n, ttl) => {
      if (key.startsWith('visit:')) visits.n++;
      return base.incrBy(key, n, ttl);
    },
  };
  return { map, store, visits, matches: () => [...map.keys()].filter((k) => k.startsWith('match:')) };
}

export function testEnv(overrides: Partial<Env> = {}): Env {
  return {
    store: memoryStore(), readData: readPublic, DAILY_CAP_USD: '2', OFF_USER_AGENT: 'test-agent',
    MATCH_MODEL: 'm', RECEIPT_MODEL: 'r', MEAL_MODEL: 'e', REASONING_EFFORT: 'medium', ...overrides,
  };
}

// A visitor who is already over the limit.
export const refusing = (store: Store): Store => ({
  ...store,
  incrBy: (key, n, ttl) => (key.startsWith('visit:') ? Promise.resolve(16) : store.incrBy(key, n, ttl)),
});
