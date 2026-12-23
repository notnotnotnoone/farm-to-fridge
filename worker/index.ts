import { Hono, type ErrorHandler } from 'hono';
import { z } from 'zod';
import { ApiError } from './limits.ts';
import { lookupBrand } from './brands.ts';
import { isBarcodeFormat, lookupProduct, matchName } from './products.ts';

const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => c.json({ ok: true }));

app.get('/api/product/:code', async (c) => {
  const format = c.req.query('format');
  if (format !== undefined && !isBarcodeFormat(format)) throw new ApiError(400, 'bad-barcode');
  return c.json(await lookupProduct(c.env, c.req.raw, c.req.param('code'), format, null));
});

app.get('/api/brand', async (c) => c.json(await lookupBrand(c.env, c.req.query('name'))));

const matchBody = z.object({ name: z.string().min(1).max(120) });

app.post('/api/match', async (c) => {
  const body = matchBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success || !body.data.name.trim()) throw new ApiError(400, 'bad-request');
  return c.json(await matchName(c.env, c.req.raw, body.data.name, null));
});

app.notFound((c) => c.json({ error: 'not-found' }, 404));

export const handleError: ErrorHandler = (err, c) => {
  if (err instanceof ApiError) return c.json({ error: err.code }, err.status);
  return c.json({ error: 'server' }, 500);
};

app.onError(handleError);

export default app;
