import type { Env } from './env.ts';

export class ApiError extends Error {
  status: 400 | 404 | 413 | 415 | 422 | 429 | 503;
  code: string;

  constructor(status: 400 | 404 | 413 | 415 | 422 | 429 | 503, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

// One visitor may make 15 paid-call requests a minute. The address is only part
// of a counter that expires after two minutes.
export async function checkVisitor(env: Env, request: Request): Promise<void> {
  const ip = request.headers.get('x-real-ip') ?? 'unknown';
  let count: number;
  try {
    count = await env.store.incrBy(`visit:${ip}:${Math.floor(Date.now() / 60_000)}`, 1, 120);
  } catch {
    return; // With the database down, paid calls stop in withBudget.
  }
  if (count > 15) throw new ApiError(429, 'slow-down');
}

function capMicros(env: Env): number {
  const usd = Number(env.DAILY_CAP_USD);
  return Number.isFinite(usd) && usd > 0 ? Math.round(usd * 1_000_000) : 0;
}

const DAY_KEY_SECONDS = 40 * 24 * 60 * 60;

// Reserves `reserveMicros` of today's budget with one atomic add, runs the call,
// then settles the day's total to the actual cost. If the call throws, the
// reservation stays because it may have been billed.
export async function withBudget<T>(
  env: Env,
  reserveMicros: number,
  run: () => Promise<{ value: T; micros: number }>,
): Promise<T> {
  const key = `spend:${new Date().toISOString().slice(0, 10)}`;
  const total = await env.store.incrBy(key, reserveMicros, DAY_KEY_SECONDS);
  if (total > capMicros(env)) {
    await env.store.incrBy(key, -reserveMicros, DAY_KEY_SECONDS);
    throw new ApiError(429, 'daily-cap');
  }

  const { value, micros } = await run();
  try {
    await env.store.incrBy(key, micros - reserveMicros, DAY_KEY_SECONDS);
  } catch {
    // The reservation stays; the caller still gets the value.
  }
  return value;
}
