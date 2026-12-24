import * as T from 'three';
import type { Food, PerStage, Stage } from '../../../shared/types.ts';
import { cropEdge, edgeFor, farm, oneCrop } from './fields.ts';
import { ease, paint, Piece, pop, shade, Shape, shared, sheet, type V3 } from './kit.ts';
import { basketLayout, toGround, trailLayout, zigzag } from './layout.ts';
import * as P from './props.ts';

export type Spec =
  | { kind: 'trail'; key: string; food: Food; stages: PerStage }
  | { kind: 'basket'; items: { key: string; food: Food; kg: number }[] }
  | { kind: 'scan'; food: Food | null }
  | { kind: 'fridge'; items: { key: string; food: Food }[] }
  | { kind: 'owners'; towers: { key: string; kg: number; food: Food | null }[] }
  | { kind: 'receipt'; lines: { unsure: boolean }[] | null; reading: boolean }
  | { kind: 'compare'; foods: { key: string; food: Food; kg: number }[] }
  | { kind: 'farm'; food: Food; parts: { key: string; model: string; kg: number }[] }
  | { kind: 'company'; colour: string; brands: { key: string; shape: string | null; food: Food | null }[] };

// `over` centres a label on its point. Others hang below it.
export type Tag = { key: string; point: V3; stage?: Stage; kg?: number; delay: number; over?: boolean };
export type Built = {
  pieces: Piece[];
  loose: T.Object3D[];
  tags: Tag[];
  hits: { key: string; points: V3[] }[];
  // `at` is seconds since the scene arrived. `time` runs while small movements play and is 0 when still.
  ticks: ((at: number, time: number) => void)[];
  // Room kept on the right for shadows.
  right: number;
  // How long until everything has arrived.
  settles: number;
};

const RIBBON = [['#ffd23f', 1], ['#ffffff', 2], ['#8fdcff', 1], ['#ffa3cb', 0.5], ['#b9a3ff', 0.5]] as const;
const LAND = { farm: '#ff6b1a', factory: '#ffd23f', packaging: '#ffffff', transport: '#8fdcff', store: '#ffa3cb', home: '#b9a3ff' };

// One striped band along a curve. Rows run from start to end, so it can be drawn as it grows.
function ribbon(points: V3[], width: number, stripes: readonly (readonly [string, number])[] = RIBBON) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, 'centripetal');
  const rows = 180;
  const total = stripes.reduce((a, s) => a + s[1], 0);
  const up = new T.Vector3(0, 1, 0);
  const [positions, normals, colours, index]: number[][] = [[], [], [], []];
  for (let i = 0; i <= rows; i++) {
    const p = curve.getPointAt(i / rows);
    const along = curve.getTangentAt(i / rows);
    const side = along.clone().cross(up).normalize();
    const face = side.clone().cross(along).normalize();
    let across = -width / 2;
    stripes.forEach(([colour, share], k) => {
      const c = new T.Color(colour);
      const next = across + (width * share) / total;
      for (const e of [across, next]) {
        positions!.push(p.x + side.x * e, p.y + 0.02, p.z + side.z * e);
        normals!.push(face.x, face.y, face.z);
        colours!.push(c.r, c.g, c.b);
      }
      if (i < rows) {
        const a = (i * stripes.length + k) * 2;
        const b = a + stripes.length * 2;
        index!.push(a, a + 1, b, a + 1, b + 1, b);
      }
      across = next;
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions!, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals!, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colours!, 3));
  g.setIndex(index!);
  const mesh = new T.Mesh(g, sheet);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.own = true;
  mesh.frustumCulled = false;
  const count = index!.length;
  const grow = (u: number) => g.setDrawRange(0, Math.round(Math.min(1, u) * rows) * stripes.length * 6 || 0);
  return { curve, mesh, grow, count };
}

function trail(spec: Extract<Spec, { kind: 'trail' }>, b: Built) {
  const lands = trailLayout(spec.stages);
  const home = lands[0]!;
  const f = home.side;
  const field = new Piece(`land:${spec.key}`, 'grow', 0, { x: 0, z: 0, w: f, d: f });
  P.slab(field.shape, 0, 0, f, f, edgeFor(spec.food), 1.2);
  farm(field, spec.food, -f / 2 + 0.08, -f / 2 + 0.08, f - 0.16, f - 0.16, 0.62);
  b.pieces.push(field);
  b.tags.push({ key: 'farm', stage: 'farm', kg: spec.stages.farm, point: [f / 2, 0.05, f * 0.02], delay: 0.5 });
  if (lands.length < 2) return;

  const on = (across: number, down: number, y: number): V3 => {
    const [x, z] = toGround(across, down);
    return [x, y, z];
  };
  const path: V3[] = [on(-0.6, f * 0.38, 0.66), on(-1.2, f * 0.72, 0.5)];
  lands.slice(1).forEach((l, i) => {
    if (i) {
      const from = lands[i]!;
      const [dx, dz] = toGround(0, 0.35);
      path.push([(from.x + l.x) / 2 + dx, 0.06, (from.z + l.z) / 2 + dz]);
    }
    path.push([l.x, 0.07, l.z]);
  });
  const band = ribbon(path, 0.78);
  b.loose.push(band.mesh);

  // Where along the ribbon each stop sits, from 0 to 1.
  const samples = Array.from({ length: 241 }, (_, i) => band.curve.getPointAt(i / 240));
  const reach = (x: number, z: number) => samples.reduce((best, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(samples[best]!.x - x, samples[best]!.z - z) ? i : best), 0) / 240;
  const [START, RUN] = [0.45, 1.25];
  b.ticks.push((at) => band.grow((at - START) / RUN));

  let packedFrom = 0;
  for (const { stage, x, z, side: s } of lands.slice(1)) {
    const u = reach(x, z);
    const piece = new Piece(`stage:${stage}`, 'grow', START + u * RUN - 0.12, { x, z, w: s, d: s });
    P.slab(piece.shape, x, z, s, s, LAND[stage]);
    const size = Math.min(1.75, Math.max(0.62, s / 1.9));
    if (stage === 'factory') {
      packedFrom = u;
      piece.crowd('factory', P.factory, [x, 0.02, z], size);
      smoke(b, x, z, size, piece.delay);
    } else if (stage === 'packaging') {
      const n = Math.max(1, Math.round((s - 0.2) / Math.max(0.75, s / 3)));
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
        piece.crowd(P.productKey(spec.food), () => P.product(spec.food), [x - s / 2 + 0.1 + ((s - 0.2) * (i + 0.5)) / n, 0.03, z - s / 2 + 0.1 + ((s - 0.2) * (j + 0.5)) / n], Math.min(0.78, s * 0.34), 0.5, { delay: (i + j) * 0.05 });
    } else if (stage === 'transport') piece.crowd('truck', P.truck, [x, 0, z], size, 0, { life: 'graze' });
    else if (stage === 'store') piece.crowd('shop', P.shop, [x, 0.02, z], Math.min(1, Math.max(0.5, s / 1.7)));
    else piece.crowd('home', P.homeFridge, [x, 0.02, z], Math.min(1.7, Math.max(0.6, s / 1.5)));
    b.pieces.push(piece);
    b.tags.push({ key: stage, stage, kg: spec.stages[stage], point: [x + s / 2, -0.6, z + s / 2], delay: piece.delay + 0.15 });
  }

  // The food itself travels the ribbon: a crate from the farm, then the finished product.
  const crate = new T.InstancedMesh(shared('crate', () => {
    const s = new Shape().box(0.8, 0.4, 0.62, 0.05, '#ff8a47', { p: [0, 0.2, 0] });
    for (const [cx, cz] of [[-0.22, -0.12], [0.2, -0.14], [0, 0.14], [-0.26, 0.16], [0.25, 0.14]] as const) s.ball(0.15, '#ffd23f', { p: [cx, 0.42, cz] }, 1);
    return s;
  }), paint, 4);
  const goods = new T.InstancedMesh(shared(P.productKey(spec.food), () => P.product(spec.food)), paint, 4);
  const last = reach(lands.at(-1)!.x, lands.at(-1)!.z);
  const o = new T.Object3D();
  for (const m of [crate, goods]) {
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.userData.extra = true;
    b.loose.push(m);
  }
  b.ticks.push((at, time) => {
    for (let i = 0; i < 4; i++) {
      const u = ((time * 0.055 + i / 4 + 0.1) % 1) * last;
      const p = band.curve.getPointAt(u);
      const t = band.curve.getTangentAt(u);
      // At a standstill the ribbon is empty, as in the approved picture.
      const shown = time ? Math.min(1, u / 0.05, (last - u) / 0.05) * ease((at - START - RUN) / 0.6) : 0;
      const packed = u >= packedFrom;
      for (const [mesh, on] of [[crate, !packed], [goods, packed]] as const) {
        o.position.set(p.x, p.y + 0.03, p.z);
        o.rotation.set(0, Math.atan2(-t.z, t.x) + (packed ? Math.PI / 2 : 0), 0);
        o.scale.setScalar(on ? Math.max(0.0001, shown * (packed ? 0.52 : 0.46)) : 0.0001);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      }
    }
    crate.instanceMatrix.needsUpdate = goods.instanceMatrix.needsUpdate = true;
  });
  b.settles = START + RUN + 1.2;
}

// Three puffs that climb, swell and thin out above a factory.
function smoke(b: Built, x: number, z: number, k: number, delay: number) {
  const mesh = new T.InstancedMesh(shared('puff', P.puff), paint, 3);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.extra = true;
  b.loose.push(mesh);
  const o = new T.Object3D();
  b.ticks.push((at, time) => {
    for (let i = 0; i < 3; i++) {
      const u = ((i + 0.35) / 3 + time * 0.16) % 1;
      o.position.set(x + (-0.12 + 0.5 * u * u) * k, (1.52 + u * 0.8) * k, z - (0.1 + 0.12 * u) * k);
      o.scale.setScalar(Math.max(0.0001, (0.1 + 0.19 * u) * k * Math.min(1, (1 - u) * 5) * pop((at - delay - 0.4 - i * 0.12) * 1.4)));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
}

const HEIGHTS = [0.62, 0.5, 0.76, 0.5, 0.66, 0.55, 0.76, 0.62, 0.5];

function basket(spec: Extract<Spec, { kind: 'basket' }>, b: Built) {
  const tray = new Piece('tray', 'rise', 0, { x: 0, z: 0, w: 11.1, d: 11.1 });
  tray.shape.box(11.1, 0.5, 11.1, 0.3, '#2433c9', { p: [0, -0.35, 0] }).box(10.7, 0.1, 10.7, 0.04, '#1a27a8', { p: [0, -0.1, 0] });
  b.pieces.push(tray);
  const food = new Map(spec.items.map((i) => [i.key, i.food]));
  const plots = basketLayout(spec.items);
  const labelled = plots.length > 10 ? 6 : plots.length; // In a big basket, more labels would hide the land.
  const kg = new Map(spec.items.map((i) => [i.key, i.kg]));
  const gapTime = Math.min(0.1, 0.8 / Math.max(1, plots.length));
  plots.forEach((plot, i) => {
    const gap = Math.min(0.14, plot.w / 4, plot.d / 4);
    const [w, d] = [plot.w - gap, plot.d - gap];
    const [x, z] = [plot.x + plot.w / 2, plot.z + plot.d / 2];
    const h = HEIGHTS[i % HEIGHTS.length]!;
    const piece = new Piece(`land:${plot.key}`, 'drop', 0.2 + i * gapTime, { x, z, w, d });
    const mine = food.get(plot.key)!;
    piece.shape.box(w, h - 0.02, d, 0.12, shade(edgeFor(mine), 0.78), { p: [x, -0.06 + h / 2, z] }).box(w, 0.2, d, 0.08, edgeFor(mine), { p: [x, h - 0.1, z] });
    farm(piece, mine, x - w / 2 + 0.05, z - d / 2 + 0.05, w - 0.1, d - 0.1, h);
    b.pieces.push(piece);
    if (i < labelled) b.tags.push({ key: plot.key, kg: kg.get(plot.key), point: [x, h + 0.5, z], delay: 0.6 + i * gapTime, over: true });
    const at = (dx: number, dz: number, y: number): V3 => [x + (dx * w) / 2, y, z + (dz * d) / 2];
    b.hits.push({ key: plot.key, points: [at(-1, -1, h), at(1, -1, h), at(1, 1, h), at(1, 1, 0), at(-1, 1, 0), at(-1, 1, h)] });
  });
  b.settles = 0.2 + plots.length * gapTime + 1.8;
}

function scan(spec: Extract<Spec, { kind: 'scan' }>, b: Built) {
  b.right = 1.7;
  const shelf = new Piece('shelf', 'rise', 0, { x: 0, z: 1, w: 11.4, d: 6 });
  P.slab(shelf.shape, 0, 1, 11.4, 6, '#3a49df', 0.5);
  shelf.shape.box(10.6, 9.2, 0.3, 0.05, '#1a27a8', { p: [0, 4.6, -1.3] });
  for (const y of [0.2, 3.2, 6.2, 9.2]) shelf.shape.box(10.8, 0.3, 2.8, 0.05, '#dfe3ff', { p: [0, y, 0] });
  for (const x of [-5.3, 5.3]) shelf.shape.box(0.25, 9.3, 2.8, 0.05, '#dfe3ff', { p: [x, 4.6, 0] });
  const blues = ['#4656ea', '#5f6ef2', '#8d98ff', '#3444d6'];
  [0.35, 3.35, 6.35].forEach((y, row) => {
    for (let i = 0; i < 6; i++) {
      const x = -4.3 + i * 1.72;
      if (row === 1 && (i === 2 || i === 3)) continue;
      const tall = ((i * 7) % 4) * 0.16;
      if (i % 3 === 0) for (const q of [0, 1]) shelf.shape.box(0.72, 1.7 + tall, 1.5, 0.05, blues[(i + q) % 4]!, { p: [x - 0.36 + q * 0.76, y + 0.85 + tall / 2, 0.1] });
      else {
        const colour = blues[(i * 3 + Math.floor(y)) % 4]!;
        shelf.crowd(`plain:${colour}`, () => P.plainJar(colour, '#c9d0ff'), [x, y, 0.1], 1.62, 0, { delay: 0.15 + (row * 6 + i) * 0.025 });
      }
    }
  });
  b.pieces.push(shelf);

  const { food } = spec;
  const jar = new Piece(`slot:${food?.id ?? 'jar'}`, 'none');
  jar.crowd(food ? P.productKey(food) : 'scan-jar', food ? () => P.product(food) : P.scanJar, [0, 0, 0], food ? 2.15 : 2.05);
  b.pieces.push(jar);
  b.ticks.push((at, time) => {
    jar.group.position.set(0, 3.36, 0.35);
    jar.group.rotation.y = (food ? 0.35 : 0) + Math.sin(time * 0.9) * 0.28;
    jar.group.scale.setScalar(Math.max(0.0001, pop((at - 0.45) * 1.3)));
  });
  b.tags.push({ key: 'aim', point: [0, 4.3, 0.6], delay: 0.6 });
  b.settles = 1.8;
}

function fridge(spec: Extract<Spec, { kind: 'fridge' }>, b: Built) {
  b.right = 1.7;
  const orange = '#ff6b1a';
  const [W, D, H] = [7, 3.4, 9.6];
  const body = new Piece('fridge', 'rise', 0, { x: 0.2, z: 2, w: 10.6, d: 9 });
  P.slab(body.shape, 0.2, 2, 10.6, 9, '#ffa3cb', 0.5);
  body.shape
    .box(W, 0.5, D, 0.12, orange, { p: [0, 0.2, 0] }).box(W, 0.9, D, 0.4, orange, { p: [0, H, 0] })
    .box(0.45, H, D, 0.12, orange, { p: [-W / 2 + 0.22, H / 2, 0] }).box(0.45, H, D, 0.12, orange, { p: [W / 2 - 0.22, H / 2, 0] })
    .box(W - 0.6, H - 0.6, 0.3, 0.12, '#fff6e0', { p: [0, H / 2, -D / 2 + 0.2] })
    .box(1.7, 0.7, 1.5, 0.1, '#b9a3ff', { p: [1.7, 0.85, 0.4] }).box(1.7, 0.7, 1.5, 0.1, '#ffd23f', { p: [-1.4, 0.85, 0.4] });
  for (const y of [2.5, 4.9, 7.3]) body.shape.box(W - 0.8, 0.12, D - 0.5, 0.04, '#8fdcff', { p: [0, y, 0.05] });
  b.pieces.push(body);

  const door = new Piece('door', 'none');
  door.shape.box(W, H + 0.4, 0.5, 0.36, orange, { p: [W / 2, H / 2 + 0.1, 0] }).box(W - 0.8, H - 0.8, 0.2, 0.1, '#fff6e0', { p: [W / 2, H / 2 + 0.1, -0.3] });
  for (const y of [1.4, 4.2, 7]) door.shape.box(W - 1.1, 0.6, 0.9, 0.08, '#8fdcff', { p: [W / 2, y, -0.75] });
  for (const [c, x, y] of [['#4656ea', 1.6, 1.6], ['#fff', 3, 1.6], ['#ffa3cb', 4.4, 1.6], ['#fff', 2, 4.4], ['#4656ea', 4.6, 4.4], ['#b9a3ff', 3.2, 7.2]] as const)
    door.crowd(`plain:${c}:door`, () => P.plainJar(c, c === '#fff' ? '#4656ea' : '#fff'), [x, y, -0.8], 1.05);
  b.pieces.push(door);
  b.ticks.push((at) => {
    const opened = pop((at - 0.35) * 0.85);
    door.group.position.set(-W / 2, 0, D / 2 + 0.1);
    door.group.scale.set(1, Math.max(0.0001, ease(at / 0.45)), 1);
    door.group.rotation.y = -1.78 * opened;
  });

  // Two to a shelf looks best; a full fridge gets more to a shelf.
  const foods = spec.items.slice(0, 12);
  const across = Math.min(4, Math.max(2, Math.ceil(foods.length / 3)));
  const size = across === 2 ? 1.55 : across === 3 ? 1.4 : 1.2;
  foods.forEach(({ key, food }, i) => {
    const shelf = [2.56, 4.96, 7.36][Math.floor(i / across)]!;
    const x = across === 2 ? (i % 2 ? 1.45 : -1.55) : -W / 2 + 0.75 + ((W - 1.5) * ((i % across) + 0.5)) / across;
    const piece = new Piece(`food:${key}`, 'pop', 0.75 + i * 0.07, { x, z: 0.4, w: 1, d: 1 });
    const plate = across === 2 && i % 3 === 1;
    if (plate) piece.shape.box(2.3, 0.2, 1.6, 0.06, i % 2 ? '#fff' : '#4656ea', { p: [x, shelf + 0.1, 0.45] });
    piece.crowd(P.productKey(food), () => P.product(food), [x, shelf + (plate ? 0.2 : 0), 0.4], size, 0.35);
    b.pieces.push(piece);
  });
  b.settles = 0.75 + foods.length * 0.07 + 1.4;
}

const HOUSES = [P.NAVY, P.BARK, '#ff4a1a', '#4656ea', '#2433c9', '#8a2d8f'];
const PADS = ['#ff9a4a', '#ffd23f', '#ffa3cb', '#8fdcff', '#b9a3ff', '#ffb87a'];

function owners(spec: Extract<Spec, { kind: 'owners' }>, b: Built) {
  b.right = 1.7;
  const most = Math.max(...spec.towers.map((t) => t.kg));
  const sized = spec.towers.map((t) => {
    const side = Math.max(1.9, 4.23 * Math.sqrt(t.kg / most));
    const h = Math.max(0.9, (t.kg / most) * 2.52 + 0.7);
    return { ...t, side, h, w: side * 0.5 };
  });
  const spots = zigzag(sized.map((t) => ({ side: t.side, tall: t.h + t.w })));
  sized.forEach((t, i) => {
    const { x, z } = spots[i]!;
    const start = i * 0.14;
    const pad = new Piece(`own:${t.key}`, 'grow', start, { x, z, w: t.side, d: t.side });
    P.slab(pad.shape, x, z, t.side, t.side, PADS[i % PADS.length]!);
    for (const [dx, dz] of [[-0.38, 0.36], [0.38, 0.36], [0.38, -0.3]] as const) pad.crowd('small-tree', () => P.tree(null), [x + t.side * dx, 0, z + t.side * dz], 0.62, 0, { life: 'sway', delay: 0.3 });
    const block = new Piece(`own:${t.key}`, 'rise', start + 0.15, { x, z, w: t.w, d: t.w });
    const h = t.h;
    block.crowd(`tower:${t.w.toFixed(2)}:${h.toFixed(2)}:${i}`, () => P.tower(t.w, h, HOUSES[i % HOUSES.length]!), [x, 0, z]);
    b.pieces.push(pad, block);
    if (t.food) {
      const food = t.food;
      const top = new Piece(`own:${t.key}`, 'drop', start + 0.5, { x, z, w: t.w, d: t.w });
      top.crowd(P.productKey(food), () => P.product(food), [x, h + 0.12, z], t.w * 0.95, 0.55);
      b.pieces.push(top);
    }
    b.tags.push({ key: t.key, point: [x + t.side / 2, -0.6, z + t.side / 2], delay: start + 0.4 });
    const at = (dx: number, dz: number, y: number): V3 => [x + (dx * t.w) / 2, y, z + (dz * t.w) / 2];
    const up = h + t.w * 0.8;
    b.hits.push({ key: t.key, points: [at(-1, -1, up), at(1, -1, up), at(1, -1, 0), at(1, 1, 0), at(-1, 1, 0), at(-1, 1, up)] });
  });
  b.settles = sized.length * 0.14 + 2.2;
}

const PRINTED = [1.5, 1.1, 1.7, 1.3, 1.6, 1.2, 1.45, 1, 1.6, 1.3, 1.5, 1.2, 1.7];

function receipt(spec: Extract<Spec, { kind: 'receipt' }>, b: Built) {
  b.right = 1.7;
  const turn = 0.42;
  const printer = new Piece('printer', 'none');
  printer.shape.box(6.2, 1.48, 4.2, 0.16, shade('#ff6b1a', 0.74), { p: [-0.4, 0.14, -1] }).box(6.2, 0.26, 4.2, 0.1, '#ff6b1a', { p: [-0.4, 0.89, -1] })
    .box(4.6, 1.3, 2.4, 0.2, P.NAVY, { p: [-0.4, 1.6, -1.3] }).box(3.4, 0.16, 0.3, 0.04, '#0c1256', { p: [-0.4, 1.75, -0.05] });
  printer.group.rotation.y = turn;
  b.pieces.push(printer);

  // The sheet falls from the slot, then lies flat. `u` runs from the slot to its end.
  const fall = (u: number): [number, number] => [Math.max(-0.52, 1.75 - (u * 2.6) ** 1.7 * 1.9) + 0.12 * Math.max(0, u - 0.4) * Math.sin(u * 14), 0.1 + u * 16];
  const rows = 80;
  const [positions, colours, index]: number[][] = [[], [], []];
  for (let i = 0; i <= rows; i++) {
    const [y, z] = fall(i / rows);
    positions!.push(-2, y, z, 1.2, y, z);
    colours!.push(1, 1, 1, 1, 1, 1);
    if (i < rows) index!.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions!, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colours!, 3));
  g.setIndex(index!);
  g.computeVertexNormals();
  const paper = new T.Mesh(g, sheet);
  paper.castShadow = paper.receiveShadow = paper.userData.own = true;
  printer.group.add(paper);

  const flagged = (i: number) => (spec.lines ? !!spec.lines[i]?.unsure : i === 3);
  const count = spec.lines ? Math.min(13, Math.max(1, spec.lines.length)) : 13;
  const lines = Array.from({ length: count }, (_, i) => {
    const colour = flagged(i) ? '#ff6b1a' : P.NAVY;
    const name = new Piece(`l${i}`, 'none');
    const w = PRINTED[i]!;
    name.shape.box(w, 0.03, 0.3, 0.01, colour, { p: [-1.75 + w / 2, 0.035, 0] }).box(0.55, 0.03, 0.3, 0.01, colour, { p: [0.65, 0.035, 0] });
    printer.group.add(name.make());
    return name.group;
  });
  b.ticks.push((at, time) => {
    const out = ease((at - 0.25) / 1.7);
    g.setDrawRange(0, Math.max(1, Math.round(out * rows)) * 6);
    lines.forEach((line, i) => {
      const rest = 0.14 + i * 0.063;
      const u = spec.reading && time ? 0.06 + ((rest - 0.06 + time * 0.09) % 0.82) : rest - (1 - out);
      line.visible = u > 0.05 && u < out;
      const [y, z] = fall(Math.max(0, u));
      line.position.set(0, y, z);
      line.rotation.x = Math.atan2(y - fall(Math.max(0, u) + 0.01)[0], 0.16);
    });
  });
  b.settles = 2.4;
}

function compare(spec: Extract<Spec, { kind: 'compare' }>, b: Built) {
  const most = Math.max(...spec.foods.map((f) => f.kg));
  const sized = spec.foods.map((f) => ({ ...f, side: Math.max(1.5, 5.4 * Math.sqrt(f.kg / most)) }));
  const spots = zigzag(sized.map((f) => ({ side: f.side, tall: f.side * 0.62 })), 3.3);
  sized.forEach((f, i) => {
    const { x, z } = spots[i]!;
    const high = i ? 0.6 : 0.9;
    const piece = new Piece(`cmp:${f.key}`, 'grow', i * 0.12, { x, z, w: f.side, d: f.side });
    P.slab(piece.shape, x, z, f.side, f.side, ['#ff6b1a', '#ffd23f', '#ffffff', '#ff9a4a', '#ffa3cb', '#8fdcff'][i % 6]!, high);
    piece.crowd(P.productKey(f.food), () => P.product(f.food), [x, high - 0.57, z], f.side * 0.66, 0.4, { delay: 0.2 });
    b.pieces.push(piece);
    b.tags.push({ key: f.key, kg: f.kg, point: [x + f.side / 2, -0.6, z + f.side / 2], delay: i * 0.12 + 0.3 });
  });
  b.settles = sized.length * 0.12 + 1.8;
}

function inside(spec: Extract<Spec, { kind: 'farm' }>, b: Built) {
  const most = Math.max(...spec.parts.map((p) => p.kg));
  const spots: [number, number][] = [[-0.6, 0], [2.6, 12.4], [-4.3, 14.2]];
  spec.parts.slice(0, 3).forEach((part, i) => {
    const s = 8 * Math.sqrt(part.kg / most);
    const [x, z] = toGround(...spots[i]!);
    const piece = new Piece(i ? `crop:${part.key}` : `land:${spec.food.id}`, 'grow', i * 0.25, { x, z, w: s, d: s });
    P.slab(piece.shape, x, z, s, s, cropEdge(spec.food, part.model), 1.2);
    oneCrop(piece, spec.food, part.model, x - s / 2 + 0.08, z - s / 2 + 0.08, s - 0.16, s - 0.16, 0.62);
    b.pieces.push(piece);
    b.tags.push({ key: part.key, kg: part.kg, point: [x + s / 2, -0.6, z + s / 2], delay: i * 0.25 + 0.4 });
  });
  b.settles = 2.6;
}

function company(spec: Extract<Spec, { kind: 'company' }>, b: Built) {
  const [cx, cz] = toGround(0, 4.6);
  const at: [number, number][] = [[-4.4, -1.4], [4.3, -0.2], [-4.5, 9.6], [4.4, 10.4], [-0.2, 14]];
  const brands = spec.brands.slice(0, 5);
  brands.forEach((_, i) => {
    const [x, z] = toGround(...at[i]!);
    const road = ribbon([[cx, 0.02, cz], [(cx + x) / 2 + (at[i]![0] > 0 ? -0.5 : 0.5), 0.02, (cz + z) / 2], [x, 0.02, z]], 0.5, [['#ffd23f', 1], ['#ffffff', 1], ['#8fdcff', 1], ['#ffa3cb', 1]]);
    b.loose.push(road.mesh);
    b.ticks.push((t) => road.grow(ease((t - 0.45 - i * 0.08) / 0.7)));
  });
  const pad = new Piece('hq', 'grow', 0, { x: cx, z: cz, w: 4.4, d: 4.4 });
  P.slab(pad.shape, cx, cz, 4.4, 4.4, '#ff6b1a', 0.7);
  for (const [dx, dz] of [[-1.7, 1.7], [1.75, 1.7], [1.75, -1.2]] as const) pad.crowd('small-tree', () => P.tree(null), [cx + dx, 0.1, cz + dz], 0.75, 0, { life: 'sway', delay: 0.3 });
  const hq = new Piece('hq', 'rise', 0.15, { x: cx, z: cz, w: 2.4, d: 2.4 });
  hq.crowd(`hq:${spec.colour}`, () => P.tower(2.4, 5.2, spec.colour), [cx - 0.1, 0.1, cz - 0.1]);
  b.pieces.push(pad, hq);
  brands.forEach((brand, i) => {
    const [x, z] = toGround(...at[i]!);
    const piece = new Piece(`brand:${brand.key}`, 'grow', 0.6 + i * 0.08, { x, z, w: 2.4, d: 2.4 });
    P.slab(piece.shape, x, z, 2.4, 2.4, ['#ffd23f', '#ffffff', '#ffa3cb', '#8fdcff', '#ffb87a'][i]!);
    const { food } = brand;
    if (food) piece.crowd(P.productKey(food), () => P.product(food), [x, 0.03, z], 1.35, 0.5, { delay: 0.15 });
    else if (brand.shape) piece.crowd(`brand:${brand.shape}`, P.BRAND_SHAPES[brand.shape]!, [x, 0.02, z], 1, 0, { delay: 0.15 });
    b.pieces.push(piece);
    b.tags.push({ key: brand.key, point: [x + 1.2, -0.6, z + 1.2], delay: 0.8 + i * 0.08 });
  });
  b.settles = 2.6;
}

export function buildScene(spec: Spec): Built {
  const b: Built = { pieces: [], loose: [], tags: [], hits: [], ticks: [], right: 1.1, settles: 2 };
  if (spec.kind === 'trail') trail(spec, b);
  else if (spec.kind === 'basket') basket(spec, b);
  else if (spec.kind === 'scan') scan(spec, b);
  else if (spec.kind === 'fridge') fridge(spec, b);
  else if (spec.kind === 'owners') owners(spec, b);
  else if (spec.kind === 'receipt') receipt(spec, b);
  else if (spec.kind === 'compare') compare(spec, b);
  else if (spec.kind === 'farm') inside(spec, b);
  else company(spec, b);
  return b;
}
