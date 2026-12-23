import type { BrandReply } from '../../server/brands.ts';
import type { ReceiptLine } from '../../shared/receipt.ts';
import type { Meal } from '../../server/meals.ts';
import type { ProductReply } from '../../server/products.ts';

export class ApiFailure extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, signal: AbortSignal.timeout(75_000) });
  } catch {
    throw new ApiFailure('offline');
  }
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  if (!res.ok || !body) throw new ApiFailure(typeof body?.error === 'string' ? body.error : 'server');
  return body as T;
}

const post = <T>(path: string, value: unknown) =>
  call<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });

export const getProduct = (code: string, format?: string) => post<ProductReply>('/api/product', { code, format });
export const getBrand = (name: string) => call<BrandReply>(`/api/brand?name=${encodeURIComponent(name)}`);
export const readReceipt = (photo: Blob) =>
  call<{ lines: ReceiptLine[] }>('/api/receipt', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: photo });
export const getMeal = (foods: string[]) => post<{ meal: Meal | null }>('/api/meals', { foods });
export const matchFood = (name: string) => post<{ foodId: string | null; closest: boolean }>('/api/match', { name });
