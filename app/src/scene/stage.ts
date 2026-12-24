import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Stage as FoodStage } from '../../../shared/types.ts';
import { buildScene, type Built, type Spec } from './build.ts';
import { ease, pop, type Piece } from './kit.ts';
import { settleTags, type Rect } from './layout.ts';

export type Picture = {
  ratio: number;
  tags: { key: string; stage?: FoodStage; kg?: number }[];
  hits: { key: string; points: string }[];
};
type Box = { l: number; r: number; b: number; t: number };
// Where a piece of ground was on the page, so the next scene can pick it up from there.
type Seen = { x: number; y: number; w: number; d: number };

const IDLE_FOR = 25; // Seconds of small movements after the last touch, to spare the battery.
const TURN = 0.62; // The furthest a drag can turn the land, in radians.
const still = matchMedia('(prefers-reduced-motion: reduce)');
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

class LiveStage {
  readonly canvas: HTMLCanvasElement;
  private gl: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
  private sun = new T.DirectionalLight('#fff', 1.6);
  private pivot = new T.Group();
  private world = new T.Group();
  private built: Built | null = null;
  private fit: Box = { l: -1, r: 1, b: -1, t: 1 };
  private boxes = new Map<Piece, Box>();
  private carried = new Map<Piece, { x: number; z: number; sx: number; sz: number }>();
  private seen = new Map<string, Seen>();
  private host: HTMLElement | null = null;
  private frame: HTMLElement | null = null;
  private nudges: { dx: number; dy: number }[] = [];
  private page = { left: 0, top: 0 };
  private perPixel = 1;
  private at = 99;
  private time = 0;
  private last = 0;
  private drawn = 0;
  private raf = 0;
  private lastTouch = 0;
  private visible = true;
  private yaw = 0;
  private spin = 0;
  private far = TURN;
  private lean = 0;
  private grab: { id: number; x: number; from: number; moved: boolean } | null = null;
  private watchSize = new ResizeObserver(() => this.place(false));
  private watchView = new IntersectionObserver(([e]) => {
    this.visible = !!e?.isIntersecting;
    this.wake();
  });

  constructor() {
    this.gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.canvas = this.gl.domElement;
    this.canvas.className = 'land';
    this.canvas.setAttribute('role', 'img');
    this.gl.setClearColor(0, 0);
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = T.PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    const light = new T.PMREMGenerator(this.gl);
    this.scene.environment = light.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.6;
    light.dispose();

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 2.5;
    const ground = new T.Mesh(new T.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: '#161f9e', opacity: 0.42 }));
    ground.position.y = -0.6;
    ground.receiveShadow = true;
    this.pivot.add(this.world);
    this.scene.add(this.sun, this.sun.target, new T.HemisphereLight('#fff', '#b9bcff', 0.5), ground, this.pivot);
    this.camera.position.set(36, 51, 60);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();

    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => this.wake());
    const touched = (e: Event) => {
      this.lastTouch = performance.now();
      if (this.host) {
        const r = this.canvas.getBoundingClientRect();
        this.page = { left: r.left, top: r.top };
        // The land leans a little towards a mouse.
        if (e instanceof PointerEvent && e.pointerType === 'mouse') {
          const x = (e.clientX - r.left) / r.width;
          this.lean = x > 0 && x < 1 ? (x - 0.5) * 0.14 : 0;
        }
      }
      this.wake();
    };
    for (const kind of ['pointerdown', 'keydown', 'scroll', 'pointermove']) addEventListener(kind, touched, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => this.wake());
    still.addEventListener('change', () => this.wake());
  }

  // Builds the scene for a spec and says how much room it needs. `place` puts it on the page.
  show(spec: Spec, label: string): Picture {
    const before = this.remember();
    this.clear();
    const built = (this.built = buildScene(spec));
    for (const p of built.pieces) this.world.add(p.make());
    if (built.loose.length) this.world.add(...built.loose);
    this.pose(99, 0);
    this.measure(built);
    this.seen = before;
    this.at = -1;
    this.yaw = this.spin = 0;
    this.canvas.setAttribute('aria-label', label);
    const { l, r, b, t } = this.fit;
    const percent = (p: readonly [number, number, number]) => {
      const v = this.look(...p);
      return `${(((v.x - l) / (r - l)) * 100).toFixed(2)},${(((t - v.y) / (t - b)) * 100).toFixed(2)}`;
    };
    return {
      ratio: (r - l) / (t - b),
      tags: built.tags.map(({ key, stage, kg }) => ({ key, stage, kg })),
      hits: built.hits.map((h) => ({ key: h.key, points: h.points.map(percent).join(' ') })),
    };
  }

  // Puts the canvas behind everything in `host`, lined up so the land fills `frame`.
  place(arrive: boolean, host = this.host, frame = this.frame) {
    if (!host || !frame || !this.built) return;
    if (host !== this.host || frame !== this.frame) {
      this.leave();
      this.host = host;
      this.frame = frame;
      host.prepend(this.canvas);
      host.addEventListener('pointerdown', this.press);
      host.addEventListener('click', this.swallow, true);
      this.watchSize.observe(host);
      this.watchSize.observe(frame);
      this.watchView.observe(this.canvas);
    }
    const outer = host.getBoundingClientRect();
    const inner = frame.getBoundingClientRect();
    if (!outer.width || !inner.width) return;
    this.page = { left: outer.left, top: outer.top };
    const k = (this.perPixel = (this.fit.r - this.fit.l) / inner.width);
    const left = this.fit.l - (inner.left - outer.left) * k;
    const top = this.fit.t + (inner.top - outer.top) * k;
    Object.assign(this.camera, { left, top, right: left + outer.width * k, bottom: top - outer.height * k });
    this.camera.updateProjectionMatrix();
    this.gl.setPixelRatio(Math.min(2, devicePixelRatio));
    this.gl.setSize(outer.width, outer.height, false);
    this.settle();
    if (arrive) {
      this.pickUp();
      // What was already on the page stays fully grown, even if a frame was drawn before this.
      for (const p of this.carried.keys()) for (const c of p.crowds.values()) c.pose(99, 0);
      this.at = still.matches ? 99 : 0;
      this.last = performance.now();
      this.lastTouch = this.last;
    }
    this.draw();
    this.wake();
  }

  leave() {
    if (!this.host) return;
    this.watchSize.disconnect();
    this.watchView.disconnect();
    this.host.removeEventListener('pointerdown', this.press);
    this.host.removeEventListener('click', this.swallow, true);
    this.canvas.remove();
    this.host = this.frame = null;
    this.visible = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  // Lifts one plot, tower or food, for whatever the pointer is over in the list.
  lift(key: string | null) {
    for (const p of this.built?.pieces ?? []) p.lift = key !== null && p.key.endsWith(`:${key}`) ? 1 : 0;
    this.wake();
  }

  private look(x: number, y: number, z: number) {
    return new T.Vector3(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
  }

  private remember() {
    const seen = new Map<string, Seen>();
    const { left, top } = this.camera;
    for (const p of this.built?.pieces ?? []) {
      if (!p.ground || seen.has(p.key)) continue;
      const v = this.look(p.ground.x, 0, p.ground.z);
      seen.set(p.key, {
        x: this.page.left + (v.x - left) / this.perPixel, y: this.page.top + (top - v.y) / this.perPixel,
        w: p.ground.w / this.perPixel, d: p.ground.d / this.perPixel,
      });
    }
    return seen;
  }

  // Works out where each piece the last scene also had should start from.
  private pickUp() {
    this.carried.clear();
    if (still.matches) return;
    const e = this.camera.matrixWorldInverse.elements;
    const [ax, az, bx, bz] = [e[0]!, e[8]!, e[1]!, e[9]!];
    const det = ax * bz - az * bx;
    for (const p of this.built!.pieces) {
      const old = this.seen.get(p.key);
      if (!old || !p.ground) continue;
      const v = this.look(p.ground.x, 0, p.ground.z);
      const dx = this.camera.left + (old.x - this.page.left) * this.perPixel - v.x;
      const dy = this.camera.top - (old.y - this.page.top) * this.perPixel - v.y;
      this.carried.set(p, {
        x: (dx * bz - az * dy) / det, z: (ax * dy - bx * dx) / det,
        sx: (old.w * this.perPixel) / p.ground.w, sz: (old.d * this.perPixel) / p.ground.d,
      });
    }
    this.seen.clear();
  }

  private measure(built: Built) {
    this.world.position.set(0, 0, 0);
    this.pivot.position.set(0, 0, 0);
    this.pivot.rotation.y = 0;
    this.scene.updateMatrixWorld(true);
    const all = new T.Box3();
    const ground = new T.Box3();
    const [v, m] = [new T.Vector3(), new T.Matrix4()];
    this.boxes.clear();
    const include = (o: T.Object3D, into: T.Box3) => {
      if (!(o instanceof T.Mesh) || !o.visible || o.userData.extra) return;
      const p = o.geometry.getAttribute('position');
      const many = o instanceof T.InstancedMesh ? o.count : 1;
      const step = Math.max(1, Math.floor(p.count / (many > 1 ? 40 : 400)));
      for (let k = 0; k < many; k++) {
        m.copy(o.matrixWorld);
        if (o instanceof T.InstancedMesh) {
          const own = new T.Matrix4();
          o.getMatrixAt(k, own);
          m.multiply(own);
        }
        for (let i = 0; i < p.count; i += step) {
          v.fromBufferAttribute(p, i).applyMatrix4(m);
          ground.expandByPoint(v);
          into.expandByPoint(v.applyMatrix4(this.camera.matrixWorldInverse));
        }
      }
    };
    for (const piece of built.pieces) {
      const own = new T.Box3();
      piece.group.traverse((o) => include(o, own));
      this.boxes.set(piece, { l: own.min.x, r: own.max.x, b: own.min.y, t: own.max.y });
      all.union(own);
    }
    for (const o of built.loose) include(o, all);
    this.fit = { l: all.min.x - 0.25, r: all.max.x + built.right, b: all.min.y - 0.35, t: all.max.y + 0.25 };

    // Turn about the middle, and aim the light so its shadows stay sharp whatever the size.
    const c = ground.getCenter(new T.Vector3());
    this.pivot.position.set(c.x, 0, c.z);
    this.world.position.set(-c.x, 0, -c.z);
    const reach = ground.getSize(new T.Vector3()).length() / 2 + 2;
    // Long, narrow land swings off the screen sooner, so it turns less.
    this.far = Math.min(TURN, (0.36 * (this.fit.r - this.fit.l)) / reach);
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).add(new T.Vector3(-10, 18, 5).normalize().multiplyScalar(reach + 20));
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 2 + 60 });
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  private toFrame(x: number, y: number) {
    return { x: (x - this.fit.l) / this.perPixel, y: (this.fit.t - y) / this.perPixel };
  }
  private get labels() {
    return this.frame ? [...this.frame.querySelectorAll<HTMLElement>('[data-tag]')] : [];
  }

  // Finds a clear spot for every label once, at rest. A turn then moves them all together.
  private settle() {
    const labels = this.labels;
    const frame = { w: this.frame!.clientWidth, h: this.frame!.clientHeight };
    const tags = this.built!.tags;
    const rects = tags.map((t, i): Rect => {
      const p = this.toFrame(...(this.look(...t.point).toArray().slice(0, 2) as [number, number]));
      const [w, h] = [labels[i]?.offsetWidth ?? 80, labels[i]?.offsetHeight ?? 28];
      return { x: Math.min(frame.w - w - 4, Math.max(4, p.x - w / 2)), y: p.y + (t.over ? -h / 2 : 2), w, h };
    });
    const solid = [...this.boxes].filter(([p]) => p.key.startsWith('stage:') || p.key.startsWith('own:')).map(([, b]): Rect => {
      const a = this.toFrame(b.l, b.t);
      const z = this.toFrame(b.r, b.b);
      // The pads are diamonds, so their corners are free for a label.
      return { x: a.x + (z.x - a.x) * 0.12, y: a.y, w: (z.x - a.x) * 0.76, h: (z.y - a.y) * 0.8 };
    });
    const moved = settleTags(rects, solid, frame);
    this.nudges = rects.map((r, i) => {
      const p = this.toFrame(...(this.look(...tags[i]!.point).toArray().slice(0, 2) as [number, number]));
      return { dx: r.x + r.w / 2 - p.x + moved[i]!.dx, dy: r.y - p.y + moved[i]!.dy };
    });
    labels.forEach((el, i) => el.style.setProperty('--at', `${still.matches ? 0 : (tags[i]?.delay ?? 0)}s`));
  }

  private label() {
    const v = new T.Vector3();
    this.labels.forEach((el, i) => {
      const tag = this.built!.tags[i];
      if (!tag) return;
      // A label rides up with the patch it names.
      const raised = tag.over ? (this.built!.pieces.find((p) => p.key === `land:${tag.key}`)?.raised ?? 0) : 0;
      this.world.localToWorld(v.set(tag.point[0], tag.point[1] + raised * 0.6, tag.point[2])).applyMatrix4(this.camera.matrixWorldInverse);
      const p = this.toFrame(v.x, v.y);
      const n = this.nudges[i] ?? { dx: 0, dy: 0 };
      el.style.left = `${p.x + (el.dataset.tag === 'aim' ? 0 : n.dx)}px`;
      el.style.top = `${p.y + (el.dataset.tag === 'aim' ? 0 : n.dy)}px`;
    });
  }

  // Poses everything for `at` seconds after arrival.
  private pose(at: number, time: number) {
    const b = this.built!;
    for (const p of b.pieces) {
      const g = p.group;
      if (p.enter !== 'none') {
        const from = this.carried.get(p);
        const t = at - p.delay;
        const c = p.ground ?? { x: 0, z: 0, w: 1, d: 1 };
        let [sx, sy, sz, dx, dy, dz] = [1, 1, 1, 0, 0, 0];
        let base = -0.6;
        if (from) {
          const u = smooth(at / 0.75);
          sx = from.sx + (1 - from.sx) * u;
          sz = from.sz + (1 - from.sz) * u;
          sy = Math.sqrt(from.sx * from.sz) * (1 - u) + u;
          dx = from.x * (1 - u);
          dz = from.z * (1 - u);
        } else if (p.enter === 'grow') sx = sy = sz = pop(t * 1.15);
        else if (p.enter === 'rise') {
          sy = pop(t * 1.1);
          sx = sz = 0.82 + 0.18 * ease(t / 0.5);
        } else if (p.enter === 'drop') {
          const u = ease(t / 0.62);
          dy = 6 * (1 - u);
          sx = sy = sz = t <= 0 ? 0 : 0.7 + 0.3 * u;
        } else {
          sx = sy = sz = pop(t * 1.3);
          base = (p.crowds.values().next().value?.spots[0]?.p[1] ?? 0) as number;
        }
        [sx, sy, sz] = [Math.max(sx, 0.0001), Math.max(sy, 0.0001), Math.max(sz, 0.0001)];
        g.scale.set(sx, sy, sz);
        g.position.set(c.x * (1 - sx) + dx, base * (1 - sy) + dy + p.raised * 0.6, c.z * (1 - sz) + dz);
      }
      const landed = this.carried.has(p) ? 99 : at - p.delay - (p.enter === 'drop' ? 0.12 : 0);
      for (const c of p.crowds.values()) if (landed < c.lastArrival + 1.4 || (time && c.lively) || at >= 99) c.pose(landed, time);
    }
    for (const tick of b.ticks) tick(at, time);
  }

  private wake() {
    if (!this.raf && this.host && this.visible && !document.hidden) this.raf = requestAnimationFrame(this.step);
  }

  private step = (now: number) => {
    this.raf = 0;
    if (!this.host || !this.built) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    const quiet = still.matches;
    const arriving = this.at < this.built.settles;
    const idle = !quiet && now - this.lastTouch < IDLE_FOR * 1000;
    let busy = arriving || !!this.grab;

    for (const p of this.built.pieces) {
      const gap = p.lift - p.raised;
      if (Math.abs(gap) > 0.002) {
        p.raised += quiet ? gap : gap * (1 - Math.exp(-dt * 16));
        busy = true;
      }
    }
    if (!this.grab) {
      const rest = quiet ? 0 : this.lean;
      this.spin += (-70 * (this.yaw - rest) - 13 * this.spin) * dt;
      this.yaw += this.spin * dt;
      if (Math.abs(this.yaw - rest) + Math.abs(this.spin) > 0.002) busy = true;
      else this.yaw = rest;
    }
    // Small movements don't need every frame.
    if (!busy && now - this.drawn < 30) {
      this.raf = requestAnimationFrame(this.step);
      return;
    }
    this.last = now;
    this.at += dt;
    if (idle) this.time += dt;
    this.draw();
    this.drawn = now;
    if (busy || idle) this.wake();
  };

  private draw() {
    if (!this.host || !this.built) return;
    // `time` starts at 1 so a scene never opens on the still pose while it is moving.
    this.pose(this.at, still.matches ? 0 : this.time + 1);
    this.pivot.rotation.y = this.yaw;
    this.pivot.updateMatrixWorld(true);
    this.label();
    this.gl.shadowMap.needsUpdate = true;
    this.gl.render(this.scene, this.camera);
  }

  private press = (e: PointerEvent) => {
    if (e.button || this.grab || (e.target as Element).closest('button:not([data-tag]), a, input, video')) return;
    this.grab = { id: e.pointerId, x: e.clientX, from: this.yaw, moved: false };
    addEventListener('pointermove', this.turn);
    addEventListener('pointerup', this.release);
    addEventListener('pointercancel', this.release);
  };
  private turn = (e: PointerEvent) => {
    if (e.pointerId !== this.grab?.id) return;
    const by = e.clientX - this.grab.x;
    if (Math.abs(by) > 6) this.grab.moved = true;
    if (!this.grab.moved) return;
    const before = this.yaw;
    // The land resists more the further it is turned.
    this.yaw = this.far * Math.tanh((this.grab.from + by * 0.006) / this.far);
    this.spin = (this.yaw - before) * 40;
    this.wake();
  };
  private release = (e: PointerEvent) => {
    if (e.pointerId !== this.grab?.id) return;
    const { moved } = this.grab;
    this.grab = null;
    this.justTurned = moved;
    setTimeout(() => (this.justTurned = false));
    removeEventListener('pointermove', this.turn);
    removeEventListener('pointerup', this.release);
    removeEventListener('pointercancel', this.release);
    this.wake();
  };
  private justTurned = false;
  // A drag that ends on a plot is not a tap on it.
  private swallow = (e: MouseEvent) => {
    if (!this.justTurned) return;
    e.stopPropagation();
    e.preventDefault();
  };

  private clear() {
    for (const p of this.built?.pieces ?? []) for (const c of p.crowds.values()) c.mesh.dispose();
    this.world.traverse((o) => {
      if (o instanceof T.Mesh && o.userData.own) o.geometry.dispose();
      if (o instanceof T.InstancedMesh && o.userData.extra) o.dispose();
    });
    this.world.clear();
    this.carried.clear();
    this.built = null;
  }
}

let made: LiveStage | null | undefined;
// One stage for the whole app. Null when the device has no WebGL.
export function liveStage(): LiveStage | null {
  if (made === undefined) {
    try {
      made = document.createElement('canvas').getContext('webgl2') ? new LiveStage() : null;
    } catch {
      made = null;
    }
  }
  return made;
}
export type { LiveStage };
