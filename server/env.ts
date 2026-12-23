import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { memoryStore, redisStore, type Store } from './store.ts';

export type Env = {
  store: Store;
  readData(path: string): Promise<string | null>;
  DAILY_CAP_USD: string;
  OFF_USER_AGENT: string;
  OPENROUTER_API_KEY?: string;
  MATCH_MODEL: string;
  RECEIPT_MODEL: string;
  MEAL_MODEL: string;
  REASONING_EFFORT: string;
};

const MODEL = 'openai/gpt-6-luna';

export function loadEnv(vars: Record<string, string | undefined> = process.env): Env {
  const url = vars.KV_REST_API_URL ?? vars.UPSTASH_REDIS_REST_URL;
  const token = vars.KV_REST_API_TOKEN ?? vars.UPSTASH_REDIS_REST_TOKEN;
  // Memory forgets the spending cap between instances, so production without Redis runs with AI off.
  const uncapped = vars.VERCEL_ENV === 'production' && !(url && token);
  if (uncapped) console.error('No Redis variables: AI is off.');
  return {
    store: url && token ? redisStore(url, token) : memoryStore(),
    readData: (path) => readFile(join(process.cwd(), 'public/data', path), 'utf8').catch(() => null),
    DAILY_CAP_USD: vars.DAILY_CAP_USD ?? '2',
    OFF_USER_AGENT: vars.OFF_USER_AGENT ?? 'grocery-emissions-app/0.1',
    OPENROUTER_API_KEY: uncapped ? undefined : vars.OPENROUTER_API_KEY,
    MATCH_MODEL: vars.MATCH_MODEL ?? MODEL,
    RECEIPT_MODEL: vars.RECEIPT_MODEL ?? MODEL,
    MEAL_MODEL: vars.MEAL_MODEL ?? MODEL,
    REASONING_EFFORT: vars.REASONING_EFFORT ?? 'medium',
  };
}
