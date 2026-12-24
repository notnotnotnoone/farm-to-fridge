import * as T from 'three';
import type { Food } from '../../../shared/types.ts';
import { bands, Shape, shade } from './kit.ts';
import { build } from './models.js';

export const NAVY = '#111a72';
export const BARK = '#4a1d05';

// ---------- the farm ----------

export const tree = (fruit: string | null, leaf = NAVY) => {
  const s = new Shape().can(0.06, 0.09, 0.9, BARK, { p: [0, 0.45, 0] }, 10);
  for (const [x, y, z, r] of [[0, 1.15, 0, 0.42], [0.26, 0.95, 0.1, 0.3], [-0.25, 0.98, -0.08, 0.31], [0.02, 0.95, 0.28, 0.28]] as const)
    s.ball(r, leaf, { p: [x, y, z] });
  if (fruit) for (const [x, y, z] of [[0.16, 0.62, 0.12], [-0.14, 0.5, 0.12], [0.02, 0.74, 0.16]] as const)
    s.put(new T.SphereGeometry(0.095, 12, 10), fruit, { p: [x, y, z], s: [1, 1.6, 1] });
  return s;
};
export const orchardTree = (fruit: string) => {
  const s = tree(null);
  for (const [x, y, z] of [[0.3, 1.22, 0.26], [0.02, 1.42, 0.24], [-0.2, 1.12, 0.3], [0.36, 0.92, 0.32], [0.08, 1.02, 0.52], [-0.42, 1.02, 0.14]] as const)
    s.ball(0.095, fruit, { p: [x, y, z] }, 1);
  return s;
};
export const nutTree = () => {
  const s = new Shape().can(0.05, 0.07, 0.3, BARK, { p: [0, 0.16, 0] }, 10).ball(0.34, '#ffd23f', { p: [0, 0.52, 0] });
  for (const [x, y, z] of [[0.2, 0.62, 0.2], [-0.14, 0.5, 0.28], [0.05, 0.72, 0.24]] as const) s.ball(0.08, BARK, { p: [x, y, z] }, 1);
  return s;
};
export const cow = (coat: string, patch: string) => {
  const s = new Shape()
    .box(1, 0.5, 0.46, 0.14, coat, { p: [0, 0.62, 0] }).box(0.4, 0.36, 0.48, 0.1, patch, { p: [-0.1, 0.66, 0] })
    .box(0.34, 0.34, 0.32, 0.1, coat, { p: [0.62, 0.82, 0] }).box(0.14, 0.2, 0.28, 0.06, '#ffa3cb', { p: [0.8, 0.76, 0] });
  for (const x of [-0.36, 0.36]) for (const z of [-0.15, 0.15]) s.can(0.06, 0.05, 0.44, patch, { p: [x, 0.22, z] }, 8);
  return s;
};
export const hen = (coat = '#fff') => {
  const s = new Shape()
    .ball(0.26, coat, { p: [0, 0.36, 0], s: [1.2, 1, 0.9] }).ball(0.15, coat, { p: [0.27, 0.66, 0] })
    .box(0.14, 0.08, 0.08, 0.02, '#ffd23f', { p: [0.44, 0.64, 0] }).box(0.16, 0.12, 0.05, 0.02, '#ff4a1a', { p: [0.26, 0.83, 0] })
    .box(0.22, 0.26, 0.1, 0.04, coat, { p: [-0.32, 0.55, 0], r: [0, 0, 0.6] });
  for (const z of [-0.08, 0.08]) s.can(0.025, 0.025, 0.2, '#ffd23f', { p: [0, 0.1, z] }, 6);
  return s;
};
export const palm = () => {
  const s = new Shape().can(0.07, 0.12, 1.3, BARK, { p: [0, 0.65, 0] }, 10);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    s.box(0.9, 0.05, 0.26, 0.02, NAVY, { p: [Math.cos(a) * 0.42, 1.28, Math.sin(a) * 0.42], r: [0, -a, -0.35] });
  }
  for (const z of [-0.1, 0.1]) s.can(0.06, 0.06, 0.32, '#ffd23f', { p: [0.12, 1.02, z], r: [0, 0, 0.3] }, 10);
  return s;
};
export const stalk = () => new Shape().can(0.045, 0.05, 0.42, '#ffd23f', { p: [0, 0.21, 0] }, 7);
export const peanut = () => {
  const s = new Shape().ball(0.24, '#ffb03a', { p: [0, 0.2, 0] });
  for (const [x, z] of [[0.16, 0.2], [-0.12, 0.24]] as const) s.put(new T.CapsuleGeometry(0.055, 0.08, 3, 8), '#fff0cf', { p: [x, 0.09, z], r: [0, 0, 1.4] });
  return s;
};
export const bush = (leaf: string, top: string) =>
  new Shape().ball(0.25, leaf, { p: [0, 0.18, 0], s: [1, 0.85, 1] }).ball(0.15, top, { p: [0.03, 0.34, 0.05] }).ball(0.09, top, { p: [0.16, 0.24, 0.16] }, 1);
export const root = (colour: string) => {
  const s = new Shape().ball(0.19, colour, { p: [0, 0.09, 0], s: [1, 1.1, 1] });
  for (const [x, z, a, b] of [[0, 0, 0, 0], [0.07, 0.02, 0, -0.5], [-0.07, 0.03, 0.2, 0.5], [0, 0.07, 0.5, 0]] as const) s.box(0.05, 0.3, 0.05, 0.02, '#5fc04a', { p: [x, 0.4, z], r: [a, 0, b] });
  return s;
};
export const corn = () => {
  const s = new Shape().can(0.035, 0.045, 0.95, '#3fae49', { p: [0, 0.47, 0] }, 7).can(0.075, 0.09, 0.3, '#ffd23f', { p: [0.09, 0.6, 0.05], r: [0, 0, -0.3] }, 10);
  for (const a of [0.4, 2.5, 4.4]) s.box(0.46, 0.03, 0.1, 0.012, '#5fc04a', { p: [Math.cos(a) * 0.2, 0.42 + a * 0.05, Math.sin(a) * 0.2], r: [0, -a, 0.5] });
  return s;
};
export const riceTuft = () => {
  const s = new Shape();
  for (const [x, z, a, b] of [[0, 0, 0, 0], [0.06, 0.02, 0, -0.35], [-0.06, 0.02, 0, 0.35], [0, 0.06, 0.4, 0]] as const) s.box(0.04, 0.42, 0.04, 0.015, '#3fae49', { p: [x, 0.2, z], r: [a, 0, b] });
  return s.ball(0.06, '#ffd23f', { p: [0.09, 0.42, 0] }, 1).ball(0.05, '#ffd23f', { p: [-0.09, 0.4, 0.02] }, 1);
};
export const vine = (fruit: string) => {
  const s = new Shape();
  for (const x of [-0.42, 0.42]) s.box(0.06, 0.8, 0.06, 0.02, '#fff', { p: [x, 0.4, 0] });
  s.box(0.92, 0.34, 0.26, 0.12, NAVY, { p: [0, 0.66, 0] });
  for (const [x, y] of [[-0.26, 0.46], [0.02, 0.42], [0.28, 0.48]] as const) s.ball(0.1, fruit, { p: [x, y, 0.12] }, 1).ball(0.07, fruit, { p: [x + 0.02, y - 0.12, 0.13] }, 1);
  return s;
};
export const coop = () => {
  const s = new Shape().box(1.5, 0.85, 1.1, 0.05, '#fff', { p: [0, 0.42, 0] });
  const roof = new T.Shape([[-0.72, 0], [0.72, 0], [0, 0.62]].map((q) => new T.Vector2(q[0], q[1])));
  const g = new T.ExtrudeGeometry(roof, { depth: 1.7, bevelEnabled: false });
  g.rotateY(Math.PI / 2).translate(-0.85, 0.84, 0);
  return s.put(g, '#ff4a1a').box(0.34, 0.5, 0.05, 0.02, NAVY, { p: [0.15, 0.27, 0.56] }).box(0.24, 0.24, 0.05, 0.02, '#ffd23f', { p: [-0.42, 0.45, 0.56] });
};
export const animal = (id: 'pig' | 'sheep' | 'fish-pen' | 'beehive') => new Shape().model(build(id));

// ---------- the stops after the farm ----------

export const factory = () => {
  const s = new Shape().box(1.1, 0.7, 0.8, 0.05, NAVY, { p: [0, 0.36, 0] });
  for (const x of [-0.3, 0.1]) s.can(0.1, 0.13, 1, NAVY, { p: [x, 0.96, -0.1] });
  for (let i = 0; i < 3; i++) s.box(0.2, 0.2, 0.05, 0.02, '#ffd23f', { p: [-0.33 + i * 0.33, 0.38, 0.4] });
  return s;
};
export const truck = () => {
  const s = new Shape().box(0.95, 0.72, 0.62, 0.06, '#fff', { p: [-0.2, 0.6, 0] }).box(0.42, 0.5, 0.6, 0.08, NAVY, { p: [0.55, 0.48, 0] });
  for (const x of [-0.45, 0.5]) for (const z of [-0.3, 0.3]) s.can(0.17, 0.17, 0.1, '#0c1256', { p: [x, 0.18, z], r: [Math.PI / 2, 0, 0] }, 20);
  return s;
};
export const shop = () => {
  const s = new Shape().box(1.3, 0.95, 1, 0.05, '#fff', { p: [0, 0.48, 0] });
  for (let i = 0; i < 6; i++) s.box(0.21, 0.06, 0.5, 0.02, i % 2 ? '#fff' : '#ff4a1a', { p: [-0.54 + i * 0.216, 0.82, 0.66], r: [0.5, 0, 0] });
  return s.box(0.5, 0.42, 0.05, 0.02, '#8fdcff', { p: [-0.24, 0.36, 0.5] }).box(0.3, 0.6, 0.05, 0.02, NAVY, { p: [0.36, 0.32, 0.5] });
};
export const homeFridge = () => {
  const s = new Shape().box(0.9, 1.7, 0.85, 0.16, '#ff6b1a', { p: [0, 0.85, 0] }).box(0.92, 0.04, 0.87, 0.01, '#a83c00', { p: [0, 1.15, 0] });
  for (const y of [1.35, 0.85]) s.box(0.06, 0.3, 0.08, 0.02, '#fff', { p: [-0.3, y, 0.45] });
  return s;
};
export const puff = () => new Shape().ball(1, '#fff');

// ---------- foods ----------

// The approved mockup has its own models for these; every other food uses the library.
const ridged = (outline: [number, number][], wraps: number, h: number, paintAt: (y: number) => string) => {
  const radius = (y: number) => {
    for (let i = 1; i < outline.length; i++) {
      const [a, b] = [outline[i - 1]!, outline[i]!];
      if (y <= b[1]) {
        const u = b[1] === a[1] ? 1 : (y - a[1]) / (b[1] - a[1]);
        return a[0] + (b[0] - a[0]) * u * u * (3 - 2 * u);
      }
    }
    return outline.at(-1)![0];
  };
  const steps = 6;
  const points: [number, number][] = [[0, 0]];
  for (let i = 0; i < wraps * steps; i++) {
    const y = (h * i) / (wraps * steps);
    const dip = 0.022 * (1 - Math.sin(Math.PI * Math.min(1, (i % steps) / steps + 0.02)) ** 0.35);
    points.push([Math.max(0.001, radius(y) - dip), y]);
  }
  points.push([radius(h) - 0.02, h], [0, h]);
  return new Shape().lathe(points, (_x, y) => paintAt(y));
};
const label = (s: Shape, colour: string, y: number) =>
  s.put(new T.CylinderGeometry(0.485, 0.485, 0.2, 24, 1, true, -0.5, 1), colour, { p: [0, y, 0] });

const OWN: Record<string, () => Shape> = {
  'chocolate-hazelnut-spread': () =>
    label(ridged([[0.4, 0], [0.47, 0.1], [0.47, 0.62], [0.33, 0.84], [0.33, 0.86], [0.36, 0.87], [0.36, 1.06]], 17, 1.06,
      bands(0, 1.06, [[BARK, 26], ['#fff', 32], [BARK, 24], ['#fff', 18]])), '#ff6b1a', 0.45),
  'peanut-butter': () =>
    label(ridged([[0.42, 0], [0.46, 0.08], [0.46, 0.8], [0.4, 0.88], [0.44, 0.9], [0.44, 1.1]], 15, 1.1,
      bands(0, 1.1, [['#d98b35', 22], ['#fff', 36], ['#d98b35', 20], ['#4656ea', 22]])), '#ffd23f', 0.46),
  '2-milk': () =>
    new Shape()
      .box(0.74, 0.54, 0.68, 0.03, '#2f5bff', { p: [0, 0.27, 0] }).box(0.74, 0.56, 0.68, 0.03, '#fff', { p: [0, 0.8, 0] })
      .prism([[-0.34, 0], [0.34, 0], [0.05, 0.37], [0.05, 0.55], [-0.05, 0.55], [-0.05, 0.37]], 0.62, 0.03, '#8fdcff', { p: [0, 1.08, -0.31] }),
  cheddar: () => {
    const wedge = new T.ExtrudeGeometry(new T.Shape([[0, 0], [1.15, -0.42], [1.15, 0.42]].map((q) => new T.Vector2(q[0], q[1]))), { depth: 0.52, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3 });
    wedge.rotateX(-Math.PI / 2).translate(-0.6, 0.035, 0);
    return new Shape().put(wedge, '#ffc928');
  },
  'chocolate-wafer-bar': () => {
    const s = new Shape();
    for (let i = 0; i < 4; i++) s.put(new T.CylinderGeometry(0.085, 0.13, 1.15, 4).toNonIndexed().rotateY(Math.PI / 4), '#6b2c0c', { p: [i * 0.21 - 0.31, 0.575, 0] });
    return s;
  },
  'frozen-waffles': () => {
    const s = new Shape().put(new T.CylinderGeometry(0.5, 0.5, 0.12, 48).rotateX(Math.PI / 2), '#eba23a', { p: [0, 0.5, 0] });
    for (let k = -2; k <= 2; k++) {
      const long = 2 * Math.sqrt(0.235 - (k * 0.18) ** 2);
      s.box(long, 0.05, 0.2, 0.02, '#eba23a', { p: [0, 0.5 + k * 0.18, 0] }).box(0.05, long, 0.2, 0.02, '#eba23a', { p: [k * 0.18, 0.5, 0] });
    }
    return s.box(0.26, 0.22, 0.1, 0.03, '#ffe58a', { p: [0.04, 0.53, 0.12] });
  },
  eggs: () => {
    const s = new Shape();
    const side: [number, number][] = Array.from({ length: 25 }, (_, i) => {
      const t = (Math.PI * i) / 24;
      return [Math.max(0, 0.27 * Math.sin(t) * (1 + 0.14 * Math.cos(t))), 0.36 - 0.36 * Math.cos(t)];
    });
    for (const [x, z] of [[-0.3, 0], [0.3, 0], [0, 0.42]] as const) s.lathe(side, '#ffe3cc', { p: [x, 0, z] }, 24);
    return s;
  },
  bananas: () => {
    const s = new Shape();
    const [long, round] = [40, 14];
    const curve = new T.CatmullRomCurve3(([[0, 0, 0.55], [0, -0.02, 0.2], [0, 0.16, -0.2], [0, 0.55, -0.46], [0, 0.75, -0.48]] as const).map((q) => new T.Vector3(...q)));
    for (const turn of [-0.32, 0, 0.32]) {
      const g = new T.TubeGeometry(curve, long, 0.13, round);
      const p = g.getAttribute('position');
      for (let i = 0; i <= long; i++) {
        const u = i / long;
        const f = Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, u))) ** 0.42 * (u > 0.9 ? 0.75 : 1);
        const o = curve.getPointAt(u);
        for (let j = 0; j <= round; j++) {
          const at = i * (round + 1) + j;
          p.setXYZ(at, o.x + (p.getX(at) - o.x) * f, o.y + (p.getY(at) - o.y) * f, o.z + (p.getZ(at) - o.z) * f);
        }
      }
      g.computeVertexNormals();
      s.put(g, (_x, y, z) => (y > 0.7 || z > 0.52 ? BARK : '#ffd23f'), { p: [turn * 0.5, 0.13, 0], r: [0, turn, 0] });
    }
    return s;
  },
  'chicken-breast': () => {
    const side: [number, number][] = [[0, 0]];
    for (let i = 1; i <= 40; i++) {
      const u = i / 40;
      const swell = 0.4 * Math.sin(Math.PI * Math.min(1, u / 0.8)) ** 0.62;
      side.push([u < 0.62 ? swell : Math.max(0.075, swell || 0) + (u > 0.9 ? 0.09 * Math.sin((u - 0.9) * 10 * Math.PI) : 0), u * 1.3]);
    }
    side.push([0, 1.3]);
    const s = new Shape();
    const colour = bands(0, 1.3, [['#dd7a2c', 58], ['#fff', 42]]);
    return s.lathe(side, (_x, y) => colour(y), { p: [-0.45, 0.28, 0], r: [0, 0, -0.95] }, 30);
  },
};

export const productKey = (food: Food) => (OWN[food.id] ? `food:${food.id}` : `look:${food.look.model}:${Object.values(food.look.colors).join()}`);
export const product = (food: Food): Shape => OWN[food.id]?.() ?? new Shape().model(build(food.look.model, food.look.colors));

// Plain stand-ins for the products nobody has scanned.
export const plainJar = (colour: string, lid: string) =>
  new Shape().lathe([[0, 0], [0.38, 0], [0.45, 0.08], [0.47, 0.2], [0.47, 0.6], [0.42, 0.74], [0.34, 0.82], [0, 0.82]], colour, {}, 28).can(0.37, 0.37, 0.2, lid, { p: [0, 0.93, 0] }, 24);

export const scanJar = () => {
  const s = new Shape()
    .lathe([[0, 0], [0.4, 0], [0.47, 0.1], [0.47, 0.5], [0.4, 0.72], [0.34, 0.82], [0, 0.82]], BARK, {}, 48)
    .can(0.37, 0.37, 0.24, '#fff', { p: [0, 0.95, 0] }, 32)
    .put(new T.CylinderGeometry(0.485, 0.485, 0.34, 48), '#fff', { p: [0, 0.38, 0] });
  let a = -0.05;
  for (const w of [0.03, 0.06, 0.025, 0.05, 0.03, 0.07, 0.025, 0.05, 0.03]) {
    a += w * 0.9;
    s.box(w * 0.83, 0.224, 0.015, 0.002, NAVY, { p: [Math.sin(a) * 0.488, 0.38, Math.cos(a) * 0.488], r: [0, a, 0] });
    a += w * 0.9 + 0.045;
  }
  return s;
};

// ---------- companies ----------

export const tower = (w: number, h: number, colour: string, lit = '#ffd23f') => {
  const s = new Shape().box(w, h, w, 0.08, colour, { p: [0, h / 2, 0] });
  const across = Math.max(2, Math.floor(w / 0.42));
  const floors = Math.floor(h / 0.5);
  for (let j = 0; j < floors; j++) for (let i = 0; i < across; i++) {
    if ((i * 3 + j * 5) % 7 === 0) continue;
    const o = (((i - (across - 1) / 2) * w) / across) * 0.92;
    const y = 0.42 + j * 0.5;
    if (y > h - 0.18) continue;
    s.box(0.2, 0.24, 0.04, 0.01, lit, { p: [o, y, w / 2 + 0.005] }).box(0.04, 0.24, 0.2, 0.01, lit, { p: [w / 2 + 0.005, y, o] });
  }
  return s.box(w * 1.08, 0.12, w * 1.08, 0.04, '#fff', { p: [0, h + 0.05, 0] });
};

const cup = () =>
  new Shape().can(0.5, 0.4, 0.9, '#ff4a1a', { p: [0, 0.48, 0] }, 24).can(0.43, 0.43, 0.04, BARK, { p: [0, 0.93, 0] }, 24)
    .put(new T.TorusGeometry(0.25, 0.08, 10, 24), '#ff4a1a', { p: [0.58, 0.48, 0] });
const candy = () => {
  const s = new Shape();
  for (const [c, x, z, y] of [['#ff4a1a', -0.4, 0.1, 0.2], ['#2433c9', 0.3, -0.4, 0.2], ['#ffd23f', 0.4, 0.4, 0.2], ['#fff', -0.2, 0.6, 0.2], ['#b9a3ff', -0.1, -0.6, 0.2], ['#ff6b1a', 0.05, 0, 0.48]] as const)
    s.put(new T.SphereGeometry(0.34, 20, 14), c, { p: [x, y, z], s: [1, 0.5, 1] });
  return s;
};
const bowl = (colour: string) => {
  const s = new Shape().lathe([[0, 0], [0.75, 0], [0.6, 0.42], [0.5, 0.42], [0.45, 0.25], [0, 0.25]], colour);
  for (let j = 0; j < 9; j++) s.ball(0.13, BARK, { p: [Math.cos(j * 2.4) * 0.05 * j, 0.34, Math.sin(j * 2.4) * 0.05 * j] }, 1);
  return s;
};
const bottle = (colour: string, cap: string, band: string) =>
  new Shape().lathe([[0, 0], [0.42, 0], [0.46, 0.1], [0.46, 0.8], [0.2, 1.15], [0.2, 1.3], [0, 1.3]], colour)
    .can(0.22, 0.22, 0.26, cap, { p: [0, 1.4, 0] }).can(0.47, 0.47, 0.32, band, { p: [0, 0.48, 0] }, 32);
const pack = (colour: string, w: number, h: number, d: number, band: string) =>
  new Shape().box(w, h, d, 0.06, colour, { p: [0, h / 2, 0] }).box(w * 0.7, h * 0.3, 0.03, 0.01, band, { p: [0, h * 0.55, d / 2 + 0.01] });
const chocolates = () => {
  const s = new Shape();
  for (const [x, y, z] of [[-0.36, 0.38, 0.2], [0.36, 0.38, 0.2], [0, 0.38, -0.35], [0, 0.88, 0.02]] as const) s.ball(0.38, '#e8a81c', { p: [x, y, z] });
  return s;
};
const surpriseEgg = () =>
  new Shape().put(new T.SphereGeometry(0.5, 28, 20), '#fff', { p: [0, 0.62, 0], s: [1, 1.25, 1] })
    .put(new T.SphereGeometry(0.51, 28, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), '#ff6b1a', { p: [0, 0.62, 0], s: [1, 1.25, 1] });
const crispTube = () => new Shape().can(0.4, 0.4, 1.5, '#d8141c', { p: [0, 0.75, 0] }, 28).can(0.41, 0.41, 0.12, '#fff', { p: [0, 1.53, 0] }, 28);

// Generic shapes in a brand's colours, no logos.
export const BRAND_SHAPES: Record<string, () => Shape> = {
  cup, candy, chocolates, egg: surpriseEgg, tube: crispTube,
  'pet-orange': () => bowl('#ff6b1a'), 'pet-yellow': () => bowl('#ffd23f'),
  creamer: () => bottle('#fff', '#ff4a1a', '#2433c9'), ketchup: () => bottle('#d8141c', '#fff', '#fff'),
  mints: () => pack('#8fdcff', 0.8, 1.2, 0.4, '#ff6b1a'), dinner: () => pack('#2f5bff', 0.95, 1.35, 0.4, '#ffd23f'),
  cream: () => pack('#dfe3ff', 1.3, 0.6, 0.7, '#4656ea'), bar: () => pack(BARK, 1.5, 0.42, 0.5, '#fff'),
};

// Two-tone block of land: the darker body carries a lighter lid.
export const slab = (s: Shape, x: number, z: number, w: number, d: number, colour: string, h = 0.6) =>
  s.box(w, h - 0.12, d, 0.16, shade(colour, 0.74), { p: [x, -0.6 + (h - 0.12) / 2, z] }).box(w, 0.26, d, 0.1, colour, { p: [x, -0.6 + h - 0.11, z] });
