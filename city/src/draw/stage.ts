// What the test page and the live theme share: the camera, the pointer, the bubble, how hard to
// work, and drawing a frame.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { date } from '../city/time.ts';
import { CityView } from './cityview.ts';
import { Highlight, same } from './highlight.ts';
import { MODELS } from '../models/models.ts';
import { nameOf } from '../city/names.ts';
import { NEAR } from '../play/follow.ts';
import type { Lot } from '../city/city.ts';
import type { Residents } from '../city/town.ts';
import type { ModelName } from '../models/models.ts';
import type { Play } from '../play/play.ts';
import type { Sound } from '../sound/sound.ts';
import type { Somebody, Thing } from './highlight.ts';
import type { Light } from './light.ts';

// Something to look at: the city, or the model viewer.
export interface View { scene: THREE.Scene; light: Light; find(ray: THREE.Raycaster, camera: THREE.PerspectiveCamera, x: number, y: number): Thing | null }
export interface Cam { camera: THREE.PerspectiveCamera; orbit: OrbitControls; set: boolean }
export interface Level { name: string; pixels: number; sharp: number; shadow: number; every: number; detail: number }
type Point = { x: number; y: number };

// pixels: how many million to draw. sharp: the most for each one of the page's. shadow: how fine
// shadows are, and every: how many frames apart they are redrawn. detail: how big, in pixels, a far
// model's voxels may be.
export const LEVELS: Level[] = [
  { name: 'Best', pixels: 8.5, sharp: 2, shadow: 4096, every: 1, detail: 2.4 },
  { name: 'High', pixels: 4, sharp: 1.75, shadow: 4096, every: 2, detail: 3 },
  { name: 'Medium', pixels: 2.6, sharp: 1.4, shadow: 2048, every: 2, detail: 3.6 },
  { name: 'Low', pixels: 1.6, sharp: 1, shadow: 1024, every: 3, detail: 4.5 },
];
// Best is only for those who ask. Starts at High, or lower on small machines.
export const guess = () => 1 + ((navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 ? 1 : 0);

const LIFE: [key: string, title: string][] = [['walking', 'Walking'], ['driving', 'Driving'], ['out', 'Out at parks and shops'], ['inside', 'Shopping and visiting'], ['napping', 'Napping'], ['home', 'At home'], ['visitors', 'Visitors']];

export class Stage {
  renderer: THREE.WebGLRenderer; canvas!: HTMLCanvasElement; bubble!: HTMLElement; sound!: Sound; picked?: (name: ModelName) => void;
  on!: boolean; view!: string; city!: CityView; views: Record<string, View>; cams: Record<string, Cam>; lights: Record<string, (Highlight | null)[]>;
  frames!: number; level!: number; auto!: boolean; paces!: number[]; slow!: number; day!: number; held!: Set<string>;
  mouse!: (Point & { fresh: boolean }) | null; pressed!: (Point & { id: number; button: number; moved: boolean }) | null;
  hover!: Thing | null; chosen!: Thing | null; looked!: number; said!: string; ray?: THREE.Raycaster; spot?: THREE.Vector3;
  free: { x: number; y: number; w: number; h: number } | null; guide: Pick<Play, 'tick' | 'reach'> | null;
  top?: number;                           // room to leave above the bubble
  levelled?: (level: Level) => void;      // it now works this hard
  // others: more views to switch between, by name. picked: what a click on one of theirs does.
  constructor(canvas: HTMLCanvasElement, bubble: HTMLElement, sound: Sound, { others = {}, picked }: { others?: Record<string, View>; picked?: (name: ModelName) => void } = {}) {
    // Opaque, so the browser needn't blend it with the page.
    const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!context) throw new Error('no WebGL 2');
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, context });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    Object.assign(this, { canvas, bubble, sound, picked, on: true, view: 'city', city: new CityView(), frames: 0, level: 1, auto: true, paces: [], slow: 0, mouse: null, pressed: null, hover: null, chosen: null, looked: 0, said: '', held: new Set(), day: 1 });
    this.views = { city: this.city, ...others }; this.cams = {}; this.lights = {};
    // How much of the window is free for the city to sit in: { x, y, w, h }. The rest is behind something.
    this.free = null;
    // Something that has taken over the camera: tick(dt) is called before each frame. See play/play.ts.
    this.guide = null;
    for (const k in this.views) {
      this.cams[k] = this.eye(); const scene = this.views[k].scene;
      this.lights[k] = k === 'city' ? [new Highlight(scene, '#ffffff', 0.2), new Highlight(scene, '#ff5f92', 0.1)] : [new Highlight(scene, '#ff5f92', 0.12), null];
    }
    this.listen();
  }
  // Each view keeps its own camera. A narrow lens, for the look of a toy town.
  eye(): Cam {
    const camera = new THREE.PerspectiveCamera(30, 1, 4, 30000), orbit = new OrbitControls(camera, this.canvas);
    Object.assign(orbit, { enableDamping: true, dampingFactor: 0.09, maxPolarAngle: Math.PI / 2 - 0.05, minDistance: 25, zoomToCursor: true, screenSpacePanning: false, autoRotateSpeed: 0.5, zoomSpeed: 1.4 });
    // Left drags the ground, right turns the view. One finger drags; two turn and zoom.
    orbit.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    orbit.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    return { camera, orbit, set: false };
  }
  get cam() { return this.cams[this.view]; }
  // The residents are now somebody else's to move, or ours again: see CityView.share.
  share(town: Residents | null) { this.forget(); this.city.share(town); }

  // ---- how hard to work -----------------------------------------------------------------------
  quality(n: number) {
    this.level = Math.max(0, Math.min(LEVELS.length - 1, n)); const q = LEVELS[this.level];
    this.city.eye.detail = q.detail; for (const v of Object.values(this.views)) v.light.sharpness(q.shadow);
    this.renderer.shadowMap.autoUpdate = q.every === 1; this.renderer.shadowMap.needsUpdate = true;
    this.levelled?.(q); this.size();
  }
  // Drops a level whenever two seconds run slow.
  pace(ms: number) {
    if (!this.auto || ms > 400) { this.paces = []; return; }
    this.paces.push(ms); if (this.paces.length < 45) return;
    this.slow = this.paces.sort((a, b) => a - b)[22] > 19 ? this.slow + 1 : 0; this.paces = [];
    if (this.slow >= 2 && this.level < LEVELS.length - 1) { this.slow = -1; this.quality(this.level + 1); }
  }
  size() {
    const q = LEVELS[this.level], room = Math.max(this.level < 2 ? 1 : 0.75, Math.sqrt(q.pixels * 1e6 / (innerWidth * innerHeight)));
    const ratio = Math.min(q.sharp, Math.max(1.5, devicePixelRatio), room), f = this.free;
    // Close to the screen's own pixels, use exactly those: nothing to rescale, so it is crisper.
    this.renderer.setPixelRatio(Math.abs(ratio / devicePixelRatio - 1) < 0.2 ? devicePixelRatio : ratio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    for (const { camera } of Object.values(this.cams)) {
      camera.aspect = innerWidth / innerHeight;
      if (f) camera.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - f.x - f.w / 2, innerHeight / 2 - f.y - f.h / 2, innerWidth, innerHeight);
      camera.updateProjectionMatrix();
    }
  }

  // ---- the camera -----------------------------------------------------------------------------
  // Looks at a point from a turn (0 = from the front), a tilt above the ground and a distance.
  lookFrom(target: THREE.Vector3, turn: number, tilt: number, away: number) {
    const { camera, orbit } = this.cam;
    orbit.target.copy(target);
    camera.position.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(away).add(target);
    orbit.maxDistance = Math.max(3000, this.city.radius * 6); orbit.update(); this.cam.set = true;
  }
  // The whole city, in the part of the window that is free.
  fitCity(near = 1, turn = 0.72, tilt = 0.6) {
    const half = Math.tan(15 * Math.PI / 180), r = this.city.radius, { w, h } = this.free ?? { w: innerWidth, h: innerHeight };
    this.lookFrom(this.city.middle.clone(), turn, tilt, Math.max(r * 0.94 / (half * w / innerHeight), r * 0.74 / (half * h / innerHeight)) / near);
  }
  // WASD and the arrows walk the view over the ground; Q and E turn it.
  steer(dt: number) {
    const { camera, orbit } = this.cam, on = (...k: string[]) => k.some((q) => this.held.has(q)) ? 1 : 0, city = this.view === 'city' && this.city;
    const ahead = on('w', 'arrowup') - on('s', 'arrowdown'), across = on('d', 'arrowright') - on('a', 'arrowleft'), turn = on('e') - on('q');
    const off = camera.position.clone().sub(orbit.target);
    if (turn) camera.position.copy(orbit.target).add(off.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn * dt * 1.4));
    if (ahead || across) {
      const a = Math.atan2(-off.x, -off.z), step = off.length() * dt * 0.55, move = new THREE.Vector3(Math.sin(a) * ahead - Math.cos(a) * across, 0, Math.cos(a) * ahead + Math.sin(a) * across).multiplyScalar(step);
      camera.position.add(move); orbit.target.add(move);
    }
    orbit.update(dt);
    if (!city) return;
    // Rise over a building rather than going into it.
    const roof = city.roofAt(camera.position.x, camera.position.z) + 6;
    if (camera.position.y < roof) { camera.position.y += (roof - camera.position.y) * Math.min(1, dt * 12); camera.lookAt(orbit.target); }
    // Stay over the ground, and near the town.
    const lift = -orbit.target.y, most = city.radius * 1.6 + 200, t = orbit.target.length();
    orbit.target.y += lift; camera.position.y += lift;
    if (t > most) { const back = orbit.target.clone().multiplyScalar(most / t - 1); orbit.target.add(back); camera.position.add(back); }
  }

  // ---- the pointer ----------------------------------------------------------------------------
  // Dragging, zooming and turning are OrbitControls'. This says what the pointer is on, and what a
  // press that stays put does.
  listen() {
    const { canvas, held } = this;
    // A page that has been selected, by Ctrl+A say, would have the browser drag a picture of the city about instead.
    canvas.addEventListener('pointerdown', () => getSelection()?.removeAllRanges());
    addEventListener('dragstart', (e) => { if (this.pressed || e.target === canvas) e.preventDefault(); });
    canvas.addEventListener('pointerdown', (e) => { if (!this.pressed) this.pressed = { id: e.pointerId, x: e.clientX, y: e.clientY, button: e.button, moved: false }; else this.pressed.moved = true; });
    canvas.addEventListener('pointermove', (e) => {
      const p = this.pressed;
      if (e.pointerType === 'mouse') this.mouse = { x: e.clientX, y: e.clientY, fresh: true };
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) p.moved = true;
    });
    canvas.addEventListener('pointerleave', () => { this.mouse = null; });
    canvas.addEventListener('pointercancel', () => { this.pressed = null; });
    canvas.addEventListener('pointerup', (e) => {
      const p = this.pressed; if (e.pointerId !== p?.id) return;
      this.pressed = null; if (this.mouse) this.mouse.fresh = true;
      if (p.moved || p.button !== 0) return;
      const thing = this.under(e.clientX, e.clientY);
      if (this.view === 'city') this.choose(thing); else if (thing) this.picked!(thing.name!);
    });
    addEventListener('keydown', (e) => { if (!this.on || (e.target as Element).matches('input, select') || e.ctrlKey || e.metaKey || e.altKey) return; held.add(e.key.toLowerCase()); if (e.key === 'Escape') this.choose(null); });
    addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
    addEventListener('blur', () => held.clear());
    const wake = () => { if (this.on) this.sound.wake(); };
    addEventListener('pointerdown', wake); addEventListener('keydown', wake);
    addEventListener('pointerup', wake);   // on a touchscreen, only lifting the finger counts as a click for sound
  }
  under(x: number, y: number) {
    const { camera } = this.cam, ray = this.ray ??= new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
    return this.views[this.view].find(ray, camera, x, y);
  }
  setHover(thing: Thing | null) {
    if (same(thing, this.hover) && !thing === !this.hover) return;
    this.hover = thing;
    this.lights[this.view][0]!.set(thing && !(this.chosen && same(thing, this.chosen)) ? thing.parts : []);
  }
  // Called every frame. Cats walk under a pointer that isn't moving, so it looks again now and then.
  point(now: number) {
    const { mouse, pressed, canvas } = this;
    // On the move everything slides past under the pointer, so nothing is picked out.
    if (this.guide) { this.setHover(null); canvas.style.cursor = pressed ? 'grabbing' : 'grab'; return; }
    if (!pressed && mouse && (mouse.fresh || now - this.looked > 120)) { mouse.fresh = false; this.looked = now; this.setHover(this.under(mouse.x, mouse.y)); } else if (!mouse || pressed?.moved) this.setHover(null);
    const cursor = pressed && (pressed.moved || !this.hover) ? 'grabbing' : this.hover ? 'pointer' : 'grab';
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor;
  }
  choose(thing: Thing | null) {
    this.chosen = thing; this.lights.city[1]!.set(thing?.parts); this.bubble.hidden = !thing;
    if (!thing) return;
    this.lights.city[0]!.set(); this.said = ''; this.describe(); this.city.poke(thing);
    const { item, lot } = thing;
    if (item) { if (item.car?.edge || item.driving) this.sound.model(item.ride); else this.sound.cat(item); } else this.sound.model(lot!.site ? 'site' : lot!.model);
  }
  forget() { this.hover = this.chosen = null; for (const l of Object.values(this.lights).flat()) l?.set(); this.bubble.hidden = true; }

  // ---- the figures ----------------------------------------------------------------------------
  // Fills in a list of what the city has, and returns what happens tomorrow.
  tally(list: HTMLElement) {
    const { lots, residents } = this.city.city, n = (f: (lot: Lot) => boolean) => lots.filter((l) => !l.site && f(l)).length, site = lots.find((l) => l.site);
    const beds = lots.reduce((s, l) => s + (l.site || !l.beds ? 0 : l.beds - l.people.length), 0);
    const rows: ([title: string, count: number, key?: string] | null)[] = [
      ['Residents', residents.length], ...LIFE.map(([k, title]): [string, number, string] => [title, 0, k]), null,
      ['Homes for 1 or 2', n((l) => l.type === 'small')], ['Homes for 3 to 5', n((l) => l.type === 'big')], ['Flats and towers', n((l) => l.type === 'flats' || l.type === 'tower')],
      ['Free beds', beds], ['Shops', n((l) => l.kind === 'shop')], ['Parks', n((l) => l.kind === 'park')], ['Landmarks', n((l) => l.kind === 'landmark')],
    ];
    list.replaceChildren(...rows.map((r) => {
      const d = document.createElement(r ? 'div' : 'hr');
      if (r) { const a = document.createElement('span'), b = document.createElement('b'); a.textContent = r[0]; b.textContent = r[1].toLocaleString('en-GB'); if (r[2]) b.dataset.life = r[2]; d.append(a, b); }
      return d;
    }));
    this.census(list);
    return site ? `Tomorrow: ${MODELS[site.model][1].replace(/ \(.*/, '').toLowerCase()} opens` : 'Tomorrow: someone takes a free bed';
  }
  census(list: HTMLElement) { const n: Record<string, number> = { ...this.city.town.count(), visitors: this.city.visiting.length }; for (const b of list.querySelectorAll<HTMLElement>('[data-life]')) b.textContent = n[b.dataset.life!].toLocaleString('en-GB'); }

  // ---- the bubble -----------------------------------------------------------------------------
  // Over whatever was clicked, saying who it is. It stays with a cat as it walks.
  describe() {
    const { item, lot } = this.chosen as Thing & { lot: Lot };         // one or the other
    let lines: (string | undefined)[];
    if (item?.visitor) lines = [item.name, 'somebody like you, just visiting', item.doing]; else if (item) lines = [item.name, `resident ${item.id}, moved in ${date(item.id)}`, item.doing]; else {
      const title = MODELS[lot.model][1].replace(/ \(.*/, '');
      lines = lot.site ? ['Building site', `${title}, opens tomorrow`] : [title, `built on day ${lot.day}`];
      if (lot.people && !lot.site) {
        const names = lot.people.slice(0, 6).map(nameOf), more = lot.people.length - names.length, inside = lot.people.filter((id) => { const c = this.city.town.cats[id - 1]; return c.at?.type === 'door' && c.at.lot.id === lot.id; }).length;
        lines.push(`${names.join(', ')}${more ? ` and ${more} more` : ''}`, `${lot.people.length} of ${lot.beds} beds taken, ${inside ? `${inside} at home` : 'everyone is out'}`);
      }
    }
    const text = lines.join('|'); if (text === this.said) return; this.said = text;
    this.bubble.replaceChildren(...lines.map((t, i) => { const d = document.createElement(i ? 'div' : 'b'); d.textContent = t!; return d; }));
  }
  floatBubble() {
    if (!this.chosen) return;
    const gone = this.chosen.item?.visitor && !(this.city.visiting as Somebody[]).includes(this.chosen.item!); if (gone) { this.choose(null); return; }
    const { item } = this.chosen, b = this.bubble, lot = this.chosen.lot ?? (item!.inside && item!.at?.lot) as Lot, spot = this.spot ??= new THREE.Vector3();
    this.describe();
    if (item && !lot) spot.set(item.x, item.y + (item.car?.edge || item.driving ? 13 : 10), item.z); else spot.set(lot.at!.x, (lot.site ? 32 : lot.height!) + 2, lot.at!.z);
    spot.project(this.cam.camera);
    const w = b.offsetWidth / 2 + 12, x = (spot.x + 1) / 2 * innerWidth, y = (1 - spot.y) / 2 * innerHeight - 10;
    b.style.visibility = spot.z > 1 || x < -80 || x > innerWidth + 80 || y > innerHeight + 80 ? 'hidden' : 'visible';
    b.style.transform = `translate(${Math.round(Math.max(w, Math.min(innerWidth - w, x)))}px, ${Math.round(Math.max(b.offsetHeight + (this.top ?? 80), y))}px) translate(-50%, -100%)`;
  }

  // ---- a frame --------------------------------------------------------------------------------
  // still: nobody moves. light: the hour to light the view by, if not the hour it is.
  frame(now: number, dt: number, hour: number, { still = false, light = hour } = {}) {
    if (this.guide) this.guide.tick(dt); else this.steer(dt);
    const { camera, orbit } = this.cam, v = this.views[this.view], city = v === this.city, away = camera.position.distanceTo(orbit.target);
    // High up, nothing is close: moving the near plane out keeps depth precise at a distance.
    // Walking about, walls and trees can be right beside it, so it starts nearer.
    const near = Math.max(this.guide ? NEAR : 1.5, (camera.position.y - 180) * 0.5);
    if (Math.abs(near - camera.near) > camera.near * 0.05) { camera.near = near; camera.updateProjectionMatrix(); }
    v.light.set(light, orbit.target, this.guide?.reach ?? Math.max(90, Math.min(away * 0.72, city ? (v as CityView).radius * 1.7 : 1e4)), camera);
    if (city) (v as CityView).tick(still ? 5 : now / 1000, Math.atan2(camera.position.x - orbit.target.x, camera.position.z - orbit.target.z), still ? 0 : dt, hour, camera, innerHeight * Math.min(devicePixelRatio, this.renderer.getPixelRatio()));
    this.point(now);
    for (const l of this.lights[this.view]) l?.tick(camera, 2.5);
    if (city) this.floatBubble();
    const { every } = LEVELS[this.level]; if (every > 1) this.renderer.shadowMap.needsUpdate = this.frames % every === 0;
    if (city) (v as CityView).lit.draw(this.renderer);
    this.renderer.render(v.scene, camera); this.frames++;
  }
}
