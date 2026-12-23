import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import app from '../../server/app.ts';
import { askJson } from '../../server/openrouter.ts';
import { testEnv } from './helpers.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const spy = () => vi.spyOn(console, 'error').mockImplementation(() => {});
const ask = () =>
  askJson(testEnv(), { model: 'm', messages: ['SECRET-INPUT'], schema: z.object({ a: z.string() }), reserveMicros: 1, timeoutMs: 1000 });

describe('error logging', () => {
  it('logs an unexpected server error with its route', async () => {
    const log = spy();
    const env = testEnv({ readData: async () => { throw new Error('disk gone'); } });
    const res = await app.fetch(new Request('http://x/api/brand', { method: 'POST', body: '{"name":"Kraft"}' }), env);
    expect(res.status).toBe(500);
    const line = log.mock.calls.flat().join(' ');
    expect(line).toContain('/api/brand');
    expect(line).toContain('disk gone');
    expect(line).not.toContain('Kraft');
  });

  it('does not log an expected refusal', async () => {
    const log = spy();
    await app.fetch(new Request('http://x/api/meals', { method: 'POST', body: '{}' }), testEnv());
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ['a refused call', async () => new Response('no credit', { status: 402 }), '402'],
    ['an unreachable service', async () => { throw new TypeError('fetch failed'); }, 'fetch failed'],
    ['a reply that does not fit', async () => Response.json({ choices: [{ message: { content: 'SECRET-REPLY' } }] }), 'did not fit'],
  ])('logs %s from the AI service without its contents', async (_, fetcher, expected) => {
    const log = spy();
    vi.stubGlobal('fetch', fetcher);
    await expect(ask()).rejects.toThrow();
    const line = log.mock.calls.flat().join(' ');
    expect(line).toContain(expected);
    expect(line).not.toContain('SECRET');
  });
});
