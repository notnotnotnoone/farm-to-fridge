import { env, exports } from 'cloudflare:workers';
import { Hono } from 'hono';
import { beforeEach, describe, expect, it } from 'vitest';
import { handleError } from '../../worker/index.ts';
import { ApiError, checkVisitor, withBudget } from '../../worker/limits.ts';

const today = () => new Date().toISOString().slice(0, 10);
const spent = async () =>
  (await env.DB.prepare('SELECT micros FROM spend WHERE day = ?1').bind(today()).first<{ micros: number }>())?.micros;

beforeEach(async () => {
  await env.DB.exec('DELETE FROM spend');
});

describe('routes', () => {
  it('answers health', async () => {
    const res = await exports.default.fetch('http://a/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('returns 404 for an unknown api path', async () => {
    const res = await exports.default.fetch('http://a/api/nope');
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
    await env.DB.prepare('INSERT INTO spend(day, micros) VALUES (?1, 1950000)').bind(today()).run();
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

  it('returns the value and keeps the reservation when the settling update fails', async () => {
    let settled = 0;
    const failing = {
      ...env,
      DB: {
        prepare: (sql: string) => {
          if (!sql.startsWith('UPDATE')) return env.DB.prepare(sql);
          settled++;
          return {
            bind: () => ({
              run: async () => {
                throw new Error('db down');
              },
            }),
          };
        },
      },
    } as unknown as Env;
    const value = await withBudget(failing, 100_000, async () => ({ value: 'ok', micros: 30_000 }));
    expect(value).toBe('ok');
    expect(settled).toBe(1);
    expect(await spent()).toBe(100_000);
  });

  it('treats a missing or bad cap as zero', async () => {
    for (const DAILY_CAP_USD of [undefined, 'abc']) {
      let called = false;
      const err = await withBudget({ ...env, DAILY_CAP_USD } as unknown as Env, 1, async () => {
        called = true;
        return { value: 1, micros: 1 };
      }).catch((e) => e);
      expect(err.code).toBe('daily-cap');
      expect(called).toBe(false);
    }
  });
});

describe('checkVisitor', () => {
  const req = (ip: string) => new Request('http://a/', { headers: { 'CF-Connecting-IP': ip } });

  it('blocks the 16th call from one address and spares another', async () => {
    for (let i = 0; i < 15; i++) await checkVisitor(env, req('10.1.0.1'));
    const err = await checkVisitor(env, req('10.1.0.1')).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(429);
    expect(err.code).toBe('slow-down');
    await expect(checkVisitor(env, req('10.1.0.2'))).resolves.toBeUndefined();
  });
});
