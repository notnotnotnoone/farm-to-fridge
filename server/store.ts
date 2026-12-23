import { Redis } from '@upstash/redis';

// The shared match cache and the two counters (daily spend, visits).
export interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  incrBy(key: string, n: number, ttlSeconds: number): Promise<number>;
}

export function memoryStore(map = new Map<string, string>()): Store {
  const ends = new Map<string, number>();
  const read = (key: string) => {
    if ((ends.get(key) ?? Infinity) <= Date.now()) {
      map.delete(key);
      ends.delete(key);
    }
    return map.get(key) ?? null;
  };
  return {
    get: async (key) => read(key),
    set: async (key, value) => void map.set(key, value),
    incrBy: async (key, n, ttlSeconds) => {
      const before = read(key);
      if (before === null) ends.set(key, Date.now() + ttlSeconds * 1000);
      const total = Number(before ?? 0) + n;
      map.set(key, String(total));
      return total;
    },
  };
}

export function redisStore(url: string, token: string): Store {
  // Values are our own JSON strings, so the client must not parse them.
  const redis = new Redis({ url, token, automaticDeserialization: false });
  return {
    get: (key) => redis.get<string>(key),
    set: async (key, value) => void (await redis.set(key, value)),
    incrBy: async (key, n, ttlSeconds) => {
      const [total] = await redis.multi().incrby(key, n).expire(key, ttlSeconds, 'NX').exec<[number, number]>();
      return total;
    },
  };
}
