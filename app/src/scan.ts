import type { BasketItem } from '../../shared/types.ts';
import type { ProductReply } from '../../server/products.ts';

// The camera reads the same barcode many times a second. A code passes once, then
// again only after it has been out of view for the cooldown.
export function createScanGate(cooldownMs = 4000) {
  const seen = new Map<string, number>();
  return (code: string, now: number): boolean => {
    const last = seen.get(code);
    seen.set(code, now);
    return last === undefined || now - last >= cooldownMs;
  };
}

export function itemFromProduct(reply: ProductReply): Omit<BasketItem, 'key'> | null {
  if (reply.status === 'found') {
    const { foodId, name, brand, grams, gramsFrom, nutriScore } = reply;
    return { foodId, name, brand, grams, gramsFrom, local: false, nutriScore };
  }
  if (reply.status === 'no-match') {
    return { foodId: null, name: reply.name, brand: reply.brand, grams: 0, gramsFrom: 'typical', local: false };
  }
  return null;
}
