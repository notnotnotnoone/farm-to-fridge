import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { serve } from '@hono/node-server';
import app from './app.ts';
import { loadEnv } from './env.ts';

const env = loadEnv();
const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.webp': 'image/webp',
};

// Serves the built app beside the API, the way Vercel does.
async function file(path: string): Promise<Response> {
  const safe = normalize(path === '/' ? '/index.html' : path);
  try {
    const body = await readFile(join('dist', safe));
    return new Response(new Uint8Array(body), { headers: { 'Content-Type': TYPES[extname(safe)] ?? 'application/octet-stream' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

serve(
  {
    fetch: (request) => {
      const { pathname } = new URL(request.url);
      return pathname.startsWith('/api/') ? app.fetch(request, env) : file(pathname);
    },
    hostname: '127.0.0.1',
    port: 8787,
  },
  ({ port }) => console.log(`App and API on http://127.0.0.1:${port}`),
);
