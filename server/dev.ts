import { serve } from '@hono/node-server';
import app from './app.ts';
import { loadEnv } from './env.ts';

const env = loadEnv();
serve({ fetch: (request) => app.fetch(request, env), hostname: '127.0.0.1', port: 8787 }, ({ port }) =>
  console.log(`API on http://127.0.0.1:${port}`),
);
