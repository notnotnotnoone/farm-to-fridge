import { Hono } from 'hono';
import { beforeEach, describe, expect, it } from 'vitest';
import app, { handleError } from '../../server/app.ts';
import { ApiError, checkVisitor, withBudget } from '../../server/limits.ts';
import { testEnv, testStore } from './helpers.ts';

const today = () => new Date().toISOString().slice(0, 10);
let db = testStore();
let env = testEnv();
const spent = async () => {
  const raw = await db.store.get(`spend:${today()}`);
  return raw === null ? undefined : Number(raw);
};

beforeEach(() => {
  db = testStore();
  env = testEnv({ store: db.store });
});

describe('routes', () => {
  it('answers health', async () => {
    const res = await app.request('/api/health', {}, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('returns 404 for an unknown api path', async () => {
    const res = await app.request('/api/nope', {}, env);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not-found' });
  });
});

describe('errors', () => {
  it('hides the message of an unexpected error', async () => {
    const boom = new Hono();
    boom.onError(handleError);
    boom.get('/api/boom', () => {
      throw new Error('secret detail');
    });
    const res = await boom.request('/api/boom');
    expect(res.status).toBe(500);
    expect(await res.text()).toBe('{"error":"server"}');
  });
});

describe('withBudget', () => {
  it('returns the value and keeps the actual cost, not the reservation', async () => {
    const value = await withBudget(env, 100_000, async () => ({ value: 'ok', micros: 30_000 }));
    expect(value).toBe('ok');
    expect(await spent()).toBe(30_000);
  });

  it('refuses when the reservation would pass the cap', async () => {
    await db.store.set(`spend:${today()}`, '1950000');
    let called = false;
    const err = await withBudget(env, 100_000, async () => {
      called = true;
      return { value: 1, micros: 100_000 };
    }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(429);
    expect(err.code).toBe('daily-cap');
    expect(called).toBe(false);
    expect(await spent()).toBe(1_950_000);
  });

  it('lets exactly five of ten simultaneous 400000 calls run', async () => {
    let ran = 0;
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        withBudget(env, 400_000, async () => {
          ran++;
          return { value: 1, micros: 400_000 };
        }),
      ),
    );
    expect(ran).toBe(5);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(5);
    expect(await spent()).toBe(2_000_000);
  });

  it('keeps the reservation and passes the error through when run throws', async () => {
    await expect(
      withBudget(env, 100_000, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await spent()).toBe(100_000);
  });

  it('returns the value and keeps the reservation when settling fails', async () => {
    let settled = 0;
    const failing = testEnv({
      store: {
        ...db.store,
        incrBy: (key, n, ttl) => {
          if (n >= 0) return db.store.incrBy(key, n, ttl);
          settled++;
          return Promise.reject(new Error('db down'));
        },
      },
    });
    const value = await withBudget(failing, 100_000, async () => ({ value: 'ok', micros: 30_000 }));
    expect(value).toBe('ok');
    expect(settled).toBe(1);
    expect(await spent()).toBe(100_000);
  });

  it('gives the reservation back when it passes the cap', async () => {
    await db.store.set(`spend:${today()}`, '1950000');
    await withBudget(env, 100_000, async () => ({ value: 1, micros: 1 })).catch(() => {});
    expect(await spent()).toBe(1_950_000);
  });

  it('treats a missing or bad cap as zero', async () => {
    for (const DAILY_CAP_USD of [undefined, 'abc']) {
      let called = false;
      const err = await withBudget(testEnv({ DAILY_CAP_USD: DAILY_CAP_USD as string }), 1, async () => {
        called = true;
        return { value: 1, micros: 1 };
      }).catch((e) => e);
      expect(err.code).toBe('daily-cap');
      expect(called).toBe(false);
    }
  });
});

describe('checkVisitor', () => {
  const req = (ip: string) => new Request('http://a/', { headers: { 'x-real-ip': ip } });

  it('blocks the 16th call from one address and spares another', async () => {
    for (let i = 0; i < 15; i++) await checkVisitor(env, req('10.1.0.1'));
    const err = await checkVisitor(env, req('10.1.0.1')).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(429);
    expect(err.code).toBe('slow-down');
    await expect(checkVisitor(env, req('10.1.0.2'))).resolves.toBeUndefined();
  });

  it('lets people through when the database is down, since paid calls stop on their own', async () => {
    const down = testEnv({ store: { ...db.store, incrBy: () => Promise.reject(new Error('db down')) } });
    await expect(checkVisitor(down, req('10.1.0.3'))).resolves.toBeUndefined();
  });
});
