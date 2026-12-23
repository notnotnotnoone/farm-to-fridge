import app from '../server/app.ts';
import { loadEnv } from '../server/env.ts';

const env = loadEnv();
const handle = (request: Request) => app.fetch(request, env);

export const GET = handle;
export const POST = handle;
