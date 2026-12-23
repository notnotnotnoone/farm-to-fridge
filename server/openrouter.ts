import type { z } from 'zod';
import type { Env } from './env.ts';
import { ApiError, withBudget } from './limits.ts';

export type Ask<T> = { model: string; messages: unknown[]; schema: z.ZodType<T>; reserveMicros: number; timeoutMs: number };

// One paid call, inside the daily cap. The model's reply is data and must fit the schema.
export async function askJson<T>(env: Env, opts: Ask<T>): Promise<T> {
  const content = await withBudget(env, opts.reserveMicros, async () => {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        reasoning: { effort: env.REASONING_EFFORT },
        response_format: { type: 'json_object' },
        usage: { include: true },
      }),
      signal: AbortSignal.timeout(opts.timeoutMs),
    }).catch((err: Error) => {
      console.error('AI call failed:', opts.model, err.message);
      throw err;
    });
    if (!res.ok) {
      console.error('AI call refused:', opts.model, res.status);
      throw new ApiError(503, 'ai-off');
    }
    const body = (await res.json()) as { choices?: { message?: { content?: unknown } }[]; usage?: { cost?: unknown } };
    const cost = body.usage?.cost;
    return {
      value: body.choices?.[0]?.message?.content,
      micros: typeof cost === 'number' && cost >= 0 ? Math.ceil(cost * 1_000_000) : opts.reserveMicros,
    };
  });
  try {
    return opts.schema.parse(JSON.parse(String(content)));
  } catch {
    console.error('AI reply did not fit the expected shape:', opts.model);
    throw new ApiError(503, 'ai-off');
  }
}
