// Drawing many of the same model at once, each only while in sight and only as finely as can be seen.
import * as THREE from 'three';
import { model } from '../models/models.js';
import { material } from './look.js';

export const WHITE = new THREE.Color(1, 1, 1);
export const O = new THREE.Object3D();
const colour = (c) => (c ? new THREE.Color(c) : WHITE);

// items: { x, y, z, r (turn), a, b (tints), seed, sy (height scale) }
export function batch(name, items, { shadow = true, moving = false, look = material } = {}) {
  const src = model(name).geometry, g = new THREE.BufferGeometry();
  for (const k in src.attributes) if (k !== 'out') g.setAttribute(k, src.attributes[k]);
  g.setIndex(src.index);
  const A = new Float32Array(items.length * 3), B = new Float32Array(items.length * 3), S = new Float32Array(items.length);
  const mesh = new THREE.InstancedMesh(g, look, items.length);
  items.forEach((it, i) => {
    colour(it.a).toArray(A, i * 3); colour(it.b).toArray(B, i * 3); S[i] = it.seed ?? 0;
    place(mesh, i, it);
  });
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 3));
  g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 3));
  g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(S, 1));
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  mesh.userData.items = items; mesh.userData.name = name;
  if (moving) { mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  return mesh;
}
export function place(mesh, i, it) {
  O.position.set(it.x, it.y ?? 0, it.z);
  O.rotation.set(0, it.r ?? 0, it.lean ?? 0);
  const k = it.sc ?? 1;
  O.scale.set(k, k * (it.sy ?? 1), k);
  O.updateMatrix();
  mesh.setMatrixAt(i, O.matrix);
}
// Lets go of what a geometry has to itself, and leaves alone what it shares with others of its model.
export function drop(mesh) { const g = mesh.geometry; g.setIndex(null); for (const k of ['position', 'normal', 'color', 'kind', 'out_']) if (g.attributes[k]) g.deleteAttribute(k); g.dispose(); mesh.dispose?.(); }

// ---- what can be seen, and how well ---------------------------------------------------------
// Things far away are drawn from coarser models, and things out of view not at all.
export class Eye {
  constructor() { this.frustum = new THREE.Frustum(); this.at = new THREE.Vector3(); this.way = new THREE.Quaternion(); this.detail = 2.6; this.spare = Infinity; }
  // height: of the picture, in pixels of the screen
  set(camera, height) {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(M4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.at.setFromMatrixPosition(camera.matrixWorld); this.way.setFromRotationMatrix(camera.matrixWorld);
    this.zoom = height / (2 * Math.tan(camera.fov * Math.PI / 360));
  }
  away(x, y, z) { return Math.hypot(x - this.at.x, y - this.at.y, z - this.at.z); }
  sees(x, y, z, r) { for (const { normal: n, constant } of this.frustum.planes) if (n.x * x + n.y * y + n.z * z + constant < -r) return false; return true; }
  // The coarsest level whose voxels are still no bigger than `detail` pixels.
  level(m, away) {
    const px = m.scale * this.zoom / Math.max(1, away), want = m.plain ? 0 : px * 4 <= this.detail ? 2 : px * 2 <= this.detail ? 1 : 0;
    if (m.made[want]) return want;
    // Making one takes a moment, so only a few are made in any frame. Until then the next best does.
    const near = m.ready(want);
    if (near >= 0 && this.spare <= 0) { this.short = true; return near; }
    const began = performance.now(); m.lod(want); this.spare -= performance.now() - began;
    return want;
  }
}
const M4 = new THREE.Matrix4();

// Instanced meshes, one for each model and level in use, refilled as things come and go.
class Batches {
  constructor(group, shadow) { this.group = group; this.shadow = shadow; this.meshes = new Map(); }
  begin() { for (const m of this.meshes.values()) m.count = 0; }
  // Room for one more. Returns the mesh; its count is the new one's place.
  room(name, level) {
    const key = `${name}|${level}`, old = this.meshes.get(key);
    if (old && old.count < old.userData.room) return old;
    const room = old ? old.userData.room * 2 : 8, src = model(name).lod(level), g = new THREE.BufferGeometry().setIndex(src.index);
    for (const k in src.attributes) if (k !== 'out') g.setAttribute(k, src.attributes[k]);
    const m = new THREE.InstancedMesh(g, material, room);
    for (const [k, n] of [['iA', 3], ['iB', 3], ['iSeed', 1]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(room * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); if (old) a.array.set(old.geometry.attributes[k].array); }
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0;
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.count = old.count; this.group.remove(old); drop(old); }
    Object.assign(m.userData, { room, level, name, key }); m.castShadow = this.shadow; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false;
    this.meshes.set(key, m); this.group.add(m);
    return m;
  }
  add(name, level, matrix, a, b, seed) {
    const m = this.room(name, level), i = m.count++, { iA, iB, iSeed } = m.geometry.attributes, A = iA.array, B = iB.array, M = m.instanceMatrix.array;
    for (let k = 0, o = i * 16; k < 16; k++) M[o + k] = matrix[k];
    A[i * 3] = a.r; A[i * 3 + 1] = a.g; A[i * 3 + 2] = a.b; B[i * 3] = b.r; B[i * 3 + 1] = b.g; B[i * 3 + 2] = b.b; iSeed.array[i] = seed;
    return m;
  }
  end() {
    for (const m of this.meshes.values()) {
      m.visible = m.count > 0; if (!m.visible) continue;
      const { iA, iB, iSeed } = m.geometry.attributes;
      for (const [a, n] of [[m.instanceMatrix, 16], [iA, 3], [iB, 3], [iSeed, 1]]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * n); a.needsUpdate = true; }
    }
  }
}

// Everything that stands still. Sorted out again only once the camera has moved a little.
export class Field {
  constructor(group, shadow) { this.batches = new Batches(group, shadow); this.shadow = shadow; this.items = []; }
  fill(map) {
    this.items = [];
    for (const [name, list] of map) for (const it of list) { it.name = name; it.A = shade(it.a); it.B = shade(it.b); stand(it); this.items.push(it); }
    this.stale = true;
  }
  update(eye) {
    if (!this.stale && this.from.distanceTo(eye.at) < 2 + eye.at.y * 0.02 && this.way.angleTo(eye.way) < 0.03 && this.seen === eye.zoom * eye.detail) return;
    this.fresh = true; this.from = eye.at.clone(); this.way = eye.way.clone(); this.seen = eye.zoom * eye.detail; eye.short = false;
    this.batches.begin();
    for (const it of this.items) {
      const m = model(it.name), k = it.sc ?? 1, half = m.height * k / 2, away = eye.away(it.x, it.y + half, it.z);
      it.mesh = null;
      // Shadows reach into view from things that are not in it themselves.
      if (!eye.sees(it.x, it.y + half, it.z, m.radius * k + (this.shadow ? half * 2.4 : 0) + 15 + away * 0.06)) continue;
      it.level = eye.level(m, away - m.radius * k);
      it.mesh = this.batches.add(it.name, it.level, it.m, it.A, it.B, it.seed ?? 0); it.i = it.mesh.count - 1;
      }
    // A mesh that ran out of room was replaced by a bigger one.
    for (const it of this.items) if (it.mesh) it.mesh = this.batches.meshes.get(it.mesh.userData.key);
    this.batches.end(); this.stale = eye.short;
  }
  // Redraws one thing that has changed shape.
  nudge(it) {
    if (!it.mesh) return;
    const a = it.mesh.instanceMatrix; a.array.set(it.m, it.i * 16); a.addUpdateRange(it.i * 16, 16); a.needsUpdate = true;
  }
}
// Works out where an item goes, squashed by `squash`.
export function stand(it, squash = 1) {
  O.position.set(it.x, it.y ?? 0, it.z); O.rotation.set(0, it.r ?? 0, 0);
  const k = it.sc ?? 1; O.scale.set(k, k * (it.sy ?? 1) * squash, k); O.updateMatrix(); (it.m ??= new Float32Array(16)).set(O.matrix.elements);
}
export const put = (map, name, item) => { if (!map.has(name)) map.set(name, []); map.get(name).push(item); };

// Instances that come and go every frame: cats, cars, hearts. Each is drawn only while it is in sight.
export class Crowd {
  constructor(group, shadow = true) { this.batches = new Batches(group, shadow); this.m = new Float32Array(16); this.m[15] = 1; }
  begin(eye) { this.eye = eye; this.batches.begin(); }
  // seen: told what is drawn and where, for the highlight
  add(name, seen, x, y, z, r, lean, k, tall, tint, seed) {
    const M = seen?.m ?? this.m, c = Math.cos(r), s = Math.sin(r), d = Math.cos(lean), e = Math.sin(lean), h = k * tall, eye = this.eye;
    M[0] = c * d * k; M[1] = e * k; M[2] = -s * d * k; M[4] = -c * e * h; M[5] = d * h; M[6] = s * e * h; M[8] = s * k; M[9] = 0; M[10] = c * k; M[12] = x; M[13] = y; M[14] = z;
    if (!eye.sees(x, y + 4, z, 26)) return;
    const level = eye.level(model(name), eye.away(x, y, z));
    if (seen) { seen.name = name; seen.level = level; }
    this.batches.add(name, level, M, shade(tint), WHITE, seed);
  }
  end() { this.batches.end(); }
}
const shades = new Map(), shade = (c) => { if (!c) return WHITE; if (!shades.has(c)) shades.set(c, new THREE.Color(c)); return shades.get(c); };
