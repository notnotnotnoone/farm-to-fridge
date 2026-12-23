import { Hono, type ErrorHandler } from 'hono';
import { ApiError } from './limits.ts';

const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => c.json({ ok: true }));

app.notFound((c) => c.json({ error: 'not-found' }, 404));

export const handleError: ErrorHandler = (err, c) => {
  if (err instanceof ApiError) return c.json({ error: err.code }, err.status);
  return c.json({ error: 'server' }, 500);
};

app.onError(handleError);

export default app;
