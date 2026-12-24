import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Food } from '../../../shared/types.ts';
import { paint } from './kit.ts';
import { product } from './props.ts';

const SIZE = 144; // Sharp at 44px on a phone.
let studio: { gl: T.WebGLRenderer; scene: T.Scene; camera: T.OrthographicCamera; mesh: T.Mesh } | null | undefined;

function open() {
  if (studio !== undefined) return studio;
  if (!document.createElement('canvas').getContext('webgl2')) return (studio = null);
  try {
    const gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    gl.setClearColor(0, 0);
    gl.setSize(SIZE, SIZE, false);
    const scene = new T.Scene();
    const light = new T.PMREMGenerator(gl);
    scene.environment = light.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.6;
    light.dispose();
    const sun = new T.DirectionalLight('#fff', 1.6);
    sun.position.set(-4, 7, 6);
    const mesh = new T.Mesh(new T.BufferGeometry(), paint.clone());
    mesh.rotation.y = 0.3;
    scene.add(sun, new T.HemisphereLight('#fff', '#d5d2ff', 0.75), mesh);
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
    camera.position.set(5, 6, 11);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    studio = { gl, scene, camera, mesh };
  } catch {
    studio = null;
  }
  return studio;
}

async function photograph(food: Food): Promise<string | null> {
  const s = open();
  if (!s) return null;
  const geometry = product(food).build();
  s.mesh.geometry = geometry;
  s.mesh.updateMatrixWorld(true);
  const bounds = new T.Box3();
  const v = new T.Vector3();
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) bounds.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(s.mesh.matrixWorld).applyMatrix4(s.camera.matrixWorldInverse));
  const half = Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y) / 2 + 0.05;
  const c = bounds.getCenter(v);
  Object.assign(s.camera, { left: c.x - half, right: c.x + half, top: c.y + half, bottom: c.y - half });
  s.camera.updateProjectionMatrix();
  s.gl.render(s.scene, s.camera);
  geometry.dispose();
  // Packing the picture up happens off the main thread.
  const file = await new Promise<Blob | null>((done) => s.gl.domElement.toBlob(done, 'image/webp', 0.9));
  return file && URL.createObjectURL(file);
}

// One at a time between frames, so a long list never holds up typing.
const taken = new Map<string, Promise<string | null>>();
let line: Promise<unknown> = Promise.resolve();
// Opened while nothing is moving, so the first list doesn't pay for it.
export const warmUp = () => void open();
export function thumbUrl(food: Food): Promise<string | null> {
  let url = taken.get(food.id);
  if (!url) {
    url = line.then(() => new Promise((next) => setTimeout(next, 16))).then(() => photograph(food)).catch(() => null);
    line = url;
    taken.set(food.id, url);
  }
  return url;
}
