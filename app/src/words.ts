import type { Food } from '../../shared/types.ts';

const MILK_KG_PER_LITRE = 1.03;
const trim = (n: number) => String(Number(n.toFixed(n < 10 ? 2 : 1)));

// "400 g", "1 kg", "2 L" of milk or "12 eggs", the way the package says it.
export function sizeText(grams: number, food?: Food): string {
  if (food?.id === 'eggs') return plural(Math.round(grams / 50) || 1, 'egg');
  if (food?.swapGroup === 'milks' && grams >= 500) return `${trim(Math.round((grams / 1000 / MILK_KG_PER_LITRE) * 20) / 20)} L`;
  return grams >= 1000 ? `${trim(grams / 1000)} kg` : `${Math.round(grams)} g`;
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
export const countWord = (n: number) => WORDS[n] ?? String(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
// "sandwich-cheese" is how a swap group is filed; this is how it reads.
export const groupName = (id: string) => id.replaceAll('-', ' ');

// Up to `n` of a sorted list, spread from first to last, always keeping the one at `keep`.
export function pickSpread<T>(list: T[], n: number, keep: number): T[] {
  if (list.length <= n) return list;
  const at = Array.from({ length: n }, (_, i) => Math.round((i * (list.length - 1)) / (n - 1)));
  if (!at.includes(keep)) {
    const inner = at.slice(1, -1);
    const near = inner.reduce((a, b) => (Math.abs(b - keep) < Math.abs(a - keep) ? b : a));
    at[at.indexOf(near)] = keep;
  }
  return at.sort((a, b) => a - b).map((i) => list[i]!);
}
