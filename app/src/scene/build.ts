import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STAGES, type Food, type PerStage, type Stage } from '../../../shared/types.ts';
import { STAGE_COLOURS } from '../stages.tsx';
import { basketLayout, toGround, trailLayout } from './layout.ts';
import { landFor } from './lands.ts';
import { build } from './models.js';

export type Spec =
  | { kind: 'trail'; food: Food; stages: PerStage }
  | { kind: 'basket'; items: { key: string; food: Food; kg: number }[] }
  | { kind: 'thumb'; food: Food }
  | { kind: 'fridge'; foods: Food[] }
  | { kind: 'owners'; towers: { key: string; kg: number }[] };

export type Built = {
  scene: T.Scene;
  tags: { key: string; point: T.Vector3; stage?: Stage; kg?: number }[];
  hits: { key: string; points: T.Vector3[] }[];
};

const EDGES = ['#ff9a4a', '#ffd23f', '#ffa3cb', '#8fdcff', '#b9a3ff', '#ff6b1a'];
const material = (color: T.ColorRepresentation, more: T.MeshPhysicalMaterialParameters = {}) =>
  new T.MeshPhysicalMaterial({ color, roughness: 0.5, ...more });
const darker = (colour: string) => new T.Color(colour).multiplyScalar(0.74);

function add(scene: T.Scene, mesh: T.Mesh, x: number, y: number, z: number) {
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
}
const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// A two-tone block of land whose top is at y = top.
function slab(scene: T.Scene, x: number, z: number, w: number, d: number, colour: string, top = 0) {
  add(scene, new T.Mesh(box(w, 0.48, d, 0.16), material(darker(colour))), x, top - 0.36, z);
  add(scene, new T.Mesh(box(w, 0.26, d, 0.1), material(colour)), x, top - 0.11, z);
}

// A library model is at most 1 unit across and sits on y = 0.
function prop(scene: T.Scene, id: string, x: number, y: number, z: number, size: number, turn = 0, colours?: Record<string, string>) {
  const group = build(id, colours);
  group.position.set(x, y, z);
  group.scale.setScalar(size);
  group.rotation.y = turn;
  group.traverse((o) => void (o.castShadow = o.receiveShadow = true));
  scene.add(group);
}

// Props in a grid over a rectangle of land.
function cover(scene: T.Scene, id: string, x: number, z: number, w: number, d: number, step: number, y: number, colours?: Record<string, string>) {
  const across = Math.max(1, Math.round(w / step));
  const deep = Math.max(1, Math.round(d / step));
  const size = Math.min(w / across, d / deep) * 0.9;
  for (let i = 0; i < across; i++)
    for (let j = 0; j < deep; j++)
      prop(scene, id, x + (w * (i + 0.5)) / across, y, z + (d * (j + 0.5)) / deep, size, ((i * 7 + j * 3) % 5) * 0.4 - 0.8, colours);
}

// The library's default crops are navy, which reads as machinery.
const GREEN = { main: '#3fae49', accent: '#a8d94a' };
const CROPS: Record<string, Record<string, string>> = { 'field-low': GREEN, 'field-leafy': GREEN, 'field-corn': { main: '#3fae49' } };

// The food's farm, split between its ingredients along the x axis.
function farm(scene: T.Scene, food: Food, x: number, z: number, w: number, d: number, y: number) {
  let left = x - w / 2;
  for (const part of landFor(food)) {
    const width = w * part.share;
    cover(scene, part.model, left, z - d / 2, width, d, 1.25, y, CROPS[part.model]);
    left += width;
  }
}

// One striped band from stage to stage, its stripes in the stage colours.
function ribbon(scene: T.Scene, stops: [number, number][]) {
  const curve = new T.CatmullRomCurve3(stops.map(([x, z]) => new T.Vector3(x, 0.02, z)), false, 'centripetal');
  const n = 160;
  const width = 0.7;
  const up = new T.Vector3(0, 1, 0);
  STAGE_COLOURS.forEach((colour, k) => {
    const from = -width / 2 + (width * k) / STAGE_COLOURS.length;
    const to = from + width / STAGE_COLOURS.length;
    const positions: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      const side = curve.getTangentAt(i / n).cross(up).normalize();
      for (const e of [from, to]) positions.push(p.x + side.x * e, p.y, p.z + side.z * e);
      if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    add(scene, new T.Mesh(geometry, material(colour, { side: T.DoubleSide })), 0, 0, 0);
  });
}

function lit(scene: T.Scene) {
  const sun = new T.DirectionalLight('#fff', 1.6);
  sun.position.set(-6, 18, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 0.1, far: 80 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, new T.HemisphereLight('#fff', '#b9bcff', 0.9));
}

function ground(scene: T.Scene) {
  const plane = new T.Mesh(new T.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: '#161f9e', opacity: 0.42 }));
  plane.position.y = -0.6;
  plane.receiveShadow = true;
  plane.userData.ground = true;
  scene.add(plane);
}

// An open fridge with up to twelve foods on its shelves. The rest are in the list below it.
function fridge(scene: T.Scene, foods: Food[]) {
  const wall = (w: number, h: number, d: number, colour: string, x: number, y: number, z: number) =>
    add(scene, new T.Mesh(box(w, h, d, 0.12), material(colour)), x, y, z);
  slab(scene, 0, 0, 9, 5, '#ffa3cb', 0);
  wall(7, 0.5, 2.6, '#ff6b1a', 0, 0.25, 0);
  wall(7, 0.6, 2.6, '#ff6b1a', 0, 7.5, 0);
  wall(0.4, 7.4, 2.6, '#ff6b1a', -3.3, 3.8, 0);
  wall(0.4, 7.4, 2.6, '#ff6b1a', 3.3, 3.8, 0);
  wall(6.6, 7, 0.3, '#fff6e0', 0, 3.8, -1.15);
  for (const y of [2.6, 5]) wall(6.4, 0.14, 2.2, '#8fdcff', 0, y, 0);
  foods.slice(0, 12).forEach((food, i) => {
    const shelf = [5.07, 2.67, 0.5][Math.floor(i / 4)]!;
    prop(scene, food.look.model, -2.25 + (i % 4) * 1.5, shelf, 0.2, 1.35, 0.3, food.look.colors);
  });
}

// One striped tower for each owner, its height by emissions.
function towers(scene: T.Scene, built: Built, list: { key: string; kg: number }[]) {
  const most = Math.max(...list.map((t) => t.kg));
  slab(scene, 0, 0, 11, 8, '#2433c9', -0.1);
  list.forEach((tower, i) => {
    const [x, z] = [-3.4 + (i % 3) * 3.4, i < 3 ? -1.6 : 1.8];
    const height = Math.max(0.5, (5.5 * tower.kg) / most);
    const floors = Math.max(1, Math.round(height / 0.6));
    for (let f = 0; f < floors; f++) {
      const colour = STAGE_COLOURS[(f + i) % STAGE_COLOURS.length]!;
      add(scene, new T.Mesh(box(2, height / floors, 2, 0.12), material(colour)), x, ((f + 0.5) * height) / floors, z);
    }
    built.tags.push({ key: tower.key, point: new T.Vector3(x, height + 0.4, z) });
    const corner = (dx: number, y: number, dz: number) => new T.Vector3(x + dx, y, z + dz);
    built.hits.push({ key: tower.key, points: [corner(-1, height, -1), corner(1, height, -1), corner(1, height, 1), corner(1, 0, 1), corner(-1, 0, 1), corner(-1, height, 1)] });
  });
}

export function buildScene(spec: Spec): Built {
  const scene = new T.Scene();
  const built: Built = { scene, tags: [], hits: [] };
  lit(scene);
  if (spec.kind === 'thumb') {
    prop(scene, spec.food.look.model, 0, 0, 0, 1, 0.4, spec.food.look.colors);
    return built;
  }
  ground(scene);
  if (spec.kind === 'owners') {
    towers(scene, built, spec.towers);
    return built;
  }
  if (spec.kind === 'fridge') {
    fridge(scene, spec.foods);
    return built;
  }

  if (spec.kind === 'trail') {
    const lands = trailLayout(spec.stages);
    for (const { stage, x, z, side } of lands) {
      const i = STAGES.indexOf(stage);
      slab(scene, x, z, side, side, stage === 'farm' ? EDGES[0]! : STAGE_COLOURS[i]!);
      const size = Math.min(2.4, Math.max(0.5, side * 0.62));
      if (stage === 'farm') farm(scene, spec.food, x, z, side * 0.92, side * 0.92, 0);
      else if (stage === 'factory') prop(scene, 'factory', x, 0, z, size * 1.3, 0.4);
      else if (stage === 'packaging') cover(scene, spec.food.look.model, x - side / 2, z - side / 2, side, side, Math.max(0.7, side / 3), 0);
      else if (stage === 'transport') prop(scene, 'truck', x, 0, z, size * 1.4, 0.3);
      else if (stage === 'store') prop(scene, 'shop', x, 0, z, size * 1.2, 0.3);
      else prop(scene, 'fridge', x, 0, z, size * 1.3, 0.3);
      built.tags.push({ key: stage, stage, kg: spec.stages[stage], point: new T.Vector3(x + side / 2, -0.5, z + side / 2) });
    }
    const start = toGround(-0.6, lands[0]!.side * 0.42);
    if (lands.length > 1) ribbon(scene, [start, ...lands.slice(1).map((l): [number, number] => [l.x, l.z])]);
    return built;
  }

  const food = new Map(spec.items.map((i) => [i.key, i.food]));
  const plots = basketLayout(spec.items);
  slab(scene, 0, 0, 11, 11, '#2433c9', -0.1);
  plots.forEach((p, i) => {
    const gap = Math.min(0.14, p.w / 4, p.d / 4);
    const [w, d] = [p.w - gap, p.d - gap];
    const [x, z] = [p.x + p.w / 2, p.z + p.d / 2];
    const height = [0.5, 0.36, 0.6][i % 3]!;
    slab(scene, x, z, w, d, EDGES[i % EDGES.length]!, height);
    farm(scene, food.get(p.key)!, x, z, w * 0.92, d * 0.92, height);
    const at = (dx: number, dz: number, y: number) => new T.Vector3(x + (dx * w) / 2, y, z + (dz * d) / 2);
    built.hits.push({ key: p.key, points: [at(-1, -1, height), at(1, -1, height), at(1, 1, height), at(1, 1, -0.1), at(-1, 1, -0.1), at(-1, 1, height)] });
  });
  return built;
}
