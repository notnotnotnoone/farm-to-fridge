// Rules for cleaning Open Food Facts fields, shared by the data build script and the Worker.

export function cleanGrams(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (value === '') return null;
  const grams = Number(value);
  return grams >= 1 && grams <= 50_000 ? grams : null;
}

const VOLUME_UNIT = /(?:^|[\d\s])(?:ml|cl|dl|l|lt|litres?|liters?|fl\.?\s*oz|fluid\s+ounces?|gal|gallons?|pints?|pt|quarts?|qt)\b/i;
const FROZEN_DESSERT = /(?:^|[:-])(?:ice-creams?|gelatos?|sorbets?|frozen-yogh?urts?|frozen-desserts?)(?:-|$)/;

// Open Food Facts turns "1 L" into 1000, as if a millilitre weighed a gram. That is wrong for ice cream.
// The weight of the product in grams, or null if it is missing or out of range.
export function listedGrams(productQuantity: unknown, quantity: unknown, categoryTags: string[]): number | null {
  const grams = cleanGrams(productQuantity);
  if (grams === null) return null;
  const byVolume = typeof quantity === 'string' && VOLUME_UNIT.test(quantity);
  if (byVolume && categoryTags.some((tag) => FROZEN_DESSERT.test(tag))) {
    // Ice cream must weigh at least 4.5 lb per US gallon (21 CFR 135.110), 0.54 kg per litre.
    return cleanGrams(Math.round(grams * 0.54));
  }
  return grams;
}

export function cleanNutriScore(value: unknown): 'a' | 'b' | 'c' | 'd' | 'e' | null {
  return typeof value === 'string' && /^[a-e]$/.test(value) ? (value as 'a') : null;
}

export function firstBrand(brands: unknown): string | null {
  return typeof brands === 'string' ? brands.split(',')[0]!.trim() || null : null;
}

// The most specific English category tag, without its "en:" prefix.
export function lastEnglishCategory(tags: string[]): string | null {
  return tags.filter((tag) => tag.startsWith('en:')).at(-1)?.slice(3) || null;
}
