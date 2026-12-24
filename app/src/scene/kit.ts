import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type V3 = [number, number, number];
export type Place = { p?: V3; r?: V3; s?: number | V3 };
export type Paint = string | ((x: number, y: number, z: number) => string);

const matrixOf = ({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Place) =>
  new T.Matrix4().compose(
    new T.Vector3(...p),
    new T.Quaternion().setFromEuler(new T.Euler(...r)),
    typeof s === 'number' ? new T.Vector3(s, s, s) : new T.Vector3(...s),
  );

// Everything in a scene shares one material, with the colour kept on each vertex.
// A cow or a whole field is then a single draw, which keeps phones smooth.
export const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
export const sheet = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: T.DoubleSide });

export class Shape {
  private positions: number[] = [];
  private normals: number[] = [];
  private colours: number[] = [];
  private index: number[] = [];

  put(geometry: T.BufferGeometry, colour: Paint, place: Place | T.Matrix4 = {}): this {
    const matrix = place instanceof T.Matrix4 ? place : matrixOf(place);
    const normal = new T.Matrix3().getNormalMatrix(matrix);
    const p = geometry.getAttribute('position');
    const n = geometry.getAttribute('normal');
    const from = this.positions.length / 3;
    const v = new T.Vector3();
    const tint = new T.Color(typeof colour === 'string' ? colour : '#fff');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (typeof colour !== 'string') tint.set(colour(v.x, v.y, v.z));
      v.applyMatrix4(matrix);
      this.positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(normal).normalize();
      this.normals.push(v.x, v.y, v.z);
      this.colours.push(tint.r, tint.g, tint.b);
    }
    if (geometry.index) for (let i = 0; i < geometry.index.count; i++) this.index.push(from + geometry.index.getX(i));
    else for (let i = 0; i < p.count; i++) this.index.push(from + i);
    geometry.dispose();
    return this;
  }
  box(w: number, h: number, d: number, r: number, colour: Paint, place?: Place) {
    return this.put(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), colour, place);
  }
  can(top: number, bottom: number, h: number, colour: Paint, place?: Place, sides = 16) {
    return this.put(new T.CylinderGeometry(top, bottom, h, sides), colour, place);
  }
  ball(r: number, colour: Paint, place?: Place, detail = 2) {
    return this.put(new T.IcosahedronGeometry(r, detail), colour, place);
  }
  egg(r: number, colour: Paint, place?: Place) {
    return this.put(new T.SphereGeometry(r, 18, 14), colour, place);
  }
  lathe(outline: [number, number][], colour: Paint, place?: Place, sides = 36) {
    return this.put(new T.LatheGeometry(outline.map((q) => new T.Vector2(...q)), sides), colour, place);
  }
  prism(outline: [number, number][], depth: number, bevel: number, colour: Paint, place?: Place) {
    const shape = new T.Shape(outline.map((q) => new T.Vector2(...q)));
    return this.put(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }), colour, place);
  }
  // A model from the food library, painted into this shape.
  model(group: T.Object3D, place: Place = {}) {
    const outer = matrixOf(place);
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const material = o.material as T.MeshStandardMaterial;
      this.put(o.geometry, `#${material.color.getHexString()}`, outer.clone().multiply(o.matrixWorld));
      material.dispose();
    });
    return this;
  }
  get empty() {
    return !this.index.length;
  }
  build(): T.BufferGeometry {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3));
    g.setIndex(this.index);
    return g;
  }
}

// Bands of colour from the bottom of a shape to its top, sized by share.
export const bands = (low: number, high: number, list: [string, number][]) => {
  const total = list.reduce((a, b) => a + b[1], 0);
  return (at: number) => {
    let left = ((at - low) / (high - low)) * total;
    for (const [colour, share] of list) if ((left -= share) <= 0) return colour;
    return list.at(-1)![0];
  };
};

export const shade = (colour: string, by: number) => `#${new T.Color(colour).multiplyScalar(by).getHexString()}`;

// The same scatter every time, so a farm never rearranges itself.
export function dice(seed = 7) {
  let at = seed;
  const roll = () => (at = (at * 16807) % 2147483647) / 2147483647;
  return { roll, jitter: (v: number) => (roll() - 0.5) * v };
}

// A small overshoot that settles: how things in this world arrive.
export const pop = (t: number) => (t <= 0 ? 0 : t >= 1.2 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(8.5 * t));
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 4);

export type Life = 'graze' | 'peck' | 'sway';
type Spot = { p: V3; turn: number; size: number; delay: number; life?: Life; phase: number; tilt: number };

// Copies of one prop, drawn together. Each can arrive late and move on its own.
export class Crowd {
  spots: Spot[] = [];
  mesh!: T.InstancedMesh;
  private geometry: T.BufferGeometry;
  constructor(geometry: T.BufferGeometry) {
    this.geometry = geometry;
  }
  get lively() {
    return this.spots.some((s) => s.life);
  }
  get lastArrival() {
    return Math.max(0, ...this.spots.map((s) => s.delay));
  }
  make() {
    this.mesh = new T.InstancedMesh(this.geometry, paint, this.spots.length);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.pose(99, 0);
    return this.mesh;
  }
  // `arrived` is seconds since the group landed; `time` drives the small movements, 0 when still.
  pose(arrived: number, time: number) {
    const o = scratch;
    this.spots.forEach((s, i) => {
      const grown = pop((arrived - s.delay) * 1.5);
      o.position.set(...s.p);
      o.rotation.set(0, s.turn, s.tilt);
      o.scale.setScalar(Math.max(0.0001, s.size * grown));
      if (time && s.life) {
        const w = time + s.phase * 9;
        if (s.life === 'sway') {
          o.rotation.z += Math.sin(w * 1.1) * 0.035;
          o.rotation.x = Math.cos(w * 0.9) * 0.025;
        } else if (s.life === 'peck') {
          const beat = (w * 0.55) % 1;
          if (beat < 0.24) o.rotation.z -= Math.abs(Math.sin((beat / 0.24) * Math.PI * 2)) * 0.42;
          o.rotation.y += Math.sin(w * 0.5) * 0.25;
        } else {
          o.rotation.y += Math.sin(w * 0.35) * 0.22;
          o.position.y += Math.max(0, Math.sin(w * 1.7) - 0.86) * 0.7 * s.size;
        }
      }
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const scratch = new T.Object3D();

export type Entrance = 'grow' | 'drop' | 'rise' | 'pop' | 'none';
export type Ground = { x: number; z: number; w: number; d: number };

// One thing that arrives, lifts and moves as a whole: a plot, a tower, a food on a shelf.
export class Piece {
  readonly group = new T.Group();
  readonly shape = new Shape();
  readonly crowds = new Map<string, Crowd>();
  readonly key: string;
  readonly enter: Entrance;
  readonly delay: number;
  readonly ground: Ground | null;
  lift = 0;
  raised = 0;
  constructor(key: string, enter: Entrance, delay = 0, ground: Ground | null = null) {
    this.key = key;
    this.enter = enter;
    this.delay = delay;
    this.ground = ground;
  }
  crowd(name: string, make: () => Shape, p: V3, size = 1, turn = 0, more: { life?: Life; delay?: number; tilt?: number } = {}) {
    let c = this.crowds.get(name);
    if (!c) this.crowds.set(name, (c = new Crowd(shared(name, make))));
    c.spots.push({ p, size, turn, phase: (c.spots.length * 0.37) % 1, delay: more.delay ?? 0, life: more.life, tilt: more.tilt ?? 0 });
  }
  make() {
    if (!this.shape.empty) {
      const mesh = new T.Mesh(this.shape.build(), paint);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.own = true;
      this.group.add(mesh);
    }
    for (const c of this.crowds.values()) this.group.add(c.make());
    return this.group;
  }
}

// Props are built once and reused by every scene.
const library = new Map<string, T.BufferGeometry>();
export function shared(name: string, make: () => Shape) {
  let g = library.get(name);
  if (!g) library.set(name, (g = make().build()));
  return g;
}
