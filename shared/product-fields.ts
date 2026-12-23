// Rules for cleaning Open Food Facts fields, shared by the data build script and the Worker.

export function cleanGrams(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (value === '') return null;
  const grams = Number(value);
  return grams >= 1 && grams <= 50_000 ? grams : null;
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
