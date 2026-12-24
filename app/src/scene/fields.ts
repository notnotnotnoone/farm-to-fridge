import type { Food } from '../../../shared/types.ts';
import { dice, Shape, type Piece } from './kit.ts';
import { landFor } from './lands.ts';
import * as P from './props.ts';

// Paints one kind of farm over a rectangle whose corner is (x, z) and whose top is `top`.
type Field = (piece: Piece, x: number, z: number, w: number, d: number, top: number) => void;

const each = (x: number, z: number, w: number, d: number, stepX: number, stepZ: number, put: (x: number, z: number, i: number) => void) => {
  const across = Math.max(1, Math.round(w / stepX));
  const deep = Math.max(1, Math.round(d / stepZ));
  let i = 0;
  for (let a = 0; a < across; a++) for (let b = 0; b < deep; b++) put(x + (w * (a + 0.5)) / across, z + (d * (b + 0.5)) / deep, i++);
};
const soil = (piece: Piece, x: number, z: number, w: number, d: number, top: number, colour: string) =>
  piece.shape.box(Math.max(0.1, w - 0.1), 0.08, Math.max(0.1, d - 0.1), 0.03, colour, { p: [x + w / 2, top, z + d / 2] });
// Things nearer the back corner arrive first, so a field fills like a wave.
const wave = (x: number, z: number) => 0.18 + (x + z + 12) * 0.022;

function fence(piece: Piece, x: number, z: number, w: number, d: number, top: number) {
  const m = 0.14;
  const post = () => new Shape().box(0.07, 0.34, 0.07, 0.02, '#fff', { p: [0, 0.17, 0] });
  for (const [x0, z0, x1, z1] of [[x + m, z + m, x + w - m, z + m], [x + w - m, z + m, x + w - m, z + d - m], [x + m, z + d - m, x + w - m, z + d - m], [x + m, z + m, x + m, z + d - m]] as const) {
    const long = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(long / 0.85));
    for (let i = 0; i <= n; i++) piece.crowd('post', post, [x0 + ((x1 - x0) * i) / n, top, z0 + ((z1 - z0) * i) / n], 1, 0, { delay: 0.1 });
    piece.shape.box(x1 !== x0 ? long : 0.04, 0.05, x1 !== x0 ? 0.04 : long, 0.01, '#fff', { p: [(x0 + x1) / 2, top + 0.24, (z0 + z1) / 2] });
  }
}

const cocoa: Field = (piece, x, z, w, d, top) => {
  const r = dice();
  soil(piece, x, z, w, d, top, '#f0590c');
  const rows = Math.max(1, Math.round(w / 1.2));
  for (let i = 0; i < rows; i++) piece.shape.box(0.36, 0.06, Math.max(0.1, d - 0.3), 0.03, '#ff8a42', { p: [x + (w * (i + 0.5)) / rows, top + 0.05, z + d / 2] });
  each(x, z, w, d, 1.2, 1.28, (a, b) => piece.crowd('cocoa', () => P.tree('#ffd23f'), [a + r.jitter(0.16), top, b + r.jitter(0.16)], 1 + r.roll() * 0.28, r.roll() * 6, { life: 'sway', delay: wave(a, b) }));
};
const cattle = (ground: string, one: [string, string], two: [string, string]): Field => (piece, x, z, w, d, top) => {
  const r = dice(11);
  soil(piece, x, z, w, d, top, ground);
  if (w > 1.5 && d > 1.5) fence(piece, x, z, w, d, top);
  each(x + 0.12, z + 0.12, w - 0.24, d - 0.24, 1.95, 1.6, (a, b, i) => {
    const [coat, patch] = i % 2 ? two : one;
    piece.crowd(`cow:${coat}${patch}`, () => P.cow(coat, patch), [a + r.jitter(0.3), top + 0.04, b + r.jitter(0.2)], Math.min(0.92, w * 0.5, d * 0.62), [0.4, 2.8, -0.3, 3.5, 0.9][i % 5], { life: 'graze', delay: wave(a, b) + 0.1 });
  });
};
const mixedCows = cattle('#ffdca3', ['#fff', P.BARK], ['#a8501a', '#ffe2b8']);
const brownCows = cattle('#ffdca3', [P.BARK, '#ffc98a'], ['#c9641c', '#ffe2b8']);
const milkCows = cattle('#8fdcff', ['#fff', P.NAVY], [P.NAVY, '#fff']);

const nutTrees: Field = (piece, x, z, w, d, top) => {
  soil(piece, x, z, w, d, top, '#ffa3cb');
  each(x, z, w, d, 0.95, 0.95, (a, b) => piece.crowd('nut-tree', P.nutTree, [a, top, b], 1, 0, { life: 'sway', delay: wave(a, b) }));
};
const grain: Field = (piece, x, z, w, d, top) => {
  const r = dice(5);
  soil(piece, x, z, w, d, top, '#e08a1c');
  const step = Math.max(0.27, Math.sqrt((w * d) / 420)); // A whole farm of wheat stays a few hundred stalks.
  each(x + 0.05, z + 0.05, w - 0.1, d - 0.1, step, step, (a, b) =>
    piece.crowd('stalk', P.stalk, [a + r.jitter(0.05), top, b + r.jitter(0.05)], (0.85 + r.roll() * 0.35) * (step / 0.27) ** 0.7, 0, { tilt: r.jitter(0.25), life: 'sway', delay: wave(a, b) }));
};
const peanuts: Field = (piece, x, z, w, d, top) => {
  soil(piece, x, z, w, d, top, '#b5651d');
  each(x + 0.05, z + 0.05, w - 0.1, d - 0.1, 0.68, 0.62, (a, b) => piece.crowd('peanut', P.peanut, [a, top, b], 1, 0, { delay: wave(a, b) }));
};
const hens = (coat = '#fff', ground = '#ffd23f'): Field => (piece, x, z, w, d, top) => {
  const r = dice(23);
  soil(piece, x, z, w, d, top, ground);
  const big = w > 2.4 && d > 2.4;
  if (big) {
    fence(piece, x, z, w, d, top);
    piece.crowd('coop', P.coop, [x + Math.min(1.4, w * 0.32), top + 0.04, z + Math.min(1.1, d * 0.24)], Math.min(1.25, w / 3.6), 0, { delay: 0.2 });
  }
  each(x + 0.1, z + (big ? d * 0.36 : 0.1), w - 0.2, big ? d * 0.6 : d - 0.2, 1.25, 1.05, (a, b, i) =>
    piece.crowd(`hen:${coat}`, () => P.hen(coat), [a + r.jitter(0.35), top + 0.04, b + r.jitter(0.25)], Math.min(1, w * 0.55), [0.4, 2.6, -0.5, 3.6, 1.1, 5][i % 6], { life: 'peck', delay: wave(a, b) + 0.1 }));
};
const nests: Field = (piece, x, z, w, d, top) => {
  hens('#ff9a5c', '#ffe9b8')(piece, x, z, w, d, top);
  each(x, z + d * 0.66, w, d * 0.3, 1.1, 1, (a, b) => piece.shape.egg(0.15, '#fff', { p: [a + 0.25, top + 0.2, b + 0.1], s: [1, 1.28, 1] }));
};
const palms: Field = (piece, x, z, w, d, top) => {
  const r = dice(3);
  soil(piece, x, z, w, d, top, '#a48bff');
  each(x, z, w, d, 1.55, 1.45, (a, b) => piece.crowd('palm', P.palm, [a + r.jitter(0.2), top, b + r.jitter(0.2)], 1.05, 0, { life: 'sway', delay: wave(a, b) }));
};
const orchard = (fruit: string): Field => (piece, x, z, w, d, top) => {
  const r = dice(31);
  soil(piece, x, z, w, d, top, '#ffe9b8');
  each(x, z, w, d, 1.35, 1.35, (a, b) => piece.crowd(`orchard:${fruit}`, () => P.orchardTree(fruit), [a + r.jitter(0.16), top, b + r.jitter(0.16)], 1 + r.roll() * 0.18, r.jitter(0.5), { life: 'sway', delay: wave(a, b) }));
};
// Rows of one crop on turned soil.
const crop = (name: string, make: () => Shape, stepX: number, stepZ: number, size = 1, ground = '#b5651d', ridge = '#cf7a2a'): Field => (piece, x, z, w, d, top) => {
  const r = dice(17);
  soil(piece, x, z, w, d, top, ground);
  const rows = Math.max(1, Math.round((w - 0.1) / stepX));
  for (let i = 0; i < rows; i++) piece.shape.box(Math.min(0.42, stepX * 0.6), 0.08, Math.max(0.1, d - 0.24), 0.03, ridge, { p: [x + 0.05 + ((w - 0.1) * (i + 0.5)) / rows, top + 0.05, z + d / 2] });
  each(x + 0.05, z + 0.05, w - 0.1, d - 0.1, stepX, stepZ, (a, b) => piece.crowd(name, make, [a, top + 0.06, b], size * (0.92 + r.roll() * 0.16), r.jitter(0.9), { life: 'sway', delay: wave(a, b) }));
};
const paddy: Field = (piece, x, z, w, d, top) => {
  soil(piece, x, z, w, d, top, '#8fdcff');
  const rows = Math.max(1, Math.round(d / 2.6));
  for (let i = 1; i < rows; i++) piece.shape.box(Math.max(0.1, w - 0.2), 0.12, 0.16, 0.04, '#e08a1c', { p: [x + w / 2, top + 0.05, z + (d * i) / rows] });
  each(x + 0.05, z + 0.05, w - 0.1, d - 0.1, 0.6, 0.58, (a, b) => piece.crowd('rice', P.riceTuft, [a, top, b], 1, a * 3, { life: 'sway', delay: wave(a, b) }));
};
const pen = (id: 'pig' | 'sheep' | 'fish-pen' | 'beehive', ground: string, step: number, size: number, still = false): Field => (piece, x, z, w, d, top) => {
  const r = dice(41);
  soil(piece, x, z, w, d, top, ground);
  if (!still && w > 1.5 && d > 1.5) fence(piece, x, z, w, d, top);
  each(x + 0.12, z + 0.12, w - 0.24, d - 0.24, step, step * 0.9, (a, b, i) =>
    piece.crowd(id, () => P.animal(id), [a + r.jitter(still ? 0 : 0.25), top + 0.04, b + r.jitter(still ? 0 : 0.2)], Math.min(size, w * 0.7, d * 0.8), still ? 0.5 : [0.4, 2.2, -0.5, 1.4, 0.9][i % 5], { life: still ? undefined : 'graze', delay: wave(a, b) + 0.1 }));
};

type Kind = { edge: string; field: Field };
const fruitOf = (food: Food) => food.look.colors.main ?? '#ff6b1a';

function kindFor(model: string, food: Food, alone: boolean): Kind {
  const name = food.name.toLowerCase();
  switch (model) {
    case 'tree-pods': return { edge: '#ff6b1a', field: cocoa };
    case 'cow': return !alone ? { edge: '#ff9a4a', field: mixedCows } : /milk|cream|yogurt|yoghurt/.test(name) ? { edge: '#4f9dff', field: milkCows } : { edge: '#ff9a4a', field: brownCows };
    case 'hen': return /\begg/.test(name) || !alone ? { edge: '#ffd23f', field: nests } : { edge: '#ffb01f', field: hens() };
    case 'tree-nut': return { edge: '#ff6b1a', field: nutTrees };
    case 'field-wheat': return { edge: '#ff9a4a', field: grain };
    case 'palm': return { edge: '#8a6dff', field: palms };
    case 'tree-round': return { edge: '#ffb01f', field: orchard(/maple/.test(name) ? '#ff6b1a' : fruitOf(food)) };
    case 'field-leafy': return { edge: '#ff9a4a', field: crop('leafy', () => P.bush('#3fae49', '#a8d94a'), 0.78, 0.72, 1.15) };
    case 'field-corn': return { edge: '#ffb01f', field: crop('corn', P.corn, 0.8, 0.7) };
    case 'field-root': return { edge: '#ff6b1a', field: crop(`root:${fruitOf(food)}`, () => P.root(fruitOf(food)), 0.72, 0.66, 1.1, '#8a4418', '#a5561f') };
    case 'paddy': return { edge: '#4f9dff', field: paddy };
    case 'vine': return { edge: '#8a6dff', field: crop(`vine:${fruitOf(food)}`, () => P.vine(fruitOf(food)), 1.15, 0.85, 1, '#ffdca3', '#ffb87a') };
    case 'pig': return { edge: '#ff7fb4', field: pen('pig', '#ffc9e0', 1.7, 1.25) };
    case 'sheep': return { edge: '#ffb01f', field: pen('sheep', '#ffe9b8', 1.7, 1.25) };
    case 'fish-pen': return { edge: '#4f9dff', field: pen('fish-pen', '#6cc4ff', 2.6, 2.4, true) };
    case 'beehive': return { edge: '#ff7fb4', field: pen('beehive', '#ffa3cb', 1.7, 1.2, true) };
    default: return /peanut/.test(name) ? { edge: '#ff9a4a', field: peanuts } : { edge: '#ff9a4a', field: crop('low', () => P.bush('#4fb84a', '#ffd23f'), 0.7, 0.66) };
  }
}

export const edgeFor = (food: Food) => kindFor(landFor(food)[0]!.model, food, landFor(food).length === 1).edge;

// The food's farm: its main ingredient takes one side, the others share what is left.
export function farm(piece: Piece, food: Food, x: number, z: number, w: number, d: number, top: number) {
  const [first, ...rest] = landFor(food);
  const width = rest.length ? w * first!.share : w;
  kindFor(first!.model, food, !rest.length).field(piece, x, z, width, d, top);
  const left = rest.reduce((a, p) => a + p.share, 0);
  let at = z;
  for (const part of rest) {
    const deep = (d * part.share) / left;
    kindFor(part.model, food, false).field(piece, x + width, at, w - width, deep, top);
    at += deep;
  }
}

// One ingredient on its own, for a look inside the farm.
export function oneCrop(piece: Piece, food: Food, model: string, x: number, z: number, w: number, d: number, top: number) {
  kindFor(model, food, false).field(piece, x, z, w, d, top);
}
export const cropEdge = (food: Food, model: string) => kindFor(model, food, false).edge;
