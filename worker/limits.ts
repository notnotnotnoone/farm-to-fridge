export class ApiError extends Error {
  status: 400 | 404 | 413 | 415 | 422 | 429 | 503;
  code: string;

  constructor(status: 400 | 404 | 413 | 415 | 422 | 429 | 503, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

// One visitor may make 15 paid-call requests a minute. The address is only a
// limiter key; nothing is stored or logged.
export async function checkVisitor(env: Env, request: Request): Promise<void> {
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const { success } = await env.AI_LIMIT.limit({ key });
  if (!success) throw new ApiError(429, 'slow-down');
}

function capMicros(env: Env): number {
  const usd = Number(env.DAILY_CAP_USD);
  return Number.isFinite(usd) && usd > 0 ? Math.round(usd * 1_000_000) : 0;
}

// Reserves `reserveMicros` of today's budget in one atomic statement, runs the
// call, then settles the day's total to the actual cost. If the call throws, the
// reservation stays because it may have been billed.
export async function withBudget<T>(
  env: Env,
  reserveMicros: number,
  run: () => Promise<{ value: T; micros: number }>,
): Promise<T> {
  const day = new Date().toISOString().slice(0, 10);
  const reserved = await env.DB.prepare(
    `INSERT INTO spend(day, micros) SELECT ?1, ?2 WHERE ?2 <= ?3
     ON CONFLICT(day) DO UPDATE SET micros = micros + excluded.micros WHERE spend.micros + excluded.micros <= ?3
     RETURNING micros`,
  )
    .bind(day, reserveMicros, capMicros(env))
    .first();
  if (!reserved) throw new ApiError(429, 'daily-cap');

  const { value, micros } = await run();
  try {
    await env.DB.prepare('UPDATE spend SET micros = micros + ?2 WHERE day = ?1')
      .bind(day, micros - reserveMicros)
      .run();
  } catch {
    // The reservation stays; the caller still gets the value.
  }
  return value;
}
