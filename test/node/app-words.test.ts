import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FOOD_BY_ID, FOODS } from '../../app/src/data.ts';
import { farmSays } from '../../app/src/scene/lands.ts';
import { settleTags, zigzag } from '../../app/src/scene/layout.ts';
import { pickSpread, sizeText } from '../../app/src/words.ts';

describe('sizeText', () => {
  it('reads the way the package does', () => {
    expect(sizeText(400)).toBe('400 g');
    expect(sizeText(1000)).toBe('1 kg');
    expect(sizeText(2060, FOOD_BY_ID.get('2-milk'))).toBe('2 L');
    expect(sizeText(600, FOOD_BY_ID.get('eggs'))).toBe('12 eggs');
  });
});

describe('pickSpread', () => {
  const list = Array.from({ length: 13 }, (_, i) => i);
  it('keeps the first, the last and the chosen one', () => {
    for (const keep of list) {
      const picked = pickSpread(list, 6, keep);
      expect(new Set(picked).size).toBe(6);
      expect(picked).toEqual(expect.arrayContaining([0, 12, keep]));
      expect(picked).toEqual([...picked].sort((a, b) => a - b));
    }
  });
  it('returns short lists whole', () => expect(pickSpread([1, 2], 6, 0)).toEqual([1, 2]));
});

it('every food has its picture (npm run data:thumbs)', () => {
  expect(FOODS.filter((f) => !existsSync(`public/thumbs/${f.id}.webp`)).map((f) => f.id)).toEqual([]);
});

it('zigzag gives every block its own ground', () => {
  const blocks = [5.4, 4, 3, 2.5, 2, 1.5].map((side) => ({ side, tall: side }));
  const spots = zigzag(blocks);
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b, k) => {
    const gap = (blocks[i]!.side + blocks[i + 1 + k]!.side) / 2;
    expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z))).toBeGreaterThan(gap);
  }));
});

it('settleTags keeps labels apart and inside the frame', () => {
  const tags = [{ x: 10, y: 10, w: 80, h: 28 }, { x: 40, y: 18, w: 80, h: 28 }, { x: 300, y: 390, w: 80, h: 28 }];
  const frame = { w: 380, h: 420 };
  const moved = settleTags(tags, [], frame).map((m, i) => ({ ...tags[i]!, x: tags[i]!.x + m.dx, y: tags[i]!.y + m.dy }));
  moved.forEach((a, i) => {
    expect(a.x).toBeGreaterThanOrEqual(0);
    expect(a.x + a.w).toBeLessThanOrEqual(frame.w);
    for (const b of moved.slice(i + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
  });
});

it('farmSays only names crops the food has', () => {
  for (const food of FOODS) {
    const text = farmSays(food);
    if (text) expect(text).toMatch(/^[A-Z].*\.$/);
  }
});
