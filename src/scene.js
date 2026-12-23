// Draws a city (or one model) with three.js: every model is an instanced mesh, all sharing a
// material that knows about tints, windows and lamps.
import * as THREE from 'three';
import { MODELS, SIZE, model, WHEEL } from './models.js';
import { TILE, at, hash, cityWithSites, roads } from './city.js';
import { Town, GROUND, KERB, PAINT } from './town.js';

const BASE = GROUND - 1;             // where tiles and lots are placed so their first layer is sunk
const WHITE = new THREE.Color(1, 1, 1);
const TURN = Math.PI / 2;

const uniforms = { uNight: { value: 0 }, uLit: { value: 0 }, uLamps: { value: 0 }, uPools: { value: null }, uPoolBox: { value: new THREE.Vector4(0, 0, 1, 1) } };

// The light of street lamps and vehicles, read from a map of it drawn from above (LightMap). It lies on the
// ground, and warms the lower parts of whatever stands or drives there.
function lampLit(s) {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPlace; varying float vUp;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 placed = vec4(transformed, 1.); vec3 turned = objectNormal;
      #ifdef USE_INSTANCING
        placed = instanceMatrix * placed; turned = mat3(instanceMatrix) * turned;
      #endif
      vPlace = (modelMatrix * placed).xyz; vUp = normalize(mat3(modelMatrix) * turned).y;`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uLamps; uniform sampler2D uPools; uniform vec4 uPoolBox; varying vec3 vPlace; varying float vUp;')
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (uLamps > .01) {
        vec3 pool = texture2D(uPools, (vPlace.xz - uPoolBox.xy) * uPoolBox.zw).rgb * uLamps;
        bool ground = vUp > .9 && vPlace.y < ${(KERB + 0.4).toFixed(2)};
        gl_FragColor.rgb += ground ? pool : pool * sqrt(diffuseColor.rgb) * .55 * (1. - smoothstep(4., 24., vPlace.y));
      }`);
}
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
material.onBeforeCompile = (s) => {
  lampLit(s);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>
      attribute float kind; attribute vec3 iA; attribute vec3 iB; attribute float iSeed;
      uniform float uLit; varying vec3 vGlow;`)
    .replace('#include <color_vertex>', `#include <color_vertex>
      vGlow = vec3(0.);
      if (kind > .5 && kind < 1.5) vColor.rgb *= iA;
      else if (kind > 1.5 && kind < 2.5) vColor.rgb *= iB;
      else if (kind > 2.5 && kind < 4.) vGlow = vec3(1., .66, .27) * step(fract(sin((fract(kind) * 91.7 + iSeed * 57.3) * 43.17) * 437.5), uLit);
      else if (kind > 5.5) vGlow = vec3(1.1, .05, .09);
      else if (kind > 4.5) vGlow = vec3(1.3, .86, .35);`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uNight; varying vec3 vGlow;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vGlow * uNight;`);
};

const O = new THREE.Object3D();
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
function drop(mesh) { const g = mesh.geometry; g.setIndex(null); for (const k of ['position', 'normal', 'color', 'kind', 'out_']) if (g.attributes[k]) g.deleteAttribute(k); g.dispose(); mesh.dispose?.(); }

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
class Field {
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
function stand(it, squash = 1) {
  O.position.set(it.x, it.y ?? 0, it.z); O.rotation.set(0, it.r ?? 0, 0);
  const k = it.sc ?? 1; O.scale.set(k, k * (it.sy ?? 1) * squash, k); O.updateMatrix(); (it.m ??= new Float32Array(16)).set(O.matrix.elements);
}
const put = (map, name, item) => { if (!map.has(name)) map.set(name, []); map.get(name).push(item); };

// ---- what the pointer is on -----------------------------------------------------------------
// A pale glow over some instances and an outline round them, the same width however far away.
export class Highlight {
  constructor(scene, colour, glow) {
    this.scene = scene; this.shown = []; this.parts = [];
    this.glow = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: glow, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false });
    this.edge = new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { colour: { value: new THREE.Color(colour) }, wide: { value: 1 } },
      vertexShader: 'attribute vec3 out_; uniform float wide; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + out_ * wide, 1.); }',
      fragmentShader: 'uniform vec3 colour; void main() { gl_FragColor = vec4(colour, 1.);\n#include <colorspace_fragment>\n}',
    });
  }
  // parts: [{ name, level, m }], what to pick out: a model, how fine it is drawn and where. A
  // resident's changes as it comes and goes; no name means out of sight.
  set(parts = []) {
    for (const pair of this.shown) for (const m of pair ?? []) { this.scene.remove(m); drop(m); }
    this.parts = parts; this.shown = [];
  }
  dress(k, name, level) {
    for (const m of this.shown[k] ?? []) { this.scene.remove(m); drop(m); }
    const src = model(name).lod(level);
    this.shown[k] = [this.glow, this.edge].map((look) => {
      const g = new THREE.BufferGeometry().setIndex(src.index);
      g.setAttribute('position', src.attributes.position);
      if (look === this.edge) g.setAttribute('out_', src.attributes.out);
      const m = new THREE.Mesh(g, look);
      m.matrixAutoUpdate = false; m.frustumCulled = false; m.name = name + level; this.scene.add(m);
      return m;
    });
  }
  tick(camera, pixels) {
    let e;
    this.parts.forEach(({ name, level = 0, m: at }, k) => {
      if (name && this.shown[k]?.[0].name !== name + level) this.dress(k, name, level);
      for (const m of this.shown[k] ?? []) { m.visible = !!name; if (name) { m.matrix.fromArray(at); m.matrixWorldNeedsUpdate = true; e ??= m.matrix.elements; } }
    });
    if (!e) return;
    const away = camera.position.distanceTo(O.position.set(e[12], e[13], e[14]));
    this.edge.uniforms.wide.value = pixels * away * 2 * Math.tan(camera.fov * Math.PI / 360) / innerHeight / Math.max(0.01, Math.hypot(e[0], e[1], e[2]));
  }
}
const same = (a, b) => (a?.id ?? a?.lot?.id ?? a?.name) === (b?.id ?? b?.lot?.id ?? b?.name) && !a?.id === !b?.id;
export { same };

// ---- light and sky through the day ----------------------------------------------------------
const HOURS = [       // hour, sunlight, its strength, sky light, ground light, their strength, night, sky overhead, sky at the horizon
  [0, '#a9b4f0', 1, '#6a74bc', '#4a4478', 1.35, 1, '#252a5c', '#4a4a88'],
  [5, '#a9b4f0', 1, '#6a74bc', '#4a4478', 1.35, 1, '#2d3068', '#5f5594'],
  [6.5, '#ffbfa0', 1.7, '#c0b4e6', '#8a6f86', 1.5, 0.4, '#8f9fe0', '#ffc9c4'],
  [8.5, '#fff0d6', 2.3, '#e2e8ff', '#c4bfa8', 1.75, 0, '#8fcdf5', '#e4f4fb'],
  [13, '#fff8ea', 2.45, '#e6eeff', '#cfc8b4', 1.8, 0, '#84c8f6', '#def3fc'],
  [17, '#ffeac4', 2.35, '#e6e0fb', '#ccb9a8', 1.7, 0, '#93c4f0', '#fdeadb'],
  [19, '#ffae7e', 1.9, '#c2a8dc', '#8c6a84', 1.45, 0.4, '#8b84cc', '#ffb9a6'],
  [20.5, '#a9a8ec', 1, '#7274bc', '#504478', 1.3, 0.95, '#363a78', '#79609c'],
  [24, '#a9b4f0', 1, '#6a74bc', '#4a4478', 1.35, 1, '#252a5c', '#4a4a88'],
];
export class Light {
  constructor(scene) {
    this.sun = new THREE.DirectionalLight();
    this.sky = new THREE.HemisphereLight();
    this.sun.castShadow = true;
    this.sharpness(4096);
    this.sun.shadow.bias = -0.0008;
    this.way = new THREE.Vector3();
    this.top = new THREE.Color(); this.low = new THREE.Color();
    scene.fog = this.fog = new THREE.Fog(0xffffff, 1000, 5000);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: this.top }, low: { value: this.low } },
      vertexShader: 'varying float h; void main() { h = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 top; uniform vec3 low; varying float h;
        void main() { gl_FragColor = vec4(mix(low, top, smoothstep(0., .55, h)), 1.);
        #include <colorspace_fragment>
        }`,
    }));
    this.dome.renderOrder = -2; this.dome.frustumCulled = false;
    const at = [];
    for (let i = 0; i < 500; i++) { const a = hash(i, 1, 9) * 6.283, y = 0.04 + hash(i, 2, 9) * 0.94, r = Math.sqrt(1 - y * y); at.push(Math.cos(a) * r, y, Math.sin(a) * r); }
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.PointsMaterial({ color: '#fff4d8', size: 2.4, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.renderOrder = -1; this.stars.frustumCulled = false;
    scene.add(this.sun, this.sun.target, this.sky, this.dome, this.stars);
  }
  // How many pixels across the shadows are drawn
  sharpness(n) { const s = this.sun.shadow; if (s.mapSize.x === n && s.map) return; s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
  // reach: how far round the target shadows are drawn
  set(hour, target, reach, camera) {
    let k = 0;
    while (HOURS[k + 1][0] < hour) k++;
    const a = HOURS[k], b = HOURS[k + 1], t = (hour - a[0]) / (b[0] - a[0]), c2 = new THREE.Color();
    const mix = (i) => a[i] + (b[i] - a[i]) * t, blend = (c, i) => c.set(a[i]).lerp(c2.set(b[i]), t);
    blend(this.sun.color, 1); this.sun.intensity = mix(2);
    blend(this.sky.color, 3); blend(this.sky.groundColor, 4); this.sky.intensity = mix(5);
    blend(this.top, 7); blend(this.low, 8); this.fog.color.copy(this.low);
    uniforms.uNight.value = mix(6);
    // Fewer windows stay lit as the night goes on.
    uniforms.uLit.value = hour > 17 ? 0.68 : hour < 5 ? 0.2 : 0.4;
    // Sun and moon each cross from east to west, leaning south.
    const dark = hour < 6 || hour > 19.5, day = dark ? ((hour + 4.5) % 24) / 10.5 : (hour - 6) / 13.5;
    const up = 0.4 + Math.sin(day * Math.PI) * 0.55, round = 0.15 + day * 2.5;
    this.way.set(Math.cos(round) * Math.cos(up), Math.sin(up), Math.sin(round) * Math.cos(up));
    const away = camera.position.distanceTo(target), size = camera.far * 0.9;
    this.fog.near = away + 900; this.fog.far = away * 1.6 + 4200;
    this.dome.position.copy(camera.position); this.dome.scale.setScalar(size);
    this.stars.position.copy(camera.position); this.stars.scale.setScalar(size * 0.98);
    this.stars.material.opacity = Math.max(0, uniforms.uNight.value * 1.6 - 0.6); this.stars.visible = this.stars.material.opacity > 0;
    // Held to a coarse grid, so shadow edges don't crawl as the camera moves.
    reach = 2 ** (Math.ceil(Math.log2(reach) * 3) / 3);
    const cam = this.sun.shadow.camera, step = reach / 16, c = target.clone();
    c.set(Math.round(c.x / step) * step, 0, Math.round(c.z / step) * step);
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(this.way, reach * 2);
    this.sun.shadow.normalBias = Math.max(0.3, reach * 2.56 / this.sun.shadow.mapSize.x);
    if (cam.right !== reach) { cam.left = cam.bottom = -reach; cam.right = cam.top = reach; cam.near = 1; cam.far = reach * 4.5; cam.updateProjectionMatrix(); }
  }
}

// ---- the meadow -----------------------------------------------------------------------------
function meadow() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), greens = ['#a2d58c', '#a8da92', '#aede98', '#b5e3a0'];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const clump = hash(x >> 3, y >> 3, 51) * 0.55 + hash(x >> 1, y >> 1, 52) * 0.45;
    const r = hash(x, y, 53);
    g.fillStyle = r < 0.006 ? ['#fffaf0', '#ffe07a', '#ffb0ca'][Math.floor(r * 500)] : greens[Math.floor(clump * 4)];
    g.fillRect(x, y, 1, 1);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.NearestFilter; map.anisotropy = 8; map.repeat.set(50, 50);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(N * 100, N * 100), new THREE.MeshLambertMaterial({ map, depthWrite: false }));
  mesh.material.onBeforeCompile = lampLit;
  // Drawn first and leaving no depth behind, so the roads just above it never flicker with it from afar.
  mesh.renderOrder = -1;
  mesh.rotation.x = -TURN; mesh.receiveShadow = true;
  return mesh;
}
// A picture of the light on one side of a vehicle, which stands at the bottom edge of it. at(x, y): how
// bright, 0 to 1, that far across (-1 to 1) and away (0 to 1).
function lightShape(rgb, at) {
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = Math.max(0, at((x + 0.5) / N * 2 - 1, (y + 0.5) / N)); for (let k = 0; k < 3; k++) d[(y * N + x) * 4 + k] = v * rgb[k]; d[(y * N + x) * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// All the light on the ground, seen from above: the lamps, which stay put, and over them the vehicles,
// which don't, so it is drawn again whenever they have moved.
class LightMap {
  constructor() {
    this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(); this.camera.position.z = 1;
    const sheet = (map, blending) => new THREE.MeshBasicMaterial({ map, blending, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    this.lamps = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sheet(null, THREE.NoBlending)); this.scene.add(this.lamps);
    const ease = (v) => v * v * (3 - 2 * v), cone = (x, y, c) => Math.exp(-(((x - c) / (0.17 + y * 0.32)) ** 2));
    // Both start at the bumper: two beams ahead, and a red glow close behind.
    const front = lightShape([235, 192, 118], (x, y) => (cone(x, y, -0.24) + cone(x, y, 0.24)) * 0.72 * ease(Math.min(1, y * 7)) * (1 - y) ** 1.4 * ease(Math.min(1, (1 - Math.abs(x)) * 4)));
    const back = lightShape([190, 22, 34], (x, y) => ease(Math.max(0, 1 - Math.hypot(x, y))) * ease(Math.min(1, y * 6)));
    this.sides = [[front, 1, 22, 32], [back, -1, 15, 11]].map(([map, way, wide, long]) => {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(wide, long).translate(0, long / 2, 0), sheet(map, THREE.AdditiveBlending), 256);
      m.material.side = THREE.DoubleSide; m.frustumCulled = false; m.renderOrder = 1; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); return { m, way };
    });
    this.target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, generateMipmaps: false }); uniforms.uPools.value = this.target.texture;
  }
  open(lamps) {
    const { t, x0, z0, w, d } = lampMap(lamps), k = Math.min(1, 2048 / Math.max(w, d));
    this.lamps.material.map?.dispose(); this.lamps.material.map = t; this.lamps.material.needsUpdate = true;
    this.lamps.scale.set(w, d, 1); this.lamps.position.set(x0 + w / 2, z0 + d / 2, 0);
    Object.assign(this.camera, { left: x0, right: x0 + w, bottom: z0, top: z0 + d }); this.camera.updateProjectionMatrix();
    this.target.setSize(Math.ceil(w * k), Math.ceil(d * k)); uniforms.uPoolBox.value.set(x0, z0, 1 / w, 1 / d); this.stale = true;
  }
  // cars: residents at the wheel
  cars(cats) {
    let n = 0;
    for (const c of cats) {
      if (c.inside || !c.car?.edge || n === 256) continue;
      const s = Math.sin(c.r), o = Math.cos(c.r), half = model(c.ride).depth / 2 - 0.5, k = Math.min(1, Math.max(0.01, c.car.grow));
      for (const { m, way } of this.sides) { const M = m.instanceMatrix.array, i = n * 16; M.fill(0, i, i + 16); M[i] = o * k; M[i + 1] = -s * k; M[i + 4] = s * way * k; M[i + 5] = o * way * k; M[i + 10] = 1; M[i + 12] = c.x + s * half * way; M[i + 13] = c.z + o * half * way; M[i + 15] = 1; }
      n++;
    }
    for (const { m } of this.sides) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
    this.stale = true;
  }
  draw(renderer) {
    if (!this.stale || uniforms.uLamps.value <= 0.01) return;
    const shadows = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;      // those are for the real picture
    renderer.setRenderTarget(this.target); renderer.render(this.scene, this.camera); renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate = shadows; this.stale = false;
  }
}
// The light from every lamp. lamps: [x, z]. Also says where on the ground it lies.
function lampMap(lamps) {
  const R = 48, xs = lamps.map((l) => l[0]), zs = lamps.map((l) => l[1]), x0 = Math.min(...xs, 0) - R - 8, z0 = Math.min(...zs, 0) - R - 8, w = Math.max(...xs, 0) + R + 8 - x0, d = Math.max(...zs, 0) + R + 8 - z0;
  const k = Math.min(0.5, 1024 / Math.max(w, d)), c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(d * k);
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
  for (const [x, z] of lamps) {
    const a = (x - x0) * k, b = (z - z0) * k, r = g.createRadialGradient(a, b, 0, a, b, R * k);
    r.addColorStop(0, 'rgba(255,190,100,.75)'); r.addColorStop(0.5, 'rgba(255,170,80,.28)'); r.addColorStop(1, 'rgba(255,160,70,0)');
    g.fillStyle = r; g.fillRect(a - R * k, b - R * k, R * k * 2, R * k * 2);
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return { t, x0, z0, w: c.width / k, d: c.height / k };
}

// ---- crowds ---------------------------------------------------------------------------------
// Instances that come and go every frame: cats, cars, hearts. Each is drawn only while it is in sight.
class Crowd {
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

export class CityView {
  constructor() {
    this.scene = new THREE.Scene();
    this.light = new Light(this.scene);
    this.scene.add(meadow());
    this.group = null; this.eye = new Eye(); this.lit = new LightMap();
    this.town = new Town(Math.floor(Math.random() * 1e9)); this.crowd = new Crowd(this.scene); this.marks = new Crowd(this.scene, false);
    this.high = new Field(this.scene, true); this.low = new Field(this.scene, false);      // what casts a shadow, and what lies flat
    this.clouds = batch('cloud', Array.from({ length: 14 }, (_, k) => ({ k, sc: 0.8 + hash(k, 3) * 0.7 })).map((c) => ({ ...c, x: 0, z: 0 })), { shadow: false, moving: true, look: this.fluff = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) });
    this.scene.add(this.clouds);
  }

  // growing: how many days a new building takes to rise (0 = at once)
  show(day, hour, { growing = 0, trees = true } = {}) {
    if (this.group) {
      this.scene.remove(this.group);
      for (const o of this.group.children) drop(o);
    }
    const g = this.group = new THREE.Group();
    const c = this.city = cityWithSites(day);
    const map = new Map(), low = new Map(), taken = new Set();
    const tile = (x, z) => `${x},${z}`;

    // Homes, shops, parks and landmarks.
    this.wheels = [];
    for (const l of c.lots) {
      const mid = (l.size - 1) * TILE / 2, name = l.site ? (l.size > 1 ? 'bigSite' : 'site') : l.model;
      const age = growing && !l.site ? Math.min(1, (day - l.day + 1) / growing) : 1;
      const item = { x: at(l.tx) + mid, y: BASE, z: at(l.tz) + mid, r: l.turn * TURN, a: l.wall, b: l.roof, seed: l.seed, sy: 1 - (1 - age) ** 2 * 0.85, lot: l };
      l.at = item; l.height = model(name).height;
      put(map, name, item);
      for (let x = 0; x < l.size; x++) for (let z = 0; z < l.size; z++) taken.add(tile(l.tx + x, l.tz + z));
      if (l.site) continue;
      if (l.model === 'ferrisWheel') this.wheels.push(item);
    }
    for (const f of c.free) { put(low, 'empty', { x: at(f.tx), y: BASE, z: at(f.tz), r: Math.floor(hash(f.tx, f.tz) * 4) * TURN }); taken.add(tile(f.tx, f.tz)); }

    const EDGE = TILE / 2 - SIZE.pavement + 1.4;   // just in from the kerb
    // Roads, with a lamp and a tree on opposite pavements along each straight piece.
    const pools = [];
    for (const [key, mask] of roads(c.blocks)) {
      const [tx, tz] = key.split(',').map(Number), x = at(tx), z = at(tz);
      taken.add(key);
      put(low, `road${mask}`, { x, y: BASE, z });
      if (mask !== 5 && mask !== 10) continue;
      const flip = (tx + tz) & 2 ? 1 : -1, across = mask === 10;
      const lampAt = across ? [0, -EDGE * flip] : [-EDGE * flip, 0];
      if ((tx + tz) & 1) put(map, 'lamp', { x: x + lampAt[0], y: KERB, z: z + lampAt[1], r: Math.atan2(-lampAt[0], -lampAt[1]) });
      if ((tx + tz) & 1) pools.push([x + lampAt[0] * 0.8, z + lampAt[1] * 0.8]);
      put(map, 'streetTree', { x: x - lampAt[0] + (across ? 9 : 0), y: KERB, z: z - lampAt[1] + (across ? 0 : 9), r: Math.atan2(lampAt[0], lampAt[1]) });
    }

    // Woods and lone trees out in the meadow.
    let far = 0;
    const mid = [Infinity, -Infinity, Infinity, -Infinity];
    for (const b of c.blocks) {
      far = Math.max(far, Math.hypot(at(b.x + b.w / 2), at(b.z + 1)));
      mid[0] = Math.min(mid[0], at(b.x)); mid[1] = Math.max(mid[1], at(b.x + b.w - 1)); mid[2] = Math.min(mid[2], at(b.z)); mid[3] = Math.max(mid[3], at(b.z + 1));
    }
    this.middle = new THREE.Vector3((mid[0] + mid[1]) / 2, 0, (mid[2] + mid[3]) / 2);
    this.radius = Math.max(...c.blocks.map((b) => Math.hypot(at(b.x + b.w / 2) - this.middle.x, at(b.z + 1) - this.middle.z))) + TILE * 1.5;
    if (trees) {
      const R = Math.ceil(far / TILE) + 20;
      for (let tx = -R; tx <= R; tx++) for (let tz = -R; tz <= R; tz++) {
        if (taken.has(tile(tx, tz)) || Math.hypot(tx, tz) > R) continue;
        const wood = hash(Math.floor(tx / 4), Math.floor(tz / 4), 71) * 0.7 + hash(Math.floor(tx / 9), Math.floor(tz / 9), 72) * 0.3;
        const many = wood > 0.62 ? 3 : hash(tx, tz, 73) < 0.22 ? 1 : 0;
        const beside = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]].some(([a, b]) => taken.has(tile(tx + a, tz + b)));
        for (let k = 0; k < (beside ? Math.min(many, 1) : many); k++) {
          const r = hash(tx, tz, 80 + k), pine = hash(Math.floor(tx / 4), Math.floor(tz / 4), 74) < 0.45;
          // Only low things right beside a road, so the woods don't hide the city.
          const name = beside && r > 0.08 ? 'shrub' : r < 0.08 ? 'rock' : r < 0.22 ? 'shrub' : r < 0.32 ? 'blossomTree' : pine ? 'pineTree' : r < 0.55 ? 'earTree' : 'roundTree';
          put(map, name, { x: at(tx) + (hash(tx, tz, 90 + k) - 0.5) * 26, y: 0, z: at(tz) + (hash(tx, tz, 95 + k) - 0.5) * 26, r: (hash(tx, tz, 97 + k) - 0.3) * 1.8, sc: 0.85 + hash(tx, tz, 99 + k) * 0.35 });
        }
      }
    }
    this.high.fill(map); this.low.fill(low);
    this.lit.open(pools);

    this.bounces = [];
    this.town.open(c, hour);
    this.wheel = [];
    if (this.wheels.length) {
      const rims = batch('ferrisRim', this.wheels.map((w) => ({ ...w, y: 0 })), { moving: true });
      const cabins = batch('ferrisCabin', this.wheels.flatMap((w) => PAINT.map((a, k) => ({ ...w, a, k }))), { moving: true });
      g.add(rims, cabins); this.wheel = [rims, cabins];
    }
    // The arrow over the newest resident's home.
    const newest = c.lots[c.residents.at(-1).home];
    this.arrow = batch('arrow', [{ x: newest.at.x, y: newest.height + 6, z: newest.at.z }], { shadow: false, moving: true });
    this.arrowOn ??= true;
    g.add(this.arrow);
    this.scene.add(g);
    return c;
  }

  // What is under the pointer: { id, item, parts } for a resident, { lot, parts } for a building, or null.
  // Residents are small and keep moving, so anywhere close to one counts.
  find(ray, camera, x, y) {
    const hit = this.hit(ray.ray), far = (hit?.away ?? Infinity) + 8, lot = hit?.lot, p = new THREE.Vector3();
    const zoom = innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
    let found = lot ? { lot, parts: [lot.at] } : null, best = 1;
    for (const item of this.town.cats) {
      if (!item.seen.name) continue;
      const size = item.car?.edge ? 8 : 4, away = p.set(item.x, item.y + size * 0.9, item.z).distanceTo(camera.position);
      if (away > far) continue;
      p.project(camera);
      const near = Math.hypot((p.x + 1) / 2 * innerWidth - x, (1 - p.y) / 2 * innerHeight - y) / Math.max(8, size * zoom / away);
      if (near < best && p.z < 1) { best = near; found = { id: item.id, item, parts: [item.seen] }; }
    }
    return found;
  }
  // The first building along a ray: by the box round each, then by the shape of those it could be.
  hit(ray) {
    const box = new THREE.Box3(), p = new THREE.Vector3(), near = [], probe = new THREE.Mesh(undefined, material), caster = new THREE.Raycaster(ray.origin, ray.direction);
    for (const lot of this.city.lots) {
      const { x, y, z } = lot.at, m = model(lot.at.name), w = m.width / 2 + 1;
      if (lot.at.mesh && ray.intersectBox(box.set(p.set(x - w, y, z - w).clone(), p.set(x + w, y + m.height + 1, z + w)), p)) near.push({ lot, m, away: p.distanceTo(ray.origin) });
    }
    let best = null;
    for (const { lot, m, away } of near.sort((a, b) => a.away - b.away)) {
      if (best && away > best.away) break;
      probe.geometry = m.lod(lot.at.level); probe.matrixWorld.fromArray(lot.at.m);
      const h = caster.intersectObject(probe, false)[0];
      if (h && (!best || h.distance < best.away)) best = { lot, away: h.distance };
    }
    return best;
  }
  // A hop from a cat, a wobble from a building.
  poke(thing) { if (thing.item) thing.item.hop = this.now; else this.bounces.push({ it: thing.lot.at, from: this.now }); }

  // How high the building at a point stands, or 0 over roads, parks and open ground.
  roofAt(x, z) {
    const tx = Math.floor(x / TILE) + 1, tz = Math.floor(z / TILE) + 1;
    const l = this.city.lots.find((q) => q.kind !== 'park' && tx >= q.tx && tx < q.tx + q.size && tz >= q.tz && tz < q.tz + q.size);
    return l ? (l.site ? 34 : l.model === 'ferrisWheel' ? WHEEL.y + WHEEL.r : l.height) : 0;
  }

  // facing: the way to turn anything that should look at the camera
  tick(t, facing, dt, hour, camera, height) {
    this.now = t;
    const eye = this.eye; eye.set(camera, height);
    this.high.update(eye); this.low.update(eye); eye.spare = 6;       // everything at once the first time
    this.bounces = this.bounces.filter(({ it, from }) => {
      const p = Math.min(1, (t - from) / 0.55);
      stand(it, 1 + Math.sin(p * Math.PI * 3) * (1 - p) * 0.09); this.high.nudge(it);
      return p < 1;
    });
    // From high up nobody seems to move far in a frame, so the town needn't be worked out in each.
    this.owed = (this.owed ?? 0) + dt; const close = eye.zoom / Math.max(1, camera.position.y), wait = close > 5 ? 0 : close > 1.5 ? 1 / 60 : 1 / 30;
    if (this.owed + 0.002 >= wait || dt === 0 || this.high.fresh) this.people(t, facing, hour);
    this.scenery(t, facing);
  }
  people(t, facing, hour) {
    this.town.tick(Math.min(0.1, this.owed), hour); this.owed = 0; this.high.fresh = false;
    const eye = this.eye, crowd = this.crowd, marks = this.marks; crowd.begin(eye); marks.begin(eye);
    for (const c of this.town.cats) {
      c.seen.name = null;
      if (c.inside) continue;
      const jump = (t - (c.hop ?? -9)) / 0.45, up = jump < 1 ? Math.sin(jump * Math.PI) * 5 : 0;
      if (c.car?.edge) { const g = c.car.grow, k = g < 1 ? Math.max(0.01, g * (1 + Math.sin(g * Math.PI) * 0.25)) : 1; crowd.add(c.ride, c.seen, c.x, c.y + up, c.z, c.r, 0, k, 1 + Math.sin(t * 9 + c.phase) * 0.008, c.paint, c.seed); continue; }
      const here = c.at && this.town.now - c.since, pop = here && c.asleep ? Math.min(1, here * 4) : 1;
      if (c.asleep) crowd.add(`loaf-${c.fur}`, c.seen, c.x, c.y + up, c.z, c.r, 0, c.sc * pop, 1 + Math.sin(t * 1.6 + c.phase) * 0.035, c.a, 0);
      else if (c.at || c.waits) crowd.add(c.look, c.seen, c.x, c.y + up + Math.max(0, Math.sin(t * 2.6 + c.phase)) * 0.35, c.z, c.r, Math.sin(t * 1.3 + c.phase) * 0.05, c.sc, 1, c.a, 0);
      else { const step = c.gone * 0.95; crowd.add(c.look, c.seen, c.x, c.y + up + Math.abs(Math.sin(step)) * 0.9, c.z, c.r, Math.sin(step) * 0.1, c.sc, 1, c.a, 0); }
      // Sleepy Zs, and hearts from anyone having a nice time.
      if (c.at && (c.asleep || c.phase % 1 < 0.45)) { const p = (t * 0.3 + c.phase) % 1; marks.add(c.asleep ? 'zed' : 'heart', null, c.x + Math.sin(p * 6) * 0.8, c.y + (c.asleep ? 6 : 8.5 * c.sc) + p * 7, c.z, facing, 0, Math.max(0.01, Math.sin(p * Math.PI)), 1, null, 0); }
    }
    crowd.end(); marks.end();
    if (uniforms.uNight.value > 0.01) this.lit.cars(this.town.cats);
  }
  scenery(t, facing) {
    this.clouds.userData.items.forEach((it, i) => {
      const a = it.k / 14 * Math.PI * 2 + t * 0.004 + hash(it.k, 1) * 0.3, r = this.radius * 1.25 + 420 + hash(it.k, 2) * 700;
      place(this.clouds, i, { x: Math.cos(a) * r, y: 260 + hash(it.k, 4) * 190, z: Math.sin(a) * r, r: Math.atan2(-Math.cos(a), -Math.sin(a)), sc: it.sc });
    });
    this.clouds.instanceMatrix.needsUpdate = true;
    // White by day, taking the colour of the sky at either end of it.
    this.fluff.color.copy(this.light.low).lerp(WHITE, 0.75 * (1 - uniforms.uNight.value) + 0.12);
    if (this.wheel.length) {
      const [rims, cabins] = this.wheel, a = t * 0.12;
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, WHEEL.half, 0), one = new THREE.Vector3(1, 1, 1);
      this.wheels.forEach((w, i) => {
        const hub = new THREE.Vector3(w.x, BASE + WHEEL.y, w.z);
        q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
        m.compose(hub.clone().sub(up.clone().applyQuaternion(q)), q, one); rims.setMatrixAt(i, m);
      });
      cabins.userData.items.forEach((it, i) => {
        const b = a + it.k * Math.PI / 4;
        place(cabins, i, { x: it.x + Math.cos(b) * WHEEL.r, y: BASE + WHEEL.y + Math.sin(b) * WHEEL.r - 14, z: it.z });
      });
      rims.instanceMatrix.needsUpdate = cabins.instanceMatrix.needsUpdate = true;
    }
    const it = this.arrow.userData.items[0];
    this.arrow.visible = this.arrowOn;
    place(this.arrow, 0, { ...it, y: it.y + Math.abs(Math.sin(t * 2.5)) * 7, r: facing }); this.arrow.instanceMatrix.needsUpdate = true;
    uniforms.uLamps.value = uniforms.uNight.value;
  }
}

// ---- the model viewer -----------------------------------------------------------------------
const ROWS = [['Landmarks'], ['Bigger homes'], ['Homes for 3 to 5'], ['Homes for 1 or 2'], ['Shops'], ['Parks', 'Building sites'], ['Vehicles', 'Street and meadow'], ['Residents']];
export class ModelView {
  constructor() {
    this.scene = new THREE.Scene();
    this.light = new Light(this.scene);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshLambertMaterial({ color: '#ffe3ea' }));
    floor.rotation.x = -TURN; floor.receiveShadow = true;
    this.scene.add(floor);
    this.labels = [];
  }
  show(names, roll = 0) {
    if (this.group) { this.scene.remove(this.group); for (const o of this.group.children) drop(o); }
    uniforms.uLamps.value = 0;                    // no street lamps here
    const g = this.group = new THREE.Group(), many = names.length > 1;
    this.labels = [];
    const paint = (list, k) => list[Math.floor(hash(k, roll, 5) * list.length)];
    const cells = names.map((name) => ({ name, w: Math.max(model(name).width, 7), tall: name === 'ferrisWheel' ? WHEEL.y + WHEEL.r + 4 : model(name).height, group: MODELS[name][0] }));
    let z = 0, wide = 0;
    if (many) for (const groups of ROWS) {     // the tall ones at the back
      const row = groups.flatMap((g) => cells.filter((c) => c.group === g)), deep = Math.max(...row.map((c) => c.w)), gap = 14, room = (c) => Math.max(c.w * 1.25, 38, MODELS[c.name][1].length * 3.7);
      const length = row.reduce((n, c) => n + room(c) + gap, -gap);
      let x = -length / 2;
      for (const c of row) { c.x = x + room(c) / 2; c.z = z + deep - c.w / 2; x += room(c) + gap; }
      z += deep + (groups[0] === 'Landmarks' ? 130 : groups[0] === 'Homes for 3 to 5' ? 44 : deep > 60 ? 60 : deep > 30 ? 46 : 26); wide = Math.max(wide, length);
    } else { cells[0].x = cells[0].z = 0; }
    this.frame = many ? { w: wide, d: z, h: 0 } : { w: cells[0].w, d: cells[0].w, h: cells[0].tall };
    cells.forEach((c, k) => {
      const moves = c.group === 'Vehicles' || c.group === 'Residents';
      const it = { x: c.x, y: 0, z: c.z - (many ? z / 2 : 0), r: many ? 0.35 : 0, a: moves ? paint(PAINT, k) : paint(['#fff3e2', '#ffdcd6', '#ffecb0', '#d3f0e0', '#d3e6fa', '#e9dbf8'], k), b: paint(['#f28ba8', '#e8736f', '#a98bd6', '#6fb6d6', '#f3a65e', '#74c2a4'], k + 50), seed: hash(k, roll) };
      g.add(batch(c.name, [it]));
      if (c.name === 'ferrisWheel') {
        g.add(batch('ferrisRim', [{ ...it, y: WHEEL.y - WHEEL.half }]));
        g.add(batch('ferrisCabin', PAINT.map((a, n) => { const o = Math.cos(n * TURN / 2) * WHEEL.r; return { x: it.x + o * Math.cos(it.r), y: WHEEL.y + Math.sin(n * TURN / 2) * WHEEL.r - 14, z: it.z - o * Math.sin(it.r), r: it.r, a, seed: n / 8 }; })));
      }
      for (const m of g.children) m.userData.owner ??= c.name;
      this.labels.push({ name: c.name, title: MODELS[c.name][1], at: new THREE.Vector3(it.x, 0, it.z + c.w * 0.62 + 1) });
    });
    this.scene.add(g); this.many = many;
  }
  find(ray) {
    const name = this.many && ray.intersectObjects(this.group.children, false)[0]?.object.userData.owner;
    return name ? { name, parts: this.group.children.filter((m) => m.userData.owner === name).flatMap((mesh) => mesh.userData.items.map((_, i) => ({ name: mesh.userData.name, m: mesh.instanceMatrix.array.subarray(i * 16, i * 16 + 16) }))) } : null;
  }
}
