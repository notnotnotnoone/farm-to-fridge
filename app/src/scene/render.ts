import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Stage } from '../../../shared/types.ts';
import { buildScene, type Spec } from './build.ts';

export type Picture = {
  url: string;
  width: number;
  height: number;
  tags: { key: string; stage?: Stage; kg?: number; x: number; y: number }[];
  hits: { key: string; points: string }[];
};

let shared: { renderer: T.WebGLRenderer; environment: T.Texture } | null | undefined;

// One renderer for the whole app. Null when the device has no WebGL.
function renderer() {
  if (shared === undefined && !document.createElement('canvas').getContext('webgl2')) shared = null;
  if (shared === undefined) {
    try {
      const made = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      made.shadowMap.enabled = true;
      made.shadowMap.type = T.PCFSoftShadowMap;
      made.setClearColor(0, 0);
      const pmrem = new T.PMREMGenerator(made);
      shared = { renderer: made, environment: pmrem.fromScene(new RoomEnvironment(), 0.04).texture };
      pmrem.dispose();
    } catch {
      shared = null;
    }
  }
  return shared;
}

// Draws one still frame with the camera fitted to whatever was built.
export function renderPicture(spec: Spec, width: number): Picture | null {
  const gl = renderer();
  if (!gl) return null;
  const { scene, tags, hits } = buildScene(spec);
  scene.environment = gl.environment;
  scene.environmentIntensity = 0.45;
  const thumb = spec.kind === 'thumb';

  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  if (thumb) camera.position.set(5, 6, 11);
  else camera.position.set(36, 51, 60);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  scene.updateMatrixWorld(true);

  const bounds = new T.Box3();
  const point = new T.Vector3();
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.userData.ground) return;
    const positions = o.geometry.getAttribute('position');
    const step = Math.max(1, Math.floor(positions.count / 300));
    for (let i = 0; i < positions.count; i += step) {
      bounds.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
    }
  });
  const pad = thumb ? 0.06 : 0.35;
  let [left, right, bottom, top] = [bounds.min.x - pad, bounds.max.x + pad * (thumb ? 1 : 2.4), bounds.min.y - pad, bounds.max.y + pad];
  if (thumb) {
    const size = Math.max(right - left, top - bottom);
    [left, right] = [(left + right - size) / 2, (left + right + size) / 2];
    [bottom, top] = [(bottom + top - size) / 2, (bottom + top + size) / 2];
  }
  Object.assign(camera, { left, right, top, bottom });
  camera.updateProjectionMatrix();

  const height = Math.round((width * (top - bottom)) / (right - left));
  gl.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  gl.renderer.setSize(width, height, false);
  gl.renderer.render(scene, camera);
  const url = gl.renderer.domElement.toDataURL('image/webp', 0.86);

  const onScreen = (v: T.Vector3) => {
    const p = v.clone().project(camera);
    return [(p.x + 1) * 50, (1 - p.y) * 50] as const;
  };
  const picture: Picture = {
    url, width, height,
    tags: tags.map(({ point: at, ...tag }) => {
      const [x, y] = onScreen(at);
      return { ...tag, x, y };
    }),
    hits: hits.map((h) => ({ key: h.key, points: h.points.map((v) => onScreen(v).join()).join(' ') })),
  };
  scene.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    }
    if (o instanceof T.DirectionalLight) o.shadow.dispose();
  });
  return picture;
}

const thumbs = new Map<string, string | null>();
export function thumbUrl(spec: Extract<Spec, { kind: 'thumb' }>): string | null {
  if (!thumbs.has(spec.food.id)) thumbs.set(spec.food.id, renderPicture(spec, 96)?.url ?? null);
  return thumbs.get(spec.food.id)!;
}
