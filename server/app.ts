import { Hono, type ErrorHandler } from 'hono';
import { z } from 'zod';
import type { Env } from './env.ts';
import { ApiError } from './limits.ts';
import { lookupBrand } from './brands.ts';
import { foodMatcher } from './matcher.ts';
import { suggestMeal } from './meals.ts';
import { readReceipt } from './receipt.ts';
import { isBarcodeFormat, lookupProduct, matchName } from './products.ts';

const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => c.json({ ok: true }));

const productBody = z.object({ code: z.string().max(20), format: z.string().optional() });

// The barcode is in the body, not the address: hosting logs record addresses.
app.post('/api/product', async (c) => {
  const body = productBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success) throw new ApiError(400, 'bad-barcode');
  const { code, format } = body.data;
  if (format !== undefined && !isBarcodeFormat(format)) throw new ApiError(400, 'bad-barcode');
  return c.json(await lookupProduct(c.env, c.req.raw, code, format, foodMatcher(c.env)));
});

// In the body for the same reason as the barcode: the brand comes from what a person bought.
app.post('/api/brand', async (c) => {
  const body = z.object({ name: z.string() }).safeParse(await c.req.json().catch(() => null));
  return c.json(await lookupBrand(c.env, body.data?.name));
});

const matchBody = z.object({ name: z.string().min(1).max(120) });

app.post('/api/match', async (c) => {
  const body = matchBody.safeParse(await c.req.json().catch(() => null));
  if (!body.success || !body.data.name.trim()) throw new ApiError(400, 'bad-request');
  return c.json(await matchName(c.env, c.req.raw, body.data.name, foodMatcher(c.env)));
});

app.post('/api/receipt', async (c) => c.json(await readReceipt(c.env, c.req.raw)));

app.post('/api/meals', async (c) => c.json(await suggestMeal(c.env, c.req.raw)));

app.notFound((c) => c.json({ error: 'not-found' }, 404));

export const handleError: ErrorHandler = (err, c) => {
  if (err instanceof ApiError) return c.json({ error: err.code }, err.status);
  console.error(c.req.method, c.req.path, err.stack ?? err.message);
  return c.json({ error: 'server' }, 500);
};

app.onError(handleError);

export default app;
