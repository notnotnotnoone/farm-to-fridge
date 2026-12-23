import { toId } from './names.ts';
import type { BasketItem } from './types.ts';

export interface ReceiptLine {
  raw: string;
  name: string;
  brand: string | null;
  foodId: string | null;
  grams: number;
  gramsFrom: 'receipt' | 'typical';
  closest: boolean;
  unsure: boolean;
  price: number | null;
}

// A scanned item stands for one receipt line of the same food: the line with the
// same brand first, then the closest weight. Every other line is added.
export function mergeReceipt(
  basket: BasketItem[],
  lines: ReceiptLine[],
): { added: ReceiptLine[]; already: ReceiptLine[] } {
  const matched = new Set<ReceiptLine>();
  for (const item of basket) {
    if (item.foodId === null) continue;
    let best: ReceiptLine | undefined;
    let bestSameBrand = false;
    let bestGap = Infinity;
    for (const line of lines) {
      if (line.foodId !== item.foodId || matched.has(line)) continue;
      const sameBrand = item.brand !== null && line.brand !== null && toId(line.brand) === toId(item.brand);
      const gap = Math.abs(line.grams - item.grams);
      if (best === undefined || (sameBrand && !bestSameBrand) || (sameBrand === bestSameBrand && gap < bestGap)) {
        best = line;
        bestSameBrand = sameBrand;
        bestGap = gap;
      }
    }
    if (best) matched.add(best);
  }
  return {
    added: lines.filter((l) => !matched.has(l)),
    already: lines.filter((l) => matched.has(l)),
  };
}
