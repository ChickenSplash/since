import * as THREE from 'three';
import { model } from '../models/models.ts';
import { uniforms } from './look.ts';
import type { Ride } from '../city/town.ts';

// A vehicle with its lights on.
export interface Lit { ride: Ride; x: number; z: number; r: number; grow: number }

// A picture of the light on one side of a vehicle, which stands at the bottom edge of it. at(x, y): how
// bright, 0 to 1, that far across (-1 to 1) and away (0 to 1).
function lightShape(rgb: number[], at: (x: number, y: number) => number) {
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = Math.max(0, at((x + 0.5) / N * 2 - 1, (y + 0.5) / N)); for (let k = 0; k < 3; k++) d[(y * N + x) * 4 + k] = v * rgb[k]; d[(y * N + x) * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// All the light on the ground, seen from above: the lamps, which stay put, and over them the vehicles,
// which don't, so it is drawn again whenever they have moved.
type Sheet<M extends THREE.Mesh = THREE.Mesh> = M & { material: THREE.MeshBasicMaterial };
export class LightMap {
  scene: THREE.Scene; camera: THREE.OrthographicCamera; lamps: Sheet; target: THREE.WebGLRenderTarget; stale?: boolean;
  sides: { m: Sheet<THREE.InstancedMesh>; way: number }[];
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(); this.camera.position.z = 1;
    const sheet = (map: THREE.Texture | null, blending: THREE.Blending) => new THREE.MeshBasicMaterial({ map, blending, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    this.lamps = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sheet(null, THREE.NoBlending)); this.scene.add(this.lamps);
    const ease = (v: number) => v * v * (3 - 2 * v), cone = (x: number, y: number, c: number) => Math.exp(-(((x - c) / (0.17 + y * 0.32)) ** 2));
    // Both start at the bumper: two beams ahead, and a red glow close behind.
    const front = lightShape([235, 192, 118], (x, y) => (cone(x, y, -0.24) + cone(x, y, 0.24)) * 0.72 * ease(Math.min(1, y * 7)) * (1 - y) ** 1.4 * ease(Math.min(1, (1 - Math.abs(x)) * 4)));
    const back = lightShape([190, 22, 34], (x, y) => ease(Math.max(0, 1 - Math.hypot(x, y))) * ease(Math.min(1, y * 6)));
    this.sides = ([[front, 1, 22, 32], [back, -1, 15, 11]] as [THREE.Texture, number, number, number][]).map(([map, way, wide, long]) => {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(wide, long).translate(0, long / 2, 0), sheet(map, THREE.AdditiveBlending), 256);
      m.material.side = THREE.DoubleSide; m.frustumCulled = false; m.renderOrder = 1; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); return { m, way };
    });
    this.target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, generateMipmaps: false }); uniforms.uPools.value = this.target.texture;
  }
  open(lamps: [x: number, z: number][]) {
    const { t, x0, z0, w, d } = lampMap(lamps), k = Math.min(1, 2048 / Math.max(w, d));
    this.lamps.material.map?.dispose(); this.lamps.material.map = t; this.lamps.material.needsUpdate = true;
    this.lamps.scale.set(w, d, 1); this.lamps.position.set(x0 + w / 2, z0 + d / 2, 0);
    Object.assign(this.camera, { left: x0, right: x0 + w, bottom: z0, top: z0 + d }); this.camera.updateProjectionMatrix();
    this.target.setSize(Math.ceil(w * k), Math.ceil(d * k)); uniforms.uPoolBox.value.set(x0, z0, 1 / w, 1 / d); this.stale = true;
  }
  cars(list: Lit[]) {
    let n = 0;
    for (const c of list) {
      if (n === 256) break;
      const s = Math.sin(c.r), o = Math.cos(c.r), half = model(c.ride).depth / 2 - 0.5, k = Math.min(1, Math.max(0.01, c.grow));
      for (const { m, way } of this.sides) { const M = m.instanceMatrix.array, i = n * 16; M.fill(0, i, i + 16); M[i] = o * k; M[i + 1] = -s * k; M[i + 4] = s * way * k; M[i + 5] = o * way * k; M[i + 10] = 1; M[i + 12] = c.x + s * half * way; M[i + 13] = c.z + o * half * way; M[i + 15] = 1; }
      n++;
    }
    for (const { m } of this.sides) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
    this.stale = true;
  }
  draw(renderer: THREE.WebGLRenderer) {
    if (!this.stale || uniforms.uLamps.value <= 0.01) return;
    const shadows = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;      // those are for the real picture
    renderer.setRenderTarget(this.target); renderer.render(this.scene, this.camera); renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate = shadows; this.stale = false;
  }
}
// The light from every lamp. lamps: [x, z]. Also says where on the ground it lies.
function lampMap(lamps: [x: number, z: number][]) {
  const R = 48, xs = lamps.map((l) => l[0]), zs = lamps.map((l) => l[1]), x0 = Math.min(...xs, 0) - R - 8, z0 = Math.min(...zs, 0) - R - 8, w = Math.max(...xs, 0) + R + 8 - x0, d = Math.max(...zs, 0) + R + 8 - z0;
  const k = Math.min(0.5, 1024 / Math.max(w, d)), c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(d * k);
  const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
  for (const [x, z] of lamps) {
    const a = (x - x0) * k, b = (z - z0) * k, r = g.createRadialGradient(a, b, 0, a, b, R * k);
    r.addColorStop(0, 'rgba(255,190,100,.75)'); r.addColorStop(0.5, 'rgba(255,170,80,.28)'); r.addColorStop(1, 'rgba(255,160,70,0)');
    g.fillStyle = r; g.fillRect(a - R * k, b - R * k, R * k * 2, R * k * 2);
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return { t, x0, z0, w: c.width / k, d: c.height / k };
}
