// Draws the city: its buildings, streets and woods, and everybody in it.
import * as THREE from 'three';
import { model, WHEEL } from '../models/models.ts';
import { TILE, hash, cityWithSites } from '../city/city.ts';
import { Town, PAINT } from '../city/town.ts';
import { layout, BASE } from '../city/layout.ts';
import { Ground } from '../city/ground.ts';
import { WHITE, Eye, Field, Crowd, batch, place, drop, stand, put } from './batches.ts';
import { uniforms, material } from './look.ts';
import { Light } from './light.ts';
import { LightMap } from './lightmap.ts';
import { meadow } from './meadow.ts';
import type { City, Lot } from '../city/city.ts';
import type { Plan } from '../city/layout.ts';
import type { Cat, Residents, Seen } from '../city/town.ts';
import type { Model, ModelName } from '../models/models.ts';
import type { Guest } from '../play/looks.ts';
import type { Item } from './batches.ts';
import type { Somebody, Thing } from './highlight.ts';
import type { Lit } from './lightmap.ts';


type Turning = Item & { k: number };           // k: which one of a ring it is
export class CityView {
  scene: THREE.Scene; light: Light; guests: Guest[]; group: THREE.Group | null; eye: Eye; lit: LightMap; town: Residents;
  crowd: Crowd; marks: Crowd; high: Field; low: Field; clouds: THREE.InstancedMesh; fluff: THREE.MeshBasicMaterial;
  city!: City; hour!: number; plan!: Plan; solid?: Ground | null; middle!: THREE.Vector3; radius!: number; now!: number; owed?: number;
  bounces!: { it: Item; from: number }[]; wheels!: Item[]; wheel!: THREE.InstancedMesh[]; arrow!: THREE.InstancedMesh; arrowOn?: boolean;
  called?: (cat: Cat) => void;            // a resident has meowed or honked at somebody
  constructor() {
    this.scene = new THREE.Scene();
    this.light = new Light(this.scene);
    this.scene.add(meadow());
    this.guests = [];                       // people walking about by hand: see play/play.ts
    this.group = null; this.eye = new Eye(); this.lit = new LightMap();
    this.town = new Town(Math.floor(Math.random() * 1e9)); this.crowd = new Crowd(this.scene); this.marks = new Crowd(this.scene, false);
    this.high = new Field(this.scene, true); this.low = new Field(this.scene, false);      // what casts a shadow, and what lies flat
    this.clouds = batch('cloud', Array.from({ length: 14 }, (_, k) => ({ k, sc: 0.8 + hash(k, 3) * 0.7 })).map((c) => ({ ...c, x: 0, z: 0 })), { shadow: false, moving: true, look: this.fluff = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) });
    this.scene.add(this.clouds);
  }

  // Everybody here by hand: whoever is at this screen, and whoever the server says is at others.
  get visiting() { return [...this.guests, ...(this.town.company?.list ?? [])]; }
  // Hands the residents over to somebody else, such as the server (net/shared.ts), or back to a town of our own.
  share(town: Residents | null) { this.town = town ?? new Town(Math.floor(Math.random() * 1e9)); if (this.city) this.town.open(this.city, this.hour); this.owed = 1; }

  // growing: how many days a new building takes to rise (0 = at once)
  show(day: number, hour: number, { growing = 0, trees = true } = {}) {
    if (this.group) {
      this.scene.remove(this.group);
      for (const o of this.group.children) drop(o as THREE.Mesh);
    }
    const g = this.group = new THREE.Group();
    const c = this.city = cityWithSites(day); this.hour = hour;
    const plan = this.plan = layout(c, { trees }), map = new Map<ModelName, Item[]>(), low = new Map<ModelName, Item[]>();
    this.solid = null; this.middle = new THREE.Vector3(plan.middle.x, 0, plan.middle.z); this.radius = plan.radius;
    for (const item of plan.tiles) {
      const l = item.lot; if (!l) { put(low, item.name, item); continue; }
      const age = growing && !l.site ? Math.min(1, (day - l.day + 1) / growing) : 1;
      Object.assign(item, { a: l.wall, b: l.roof, seed: l.seed, sy: 1 - (1 - age) ** 2 * 0.85 }); l.at = item; l.height = model(item.name).height;
      put(map, item.name, item);
    }
    for (const item of plan.things) put(map, item.name, item);
    this.wheels = map.get('ferrisWheel') ?? [];
    this.high.fill(map); this.low.fill(low);
    this.lit.open(plan.lamps);

    this.bounces = [];
    this.town.open(c, hour);
    this.wheel = [];
    if (this.wheels.length) {
      const rims = batch('ferrisRim', this.wheels.map((w) => ({ ...w, y: 0 })), { moving: true });
      const cabins = batch('ferrisCabin', this.wheels.flatMap((w) => PAINT.map((a, k) => ({ ...w, a, k }))), { moving: true });
      g.add(rims, cabins); this.wheel = [rims, cabins];
    }
    // The arrow over the newest resident's home.
    const newest = c.lots[c.residents.at(-1)!.home];
    this.arrow = batch('arrow', [{ x: newest.at!.x, y: newest.height! + 6, z: newest.at!.z }], { shadow: false, moving: true });
    this.arrowOn ??= true;
    g.add(this.arrow);
    this.scene.add(g);
    return c;
  }

  // What is solid in this city, worked out when somebody first walks in it.
  get ground() { return this.solid ??= new Ground(this.plan); }

  // What is under the pointer: { id, item, parts } for a resident, { lot, parts } for a building, or null.
  // Residents are small and keep moving, so anywhere close to one counts.
  find(ray: THREE.Raycaster, camera: THREE.PerspectiveCamera, x: number, y: number): Thing | null {
    const hit = this.hit(ray.ray), far = (hit?.away ?? Infinity) + 8, lot = hit?.lot, p = new THREE.Vector3();
    const zoom = innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
    let found: Thing | null = lot ? { lot, parts: [lot.at!] } : null, best = 1;
    for (const item of [...this.town.cats, ...(this.town.company?.list ?? [])] as Somebody[]) {
      if (!item.seen.name) continue;
      const size = item.car?.edge || item.driving ? 8 : 4, away = p.set(item.x, item.y + size * 0.9, item.z).distanceTo(camera.position);
      if (away > far) continue;
      p.project(camera);
      const near = Math.hypot((p.x + 1) / 2 * innerWidth - x, (1 - p.y) / 2 * innerHeight - y) / Math.max(8, size * zoom / away);
      if (near < best && p.z < 1) { best = near; found = { id: item.id, item, parts: [item.seen] }; }
    }
    return found;
  }
  // The first building along a ray: by the box round each, then by the shape of those it could be.
  hit(ray: THREE.Ray) {
    const box = new THREE.Box3(), p = new THREE.Vector3(), near: { lot: Lot; m: Model; away: number }[] = [], probe = new THREE.Mesh(undefined, material), caster = new THREE.Raycaster(ray.origin, ray.direction);
    for (const lot of this.city.lots) {
      const { x, y, z } = lot.at as Required<Item>, m = model(lot.at!.name!), w = m.width / 2 + 1;
      if (lot.at!.mesh && ray.intersectBox(box.set(p.set(x - w, y, z - w).clone(), p.set(x + w, y + m.height + 1, z + w)), p)) near.push({ lot, m, away: p.distanceTo(ray.origin) });
    }
    let best: { lot: Lot; away: number } | null = null;
    for (const { lot, m, away } of near.sort((a, b) => a.away - b.away)) {
      if (best && away > best.away) break;
      probe.geometry = m.lod(lot.at!.level!); probe.matrixWorld.fromArray(lot.at!.m!);
      const h = caster.intersectObject(probe, false)[0];
      if (h && (!best || h.distance < best.away)) best = { lot, away: h.distance };
    }
    return best;
  }
  // A hop from a cat, a wobble from a building.
  poke(thing: Thing) { if (thing.item) thing.item.hop = this.now; else this.bounces.push({ it: thing.lot!.at!, from: this.now }); }

  // How high the building at a point stands, or 0 over roads, parks and open ground.
  roofAt(x: number, z: number) {
    const tx = Math.floor(x / TILE) + 1, tz = Math.floor(z / TILE) + 1;
    const l = this.city.lots.find((q) => q.kind !== 'park' && tx >= q.tx && tx < q.tx + q.size && tz >= q.tz && tz < q.tz + q.size);
    return l ? (l.site ? 34 : l.model === 'ferrisWheel' ? WHEEL.y + WHEEL.r : l.height!) : 0;
  }

  // facing: the way to turn anything that should look at the camera
  tick(t: number, facing: number, dt: number, hour: number, camera: THREE.PerspectiveCamera, height: number) {
    this.now = t; this.hour = hour;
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
  people(t: number, facing: number, hour: number) {
    this.town.tick(Math.min(0.1, this.owed!), hour); this.owed = 0; this.high.fresh = false;
    // Anybody who has just meowed or honked at someone gives a hop.
    for (const id of this.town.calls.splice(0)) { const c = this.town.cats[id - 1]; if (c && !c.inside) { c.hop = t; this.called?.(c); } }
    const eye = this.eye, crowd = this.crowd, marks = this.marks, lights: Lit[] = []; crowd.begin(eye); marks.begin(eye);
    for (const c of this.town.cats) {
      c.seen.name = null;
      if (c.inside) continue;
      const jump = (t - (c.hop ?? -9)) / 0.45, up = jump < 1 ? Math.sin(jump * Math.PI) * 5 : 0;
      if (c.car?.edge) { this.car(c, c.seen, c.x, c.y + up, c.z, c.r, c.car.grow, 0, t); lights.push({ ride: c.ride, x: c.x, z: c.z, r: c.r, grow: c.car.grow }); continue; }
      const here = c.at && this.town.now - c.since!, pop = here && c.asleep ? Math.min(1, here * 4) : 1;
      if (c.asleep) crowd.add(`loaf-${c.fur}`, c.seen, c.x, c.y + up, c.z, c.r, 0, c.sc * pop, 1 + Math.sin(t * 1.6 + c.phase) * 0.035, c.a, 0);
      else if (c.at || c.waits) crowd.add(c.look, c.seen, c.x, c.y + up + Math.max(0, Math.sin(t * 2.6 + c.phase)) * 0.35, c.z, c.r, Math.sin(t * 1.3 + c.phase) * 0.05, c.sc, 1, c.a, 0);
      else this.stroll(c, c.seen, c.y + up);
      // Sleepy Zs, and hearts from anyone having a nice time.
      if (c.at && (c.asleep || c.phase % 1 < 0.45)) { const p = (t * 0.3 + c.phase) % 1; marks.add(c.asleep ? 'zed' : 'heart', null, c.x + Math.sin(p * 6) * 0.8, c.y + (c.asleep ? 6 : 8.5 * c.sc) + p * 7, c.z, facing, 0, Math.max(0.01, Math.sin(p * Math.PI)), 1, null, 0); }
    }
    for (const g of this.visiting) {
      const jump = (t - (g.hop ?? -9)) / 0.45, up = jump < 1 ? Math.sin(jump * Math.PI) * 5 : 0; g.seen.name = null;
      if (g.car) { this.car(g, g.driving ? g.seen : null, g.car.x, g.car.y + (g.driving ? up : 0), g.car.z, g.car.r, g.car.grow, g.car.lean, t); if (g.driving) lights.push({ ride: g.ride, ...g.car }); }
      if (g.driving) continue;
      if (g.air || up) crowd.add(g.look, g.seen, g.x, g.y + up, g.z, g.r, 0, g.sc, 1.08, g.a, 0); else if (g.moving) this.stroll(g, g.seen, g.y); else crowd.add(g.look, g.seen, g.x, g.y, g.z, g.r, Math.sin(t * 1.3) * 0.03, g.sc, 1 + Math.sin(t * 2.6) * 0.015, g.a, 0);
    }
    crowd.end(); marks.end();
    if (uniforms.uNight.value > 0.01) this.lit.cars(lights);
  }
  // One walking cat, rocking from foot to foot, and one car, which unfolds as `grow` goes from 0 to 1.
  stroll(c: Cat | Guest, seen: Seen, y: number) { const step = c.gone * 0.95; this.crowd.add(c.look, seen, c.x, y + Math.abs(Math.sin(step)) * 0.9, c.z, c.r, Math.sin(step) * 0.1, c.sc, 1, c.a, 0); }
  car(c: Cat | Guest, seen: Seen | null, x: number, y: number, z: number, r: number, g: number, lean: number, t: number) { const k = g < 1 ? Math.max(0.01, g * (1 + Math.sin(g * Math.PI) * 0.25)) : 1; this.crowd.add(c.ride, seen, x, y, z, r, lean, k, 1 + Math.sin(t * 9 + c.phase) * 0.008, c.paint, c.seed); }
  scenery(t: number, facing: number) {
    this.clouds.userData.items.forEach((it: Turning, i: number) => {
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
      cabins.userData.items.forEach((it: Turning, i: number) => {
        const b = a + it.k * Math.PI / 4;
        place(cabins, i, { x: it.x + Math.cos(b) * WHEEL.r, y: BASE + WHEEL.y + Math.sin(b) * WHEEL.r - 14, z: it.z });
      });
      rims.instanceMatrix.needsUpdate = cabins.instanceMatrix.needsUpdate = true;
    }
    const it = this.arrow.userData.items[0];
    this.arrow.visible = this.arrowOn!;
    place(this.arrow, 0, { ...it, y: it.y + Math.abs(Math.sin(t * 2.5)) * 7, r: facing }); this.arrow.instanceMatrix.needsUpdate = true;
    uniforms.uLamps.value = uniforms.uNight.value;
  }
}
