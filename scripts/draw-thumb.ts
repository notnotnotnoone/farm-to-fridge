// Runs in the browser page that build-thumbs.ts opens. Draws one food and returns the picture.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { paint } from '../app/src/scene/kit.ts';
import { product } from '../app/src/scene/props.ts';
import type { Food } from '../shared/types.ts';

const SIZE = 168; // Sharp at 44px on any phone, and good enough at 84px.
const gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.setClearColor(0, 0);
gl.setSize(SIZE, SIZE, false);
const scene = new T.Scene();
scene.environment = new T.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;
const sun = new T.DirectionalLight('#fff', 1.6);
sun.position.set(-4, 7, 6);
const mesh = new T.Mesh(new T.BufferGeometry(), paint);
mesh.rotation.y = 0.3;
scene.add(sun, new T.HemisphereLight('#fff', '#d5d2ff', 0.75), mesh);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
camera.position.set(5, 6, 11);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();

export function drawThumb(food: Food): string {
  mesh.geometry.dispose();
  mesh.geometry = product(food).build();
  mesh.updateMatrixWorld(true);
  const bounds = new T.Box3();
  const v = new T.Vector3();
  const p = mesh.geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) bounds.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
  const half = Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y) / 2 + 0.05;
  const c = bounds.getCenter(v);
  Object.assign(camera, { left: c.x - half, right: c.x + half, top: c.y + half, bottom: c.y - half });
  camera.updateProjectionMatrix();
  gl.render(scene, camera);
  return gl.domElement.toDataURL('image/webp', 0.88);
}
