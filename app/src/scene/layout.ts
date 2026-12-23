import { STAGES, type PerStage, type Stage } from '../../../shared/types.ts';

export type StageLand = { stage: Stage; x: number; z: number; side: number };
export type Plot = { key: string; x: number; z: number; w: number; d: number };

export const sideFor = (kg: number, totalKg: number) =>
  kg <= 0 ? 0 : Math.max(0.62, Math.sqrt(113 / totalKg) * Math.sqrt(kg));

// Turns "across, down the screen" into ground coordinates for the tilted camera.
export const toGround = (across: number, down: number): [number, number] => [
  across * 0.857 + down * 0.515,
  -across * 0.515 + down * 0.857,
];

// Farm first, then each later stage further down, zigzagging until it touches nothing.
export function trailLayout(stages: PerStage): StageLand[] {
  const total = STAGES.reduce((a, s) => a + stages[s], 0);
  const farm = sideFor(stages.farm, total) || 0.62;
  const lands: StageLand[] = [{ stage: 'farm', x: 0, z: 0, side: farm }];
  let way = -1;
  let down = farm * 0.55;
  for (const stage of STAGES.slice(1)) {
    const side = sideFor(stages[stage], total);
    if (!side) continue;
    const across = way * Math.max(1.3, (farm > 7 ? 4.6 : 4.1) - side * 0.36);
    down += 1.5;
    let [x, z] = toGround(across, down);
    const clear = () =>
      lands.every((l) => Math.max(Math.abs(x - l.x), Math.abs(z - l.z)) >= (l.side + side) / 2 + (l.stage === 'farm' ? 1.5 : 2.1));
    for (let tries = 0; tries < 300 && !clear(); tries++) [x, z] = toGround(across, (down += 0.15));
    lands.push({ stage, x, z, side });
    way *= -1;
    down += side * 0.3 + 0.6;
  }
  return lands;
}

const WIDTH = 10.4;

// Rows of plots filling a square tray: each plot's area is in proportion to its kg.
export function basketLayout(items: { key: string; kg: number }[]): Plot[] {
  const shown = items.filter((i) => i.kg > 0);
  const total = shown.reduce((a, i) => a + i.kg, 0);
  const perRow = Math.ceil(Math.sqrt(shown.length));
  const plots: Plot[] = [];
  let z = -WIDTH / 2;
  for (let start = 0; start < shown.length; start += perRow) {
    const row = shown.slice(start, start + perRow);
    const sum = row.reduce((a, i) => a + i.kg, 0);
    const d = (WIDTH * sum) / total;
    let x = -WIDTH / 2;
    for (const item of row) {
      const w = (WIDTH * item.kg) / sum;
      plots.push({ key: item.key, x, z, w, d });
      x += w;
    }
    z += d;
  }
  return plots;
}
