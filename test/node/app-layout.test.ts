import { describe, expect, it } from 'vitest';
import { basketLayout, sideFor, trailLayout } from '../../app/src/scene/layout.ts';

const stages = { farm: 14.4, factory: 1.4, packaging: 2.1, transport: 1.9, store: 0, home: 0.5 };

describe('trail layout', () => {
  it('sizes by emissions, with a smallest size and nothing for zero', () => {
    expect(sideFor(0, 10)).toBe(0);
    expect(sideFor(0.001, 10)).toBe(0.62);
    expect(sideFor(9, 20) / sideFor(4, 20)).toBeCloseTo(1.5);
  });

  it('skips stages with no emissions and never overlaps two lands', () => {
    const lands = trailLayout(stages);
    expect(lands.map((l) => l.stage)).toEqual(['farm', 'factory', 'packaging', 'transport', 'home']);
    for (const a of lands) for (const b of lands) {
      if (a === b) continue;
      expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z))).toBeGreaterThanOrEqual((a.side + b.side) / 2);
    }
  });
});

describe('basket layout', () => {
  it('gives plots area in proportion to kg, none overlapping', () => {
    const items = [4.1, 3.6, 2.8, 2.6, 0.9].map((kg, i) => ({ key: String(i), kg }));
    const plots = basketLayout(items);
    expect(plots).toHaveLength(5);
    const area = (p: { w: number; d: number }) => p.w * p.d;
    for (const [i, p] of plots.entries()) expect(area(p) / area(plots[0]!)).toBeCloseTo(items[i]!.kg / 4.1);
    for (const a of plots) for (const b of plots) {
      if (a === b) continue;
      const apart = a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.z + a.d <= b.z + 1e-6 || b.z + b.d <= a.z + 1e-6;
      expect(apart).toBe(true);
    }
  });

  it('is empty for nothing to show', () => {
    expect(basketLayout([])).toEqual([]);
    expect(basketLayout([{ key: 'a', kg: 0 }])).toEqual([]);
  });
});
