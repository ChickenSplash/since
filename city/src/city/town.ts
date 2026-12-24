// Everybody's day: who is where, how they get there, and the traffic. Nothing is drawn here.
//
// Cats leave home by the door, walk the pavements, cross at the zebra crossings, go into shops, stand
// about in parks, nap on roofs, call on friends and go home to bed. Longer trips are made by car: it
// unfolds at the kerb, keeps left, queues, gives way and folds up again on arrival.
import { TILE, at, colStart, hash } from './city.ts';
import { MODELS, SIZE, FURS, EXTRAS, way, places } from '../models/models.ts';
import type { Block, City, Lot, Resident } from './city.ts';
import type { Extra, Fur, ModelName, PlaceType } from '../models/models.ts';
import type { Mover } from './boxes.ts';
import type { Ground } from './ground.ts';
import type { Company } from '../net/company.ts';
import { search } from './search.ts';
import { nameOf } from './names.ts';
import { roomAhead, junctionTaken, impatient, crossingClear, stepAside } from './react.ts';

export const GROUND = 0.05, KERB = GROUND + 1;      // the road's surface, and that of pavements and lots
const HALF = TILE / 2, LANE = SIZE.lane / 2, BEND = HALF - SIZE.pavement;
const DIRS = [[1, 0], [0, -1], [-1, 0], [0, 1]];     // east, north, west, south: each is a left turn from the last
const ARM = [2, 1, 8, 4];                            // the same four, as roads() in city.ts numbers them
export const JUMPERS = ['#ff7f9e', '#7cc0ea', '#ffd866', '#7fd0a8', '#b99aea', '#fffaf4', '#ffa676', '#8b9be0'];
export const PAINT = ['#ff8a8a', '#86c6ee', '#ffdb70', '#93dcb8', '#fff6ee', '#ffa8c6', '#b9a2ea', '#ffb37a'];
// What a cat, a car or a person was last drawn as, and where, so the pointer can pick it out. No name: out of sight.
export interface Seen { name: ModelName | null; level: number; m: Float32Array }
// Somewhere to be. Doors take any number; the rest hold one cat each, and k says which it is.
export interface Stop { lot: Lot; type: PlaceType; k?: number }
// A resident as anybody can see it: all the picture and the figures need, whoever is moving it.
export interface Cat {
  id: number; fur: Fur; name: string; look: ModelName; a: string; sc: number; up: number; bed: number; pace: number; off: number;
  phase: number; seed: number; paint: string; ride: Ride; home: number; seen: Seen;
  x: number; y: number; z: number; r: number; gone: number; sx: number; sz: number;
  at?: Stop | null; car?: { edge: unknown; grow: number } | null; doing?: string; since?: number;
  inside?: boolean; asleep?: boolean; waits?: boolean; hop?: number;
}
// Whoever moves the residents: a Town, or the server by way of a SharedTown (net/shared.ts).
export interface Residents {
  now: number; cats: Cat[]; calls: number[]; company?: Company; inTheWay?: Mover[]; ground?: Ground | null;
  open(c: City, hour: number): void; settle(hour: number): void; tick(dt: number, hour: number): void; count(): Census;
}
export type Census = Record<'walking' | 'driving' | 'out' | 'inside' | 'napping' | 'home', number>;

// The rest is for the town's own use.
interface Point { x: number; z: number; y: number; hop?: boolean; cross?: Zebra }
export interface Leg extends Point { ox: number; oy: number; oz: number; l: number; on?: boolean }
interface Zebra { cats: number; cars: number; hold: number }
interface Bounds { x0: number; x1: number; z0: number; z1: number }
type OpenBlock = Block & Bounds;
type OpenCity = Omit<City, 'blocks'> & { blocks: OpenBlock[] };
// One end of a trip: the points from a place out to the pavement, and the side of the block that is on.
interface End { pts: Point[]; b: OpenBlock; side: number }
interface Junction { i: number; j: number; by: Set<Driven>; line: Set<Driven>; arms: number }
// One lane from a junction to the next. L: how long. J: the junction it leads to.
interface Edge { k: number; d: number; dx: number; dz: number; L: number; J: Junction; x: number; z: number; cars: Driven[]; leaving?: Driven | null }
// Where something is along its lane: s is less than 0 while it is still crossing the junction from `prev`, a way P long.
export interface OnRoad { edge: Edge; prev?: Edge; turn?: number; P?: number; s?: number; cat?: Placed }
export interface Placed { x: number; y: number; z: number; r: number }
// edge: null until it has unfolded.
export interface Car {
  cat: Walker; half: number; route: Edge[]; stop: number; s: number; v: number; wait: number; grow: number; edge: Edge | null; dest: End;
  prev?: Edge; turn?: number; P?: number; J?: Junction | null; zebra?: Zebra[]; why?: 'full' | 'busy' | 'cats' | 'blocked' | null;
  held?: number; honk?: number; done?: boolean;
}
export type Driven = Car & { edge: Edge };
// A resident with plans of its own.
export interface Walker extends Cat {
  at: Stop | null; car: Car | null; wants: Stop | null; path: Leg[] | null; leg: number; d: number; start: End;
  until: number; since: number; doing: string; bx: number; by: number; bz: number; face?: number; stuck?: boolean; called?: number;
}

export type Ride = 'car' | 'taxi' | 'van' | 'iceCreamVan' | 'milkFloat' | 'bus';
export const HALVES: Record<Ride, number> = { car: 7.5, taxi: 7.5, van: 9.5, iceCreamVan: 9.5, milkFloat: 9.5, bus: 15 };
const turnTo = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };
const titleOf = (l: Lot) => MODELS[l.model][1].replace(/ \(.*/, '').toLowerCase();

// Everything about a resident that never changes, and somewhere to keep what does.
export function resident(id: number, home: number): Cat {
  const furs = Object.keys(FURS) as Fur[], fur = furs[Math.floor(hash(id, 42) * furs.length)], ride = hash(id, 46), owl = hash(id, 57) < 0.07;
  return {
    id, fur, name: nameOf(id), look: `cat-${fur}-${EXTRAS[hash(id, 43) < 0.45 ? 0 : 1 + Math.floor(hash(id, 44) * (EXTRAS.length - 1))] as Extra}`,
    a: JUMPERS[Math.floor(hash(id, 45) * JUMPERS.length)], sc: hash(id, 54) < 0.18 ? 0.68 : 0.94 + hash(id, 55) * 0.1,    // some are kittens
    up: owl ? 17 + hash(id, 58) * 2 : 5.8 + hash(id, 58) * 3, bed: owl ? 4 + hash(id, 59) : 19.6 + hash(id, 59) * 3.6,
    pace: 6 + hash(id, 52) * 3, off: 2.4 + hash(id, 51) * 1.9, phase: hash(id, 60) * 90, seed: hash(id, 48), paint: PAINT[Math.floor(hash(id, 47) * PAINT.length)],
    ride: ride < 0.58 ? 'car' : ride < 0.7 ? 'taxi' : ride < 0.79 ? 'van' : ride < 0.86 ? 'milkFloat' : ride < 0.93 ? 'iceCreamVan' : 'bus',
    home, seen: { name: null, level: 0, m: new Float32Array(16).fill(1, 15) }, x: 0, y: KERB, z: 0, r: 0, gone: 0, sx: 0, sz: 0,
  };
}
// How many are doing what, for the figures on the page.
export function census(cats: Cat[]) {
  const n: Census = { walking: 0, driving: 0, out: 0, inside: 0, napping: 0, home: 0 };
  for (const c of cats) n[!c.at ? (c.car?.edge ? 'driving' : 'walking') : c.at.type === 'nap' ? 'napping' : c.at.type === 'spot' ? 'out' : c.at.lot.id === c.home ? 'home' : 'inside']++;
  return n;
}

export class Town implements Residents {
  state: number; now: number; cats: Walker[]; cars: Driven[];
  inTheWay: Mover[]; ground: Ground | null; calls: number[];
  crossings: Map<string, Zebra>; junctions: Map<string, Junction>; edges: Map<number, Edge>; taken: Map<string, number>;
  city!: OpenCity; hour!: number; blocks!: Map<string, OpenBlock>; shared!: Lot[]; lived!: Lot[]; near!: Map<string, Lot[]>; most!: number; turn?: number;
  constructor(seed = 1) {
    this.state = seed; this.now = 0; this.cats = []; this.cars = [];
    // Whoever is walking or driving about by hand, as boxes, and what is solid; and residents who have just
    // meowed or honked at them, for whoever runs the town to take. See react.ts.
    this.inTheWay = []; this.ground = null; this.calls = [];
    this.crossings = new Map(); this.junctions = new Map(); this.edges = new Map(); this.taken = new Map();
  }
  random() { let t = this.state = (this.state + 0x6d2b79f5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  pick<T>(list: T[]) { return list[Math.floor(this.random() * list.length)]; }

  // Take on a day's city. Going forward a day keeps everyone where they are; anything else starts them afresh.
  open(c: City, hour: number) {
    const kept = this.city && c.days >= this.city.days && Math.abs(hour - this.hour) < 1;
    this.city = c as OpenCity; this.hour = hour;
    this.blocks = new Map((c as OpenCity).blocks.map((b) => [`${b.i},${b.j}`, b]));
    for (const b of (c as OpenCity).blocks) { b.x0 = at(b.x) - HALF; b.x1 = at(b.x + b.w - 1) + HALF; b.z0 = at(b.z) - HALF; b.z1 = at(b.z + 1) + HALF; }
    this.shared = c.lots.filter((l) => !l.site && l.kind !== 'home');
    this.lived = c.lots.filter((l) => !l.site && l.kind === 'home');
    this.near = new Map();
    this.most = 0;
    for (const b of (c as OpenCity).blocks) this.most += (b.x1 - b.x0 + b.z1 - b.z0) / 150;     // cars allowed out at once
    for (const e of this.edges.values()) e.J.arms = this.arms(e.J);
    if (!kept) return this.settle(hour);
    for (const cat of this.cats) for (const p of [cat.at, cat.wants]) if (p) p.lot = c.lots[p.lot.id];
    for (let id = this.cats.length + 1; id <= c.residents.length; id++) this.cats.push(this.start(this.move(id)));
  }
  // Put everyone somewhere likely for the hour, some of them already on their way.
  settle(hour: number) {
    this.hour = hour;
    this.cars = []; this.crossings.clear(); this.junctions.clear(); this.edges.clear(); this.taken.clear();
    this.cats = this.city.residents.map((r) => this.move(r.id));
    for (const cat of this.cats) this.start(cat);
  }
  move(id: number) { return resident(id, this.city.residents[id - 1].home) as Walker; }        // start() fills in the rest
  awake(cat: Cat, h = this.hour) { return cat.up < cat.bed ? h >= cat.up && h < cat.bed : h >= cat.up || h < cat.bed; }

  start(cat: Walker) {
    this.arrive(cat, { lot: this.city.lots[cat.home], type: 'door' });
    cat.until = this.now + this.random() * 25;
    if (!this.awake(cat) || this.random() < 0.12) return cat;
    if (this.random() < 0.45) {                      // already there
      const to = this.choose(cat);
      if (to && this.take(cat, to)) { this.leave(cat); this.arrive(cat, to); cat.until = this.now + 4 + this.random() * 40; }
    } else {                                         // on the way
      this.decide(cat);
      if (cat.car) this.seat(cat);
      else if (cat.path) {
        const whole = cat.path.reduce((n, p) => n + p.l, 0); let d = this.random() * whole * 0.9;
        while (cat.leg < cat.path.length - 1 && d > cat.path[cat.leg].l) { d -= cat.path[cat.leg].l; cat.leg++; }
        cat.d = Math.min(d, cat.path[cat.leg].l); const p = cat.path[cat.leg]; if (p.cross) { p.cross.cats++; p.on = true; }
        this.step(cat, 0);
      }
    }
    return cat;
  }

  // Drop a car somewhere along its route, if there is a gap. If not, its driver is still on the way to it.
  seat(cat: Walker) {
    const { car } = cat as { car: Driven }, full = car.route, skip = Math.floor(this.random() * full.length);
    for (const k of [skip, 0]) {
      const e = full[k], from = k ? car.half + 3 : this.along(cat.start, e, car.half), last = k === full.length - 1 ? car.stop : e.L - car.half - 12;
      for (let n = 0; n < 5; n++) {
        const s = from + this.random() * (last - from);
        if (last < from || this.cars.length >= this.most || e.cars.some((o) => Math.abs(o.s - s) < o.half + car.half + 6)) continue;
        Object.assign(car, { route: full.slice(k), edge: e, s, grow: 1 }); e.cars.push(car); e.cars.sort((a, b) => b.s - a.s);
        this.cars.push(car); cat.path = null; cat.inside = false; this.pose(car); return;
      }
    }
  }

  // ---- places ---------------------------------------------------------------------------------
  // A place is { lot, type: 'door' | 'spot' | 'nap', k }. Doors take any number; the rest hold one cat.
  key(p: Stop) { return `${p.lot.id}:${p.type}:${p.k}`; }
  take(cat: Walker, p: Stop) { if (p.type === 'door') return true; const k = this.key(p); if (this.taken.has(k)) return false; this.taken.set(k, cat.id); return true; }
  leave(cat: Walker) { if (cat.at && cat.at.type !== 'door' && this.taken.get(this.key(cat.at)) === cat.id) this.taken.delete(this.key(cat.at)); cat.at = null; }
  turned(l: Lot, x: number, z: number) { const c = Math.cos(l.turn * Math.PI / 2), s = Math.sin(l.turn * Math.PI / 2), m = (l.size - 1) * HALF; return { x: at(l.tx) + m + x * c + z * s, z: at(l.tz) + m - x * s + z * c }; }
  arrive(cat: Walker, p: Stop) {
    const w = way(p.lot.model, p.type, p.k), q = this.turned(p.lot, w.x, w.z);
    if (p.type === 'door') cat.sx = cat.sz = 0;
    Object.assign(cat, { at: p, bx: q.x, by: KERB + w.y, bz: q.z, x: q.x + cat.sx, z: q.z + cat.sz, y: KERB + w.y, inside: p.type === 'door', asleep: p.type === 'nap', path: null, car: null, wants: null, since: this.now });
    if (p.type !== 'door') cat.face = w.r + p.lot.turn * Math.PI / 2;
    const own = p.lot.id === cat.home, title = titleOf(p.lot);
    cat.doing = p.type === 'nap' ? (own ? 'napping on the roof' : p.lot.beds ? 'napping on a neighbour\'s roof' : `napping at the ${title}`)
      : p.type === 'spot' ? `out at the ${title}` : own ? (this.awake(cat) ? 'at home' : 'in bed') : p.lot.beds ? `visiting ${nameOf(p.lot.people.find((o) => o !== cat.id) ?? p.lot.people[0])}` : `shopping at the ${title}`;
    const [least, more] = p.type === 'nap' ? [50, 100] : p.type === 'spot' ? [25, 60] : own ? [10, 45] : [15, 40];
    cat.until = this.now + least + this.random() * more;
  }
  // The shared places (or homes) closest to a block, worked out once.
  around(block: number, homes: boolean) {
    const key = `${block},${homes}`;
    if (!this.near.has(key)) {
      const b = this.city.blocks[block], x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, far = (l: Lot) => Math.hypot(at(l.tx) - x, at(l.tz) - z);
      this.near.set(key, (homes ? this.lived : this.shared).map((l): [number, Lot] => [far(l), l]).sort((p, q) => p[0] - q[0]).slice(0, homes ? 7 : 8).map((p) => p[1]));
    }
    return this.near.get(key)!;
  }
  free(lot: Lot, type: PlaceType) {
    const n = places(lot.model, type), list: Stop[] = [];
    for (let k = 0; k < n; k++) if (!this.taken.has(`${lot.id}:${type}:${k}`)) list.push({ lot, type, k });
    return list.length ? this.pick(list) : null;
  }
  // Most of life happens near home; now and then somebody fancies the other side of town.
  choose(cat: Walker): Stop | null {
    const home = this.city.lots[cat.home], here = cat.at?.lot ?? home, near = (homes: boolean) => this.pick(this.around(home.block, homes)), r = this.random();
    if (r < 0.1 && here !== home) return { lot: home, type: 'door' };
    if (r < 0.22) { const l = near(true); if (l !== here && l.people!.length) return { lot: l, type: 'door' }; }
    const sleepy = r > (this.hour > 11.5 && this.hour < 16.5 ? 0.76 : 0.9);
    for (let n = 0; n < 6; n++) {
      const l = !sleepy && this.random() < 0.1 ? this.pick(this.shared) : near(sleepy && this.random() < 0.6);
      if (!l || l === here) continue;
      if (!sleepy && l.kind === 'shop' && this.random() < 0.5) return { lot: l, type: 'door' };
      const p = this.free(l, sleepy ? 'nap' : 'spot');
      if (p) return p;
    }
    const l = near(false);
    return l && l.kind === 'shop' && l !== here ? { lot: l, type: 'door' } : null;
  }

  // ---- trips ----------------------------------------------------------------------------------
  // The way between a place and the pavement in front of it, as points from the place outwards.
  out(p: Stop, off: number): End {
    const w = way(p.lot.model, p.type, p.k), b = this.city.blocks[p.lot.block], pts: Point[] = w.path.map(([x, z, y = 0, hop]) => ({ ...this.turned(p.lot, x, z), y: KERB + y, hop }));
    const side = ((w.back ? 2 : 0) + p.lot.turn) % 4;  // 0 south, 1 east, 2 north, 3 west, as the lot's front turns
    const g = pts.at(-1)!, edge = [[g.x, b.z1 + off], [b.x1 + off, g.z], [g.x, b.z0 - off], [b.x0 - off, g.z]][side];
    pts.push({ x: edge[0], z: edge[1], y: KERB });
    return { pts, b, side };
  }
  corner(b: Bounds, c: number, off: number): Point { return { x: c === 1 || c === 2 ? b.x1 + off : b.x0 - off, z: c < 2 ? b.z1 + off : b.z0 - off, y: KERB }; }
  crossing(i: number, j: number, arm: number) { const k = `${i},${j},${arm}`; if (!this.crossings.has(k)) this.crossings.set(k, { cats: 0, cars: 0, hold: 0 }); return this.crossings.get(k)!; }
  // Corners are numbered round each block: 0 south-west, 1 south-east, 2 north-east, 3 north-west.
  over(b: Block, c: number) {
    const { i, j } = b;
    return [[[i - 1, j, 1, i, j + 1, 1], [i, j + 1, 3, i, j + 1, 2]], [[i + 1, j, 0, i + 1, j + 1, 1], [i, j + 1, 2, i + 1, j + 1, 8]],
      [[i + 1, j, 3, i + 1, j, 4], [i, j - 1, 1, i + 1, j, 8]], [[i - 1, j, 2, i, j, 4], [i, j - 1, 0, i, j, 2]]][c];
  }
  walk(from: End, to: End, off: number) {
    const p = from.pts.at(-1)!, q = to.pts.at(-1)!, blocks = this.city.blocks, far = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
    let mid: Point[] = [];
    if (from.b !== to.b || from.side !== to.side) {
      const ends = [to.side, (to.side + 1) % 4], spot = (n: number) => this.corner(blocks[n >> 2], n & 3, off);
      const nodes = search([from.side, (from.side + 1) % 4].map((c): [number, number] => [from.b.id * 4 + c, far(p, this.corner(from.b, c, off))]), (n) => n === -1, (n, add) => {
        const b = blocks[n >> 2], c = n & 3, here = spot(n);
        if (b === to.b && ends.includes(c)) add(-1, far(here, q));
        for (const d of [(c + 1) % 4, (c + 3) % 4]) add(b.id * 4 + d, far(here, this.corner(b, d, off)));
        for (const [i, j, d] of this.over(b, c)) { const o = this.blocks.get(`${i},${j}`); if (o) add(o.id * 4 + d, TILE - 2 * off + 14); }
      }, (n) => (n < 0 ? 0 : far(spot(n), q)));
      if (!nodes) return null;
      nodes.pop();
      mid = nodes.map((n, k) => {
        const s = spot(n);
        if (k && nodes[k - 1] >> 2 !== n >> 2) { const b = blocks[nodes[k - 1] >> 2], o = blocks[n >> 2], [, , , i, j, arm] = this.over(b, nodes[k - 1] & 3).find(([i, j]) => i === o.i && j === o.j)!; s.cross = this.crossing(i, j, arm); }
        return s;
      });
    }
    return [...from.pts, ...mid, ...to.pts.toReversed().map((s, k, all) => ({ ...s, hop: all[k - 1]?.hop }))];
  }
  legs(cat: Walker, pts: Point[]) { cat.path = pts.slice(1).map((p, k) => { const o = pts[k]; return { ...p, ox: o.x, oy: o.y, oz: o.z, hop: p.hop, l: Math.max(0.01, Math.hypot(p.x - o.x, p.z - o.z, p.hop ? p.y - o.y : 0)) }; }); cat.leg = 0; cat.d = 0; }

  decide(cat: Walker) {
    const tired = !this.awake(cat), home: Stop = { lot: this.city.lots[cat.home], type: 'door' };
    if (tired && cat.at!.lot.id === cat.home && cat.at!.type === 'door') { cat.until = this.now + 2 + this.random() * 5; cat.doing = 'in bed'; return; }
    const to = tired ? home : this.choose(cat);
    if (!to || !this.take(cat, to)) { cat.until = this.now + 3 + this.random() * 8; return; }
    const from = this.out(cat.at!, cat.off), dest = this.out(to, cat.off), a = from.pts.at(-1)!, b = dest.pts.at(-1)!, far = Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
    const drives = far > 130 && this.random() < (far > 330 ? 0.9 : 0.3) && this.cars.length < this.most;
    const route = drives && this.drive(from, dest);
    if (!route && far > 500 && !tired) {              // too far to walk: think again
      if (to.type !== 'door') this.taken.delete(this.key(to));
      cat.until = this.now + 1 + this.random() * 4; return;
    }
    const pts = route ? from.pts : this.walk(from, dest, cat.off);
    const stairs = cat.at!.type === 'nap' && way(cat.at!.lot.model, 'nap', cat.at!.k).stairs;
    this.leave(cat);
    Object.assign(cat, { inside: stairs, asleep: false, wants: to, start: from, car: null, until: this.now + (stairs ? 1.2 : 0) });
    this.legs(cat, pts!);
    const own = to.lot.id === cat.home, where = own ? 'home' : to.lot.beds ? (to.type === 'nap' ? 'to a sunny roof' : 'to see a friend') : `to the ${titleOf(to.lot)}`;
    if (route) { cat.car = { cat, half: HALVES[cat.ride], route, stop: 0, s: 0, v: 0, wait: 0, grow: 0, edge: null, dest }; cat.car.stop = this.along(dest, route.at(-1)!, cat.car.half); cat.doing = `driving ${where}`; } else cat.doing = `walking ${where}`;
  }

  // ---- roads ----------------------------------------------------------------------------------
  // Junction i,j is north-west of block i,j. An edge is one lane from one junction to the next.
  open2(i: number, j: number) { return this.blocks.has(`${i},${j}`); }
  leads(i: number, j: number, d: number) { return d === 0 ? this.open2(i, j) || this.open2(i, j - 1) : d === 1 ? this.open2(i, j - 1) || this.open2(i - 1, j - 1) : d === 2 ? this.open2(i - 1, j) || this.open2(i - 1, j - 1) : this.open2(i, j) || this.open2(i - 1, j); }
  arms(J: Pick<Junction, 'i' | 'j'>) { return [0, 1, 2, 3].filter((d) => this.leads(J.i, J.j, d)).length; }
  junction(i: number, j: number) { const k = `${i},${j}`; if (!this.junctions.has(k)) { const J = { i, j, by: new Set(), line: new Set() } as unknown as Junction; J.arms = this.arms(J); this.junctions.set(k, J); } return this.junctions.get(k)!; }
  edge(i: number, j: number, d: number) {
    const k = ((i + 512) * 1024 + j + 512) * 4 + d;
    if (!this.edges.has(k)) {
      const [dx, dz] = DIRS[d], x = at(colStart(i) - 1), z = at(j * 3 - 1), L = Math.abs(at(colStart(i + dx) - 1) - x) + Math.abs(at((j + dz) * 3 - 1) - z) - TILE;
      this.edges.set(k, { k, d, dx, dz, L, J: this.junction(i + dx, j + dz), x: x + dx * HALF + dz * LANE, z: z + dz * HALF - dx * LANE, cars: [] });
    }
    return this.edges.get(k)!;
  }
  lane({ b, side }: End) { return side === 0 ? this.edge(b.i, b.j + 1, 0) : side === 1 ? this.edge(b.i + 1, b.j + 1, 1) : side === 2 ? this.edge(b.i + 1, b.j, 2) : this.edge(b.i, b.j, 3); }
  along(end: End, e: Edge, half: number) { const g = end.pts.at(-1)!; return Math.max(half + 3, Math.min(e.L - half - 3, (g.x - e.x) * e.dx + (g.z - e.z) * e.dz)); }
  after(e: Edge) { return [0, 1, 3].map((t) => (e.d + t) % 4).filter((d) => this.leads(e.J.i, e.J.j, d)).map((d) => this.edge(e.J.i, e.J.j, d)); }
  drive(from: End, to: End) {
    const a = this.lane(from), b = this.lane(to), byKey = this.edges;
    if (a === b && this.along(to, a, 15) > this.along(from, a, 15) + 30) return [a];
    const keys = search(this.after(a).map((e): [number, number] => [e.k, e.L]), (k) => k === b.k, (k, add) => { const e = byKey.get(k)!; for (const n of this.after(e)) add(n.k, n.L + 40 + (n.d === e.d ? 0 : 12)); }, (k) => { const e = byKey.get(k)!; return Math.abs(e.x - b.x) + Math.abs(e.z - b.z) - 60; });
    return keys && [a, ...keys.map((k) => byKey.get(k)!)];
  }
  // Unfold at the kerb, if there is room in the lane.
  ride(cat: Walker) {
    const { car } = cat as { car: Driven }, e = car.route[0], s = this.along(cat.start, e, car.half);
    const gone = e.leaving && e.L + e.leaving.s + e.leaving.P!;
    if (gone && gone - s < e.leaving!.half + car.half + 3) return false;
    if (this.inTheWay.length) { const at = { edge: e, s, v: 0, half: car.half, cat: {} as Placed }; this.pose(at); if (roomAhead(this, at) < 1) return false; }
    if (e.cars.some((o) => (o.s > s ? o.s - s : s - o.s - 14) < o.half + car.half + 3) || this.cars.length >= this.most * 1.3) return false;
    car.edge = e; car.s = s; car.v = 0; e.cars.push(car); e.cars.sort((p, q) => q.s - p.s);
    this.cars.push(car); cat.path = null; cat.inside = false; cat.sx = cat.sz = 0;
    this.pose(car);
    return true;
  }
  curve(car: OnRoad) { return car.turn === 0 ? 2 * HALF : (HALF - BEND) * 2 + (car.turn === 1 ? BEND - LANE : BEND + LANE) * Math.PI / 2; }
  // Where a car is, or would be at another point along its way.
  pose(car: OnRoad, s = car.s!, cat = car.cat!) {
    const { edge: e, prev: p, turn } = car as Required<OnRoad>;
    if (s >= 0) { cat.x = e.x + e.dx * s; cat.z = e.z + e.dz * s; cat.r = Math.atan2(e.dx, e.dz); } else {
      let u = s + car.P!; const at0 = Math.atan2(p.dx, p.dz), lead = HALF - BEND;
      const bx = p.x + p.dx * p.L, bz = p.z + p.dz * p.L;
      if (turn === 0 || u < lead) { cat.x = bx + p.dx * u; cat.z = bz + p.dz * u; cat.r = at0; } else if (s > -lead) { cat.x = e.x + e.dx * s; cat.z = e.z + e.dz * s; cat.r = Math.atan2(e.dx, e.dz); } else {
        const left = turn === 1, r = left ? BEND - LANE : BEND + LANE, a = (u - lead) / r, m = left ? 1 : -1;
        cat.x = bx + p.dx * (lead + Math.sin(a) * r) + p.dz * m * (1 - Math.cos(a)) * r;
        cat.z = bz + p.dz * (lead + Math.sin(a) * r) - p.dx * m * (1 - Math.cos(a)) * r;
        cat.r = at0 + a * m;
      }
    }
    cat.y = GROUND;
  }
  // May this car cross the junction ahead? If so it takes its place in the next lane.
  enter(car: Driven) {
    const e = car.edge, n = car.route[1], J = e.J, turn = (n.d - e.d + 4) % 4, last = n.cars.at(-1);
    if (last && last.s - last.half < 2 * car.half + 5) { car.why = 'full'; return false; }
    // Whoever has waited longest goes first, unless there is nowhere for them to go.
    car.why = 'busy'; J.line.add(car);
    for (const o of J.line) if (o !== car && o.why === 'busy' && o.wait > car.wait + 1) return false;
    for (const o of J.by) if (J.arms > 2 && !(turn === 0 && o.turn === 0 && (o.edge.d + 2) % 4 === n.d)) return false;
    const zebra = [this.crossing(J.i, J.j, ARM[(e.d + 2) % 4]), this.crossing(J.i, J.j, ARM[n.d])];
    if (zebra.some((c) => c.cats > 0)) { if (car.wait > 4) for (const c of zebra) c.hold = this.now + 2.5; else car.why = 'cats'; return false; }
    if (this.inTheWay.length && junctionTaken(this, car, n, turn)) { car.why = 'blocked'; return false; }
    e.cars.splice(e.cars.indexOf(car), 1); e.leaving = car; n.cars.push(car);
    for (const c of zebra) c.cars++;
    Object.assign(car, { prev: e, edge: n, turn, zebra, J, wait: 0 }); car.route.shift(); car.P = this.curve(car); car.s = car.s - e.L - car.P;
    J.by.add(car); J.line.delete(car);
    return true;
  }
  clear(car: Driven) { car.J!.by.delete(car); for (const c of car.zebra!) c.cars--; if (car.prev!.leaving === car) car.prev!.leaving = null; car.J = null; }
  roll(car: Driven, dt: number) {
    const cat = car.cat;
    if (car.done) { car.grow -= dt * 3; if (car.grow <= 0) this.park(car); return; }
    if (car.grow < 1) { car.grow = Math.min(1, car.grow + dt * 3); return; }
    const last = car.route.length === 1;
    let held = false; car.why = null;
    if (!last && car.s > car.edge.L - car.half - 9 && car.s >= 0) { if (!this.enter(car)) car.wait += dt; held = car.why === 'blocked'; }
    const e = car.edge, k = e.cars.indexOf(car), lead = e.cars[k - 1];
    let end = car.route.length === 1 ? car.stop : e.L - car.half - 1;
    if (lead) end = Math.min(end, lead.s - lead.half - car.half - 3); else if (e.leaving && e.leaving !== car) end = Math.min(end, e.L + e.leaving.s + e.leaving.P! - e.leaving.half - car.half - 3);
    if (this.inTheWay.length || car.held) { const room = roomAhead(this, car); if (car.s + room < end) end = car.s + room; impatient(this, car, held || room < 1, dt); }
    const most = car.s < 0 && car.turn ? 15 : 25;
    car.v = Math.max(0, Math.min(most, car.v + 22 * dt, Math.sqrt(2 * 26 * Math.max(0, end - car.s))));
    car.s = Math.max(car.s, Math.min(end, car.s + car.v * dt));
    if (car.J && car.s >= car.half) this.clear(car);
    if (car.route.length === 1 && car.stop - car.s < 0.3) car.done = true;
    this.pose(car);
  }
  park(car: Driven) {
    const { cat, edge: e, dest } = car, to = cat.wants;
    e.cars.splice(e.cars.indexOf(car), 1); this.cars.splice(this.cars.indexOf(car), 1);
    if (car.J) this.clear(car);
    cat.car = null; cat.y = KERB;
    const g = dest.pts.at(-1)!;
    this.legs(cat, [{ x: g.x, z: g.z, y: KERB }, ...dest.pts.toReversed().map((s, k, all) => ({ ...s, hop: all[k - 1]?.hop }))]);
    cat.x = g.x; cat.z = g.z; cat.doing = cat.doing.replace('driving', 'walking');
  }

  // ---- each moment ----------------------------------------------------------------------------
  tick(dt: number, hour: number) {
    this.hour = hour; if (!(dt > 0)) return;
    this.now += dt;
    for (const cat of this.cats) {
      if (cat.at) {
        if (cat.until > this.now + 6 && !this.awake(cat) && !(cat.at.type === 'door' && cat.at.lot.id === cat.home)) cat.until = this.now + this.random() * 6;
        if (!cat.inside && cat.face !== undefined) cat.r = turnTo(cat.r, cat.face, dt * 5);
        if (!cat.inside && (this.inTheWay.length || cat.sx || cat.sz)) this.aside(cat, cat.bx, cat.by, cat.bz, null, null, dt);
        if (this.now >= cat.until) this.decide(cat);
      } else if (cat.car?.edge) continue; else this.step(cat, dt);
    }
    // Not always in the same order, so nobody is always last at a junction.
    this.turn = ((this.turn ?? 0) + 1) % 7;
    const cars = [...this.cars], n = cars.length, first = Math.floor(n * this.turn / 7);
    for (let k = 0; k < n; k++) this.roll(cars[(first + k) % n], dt);
  }
  // Puts a cat where it would be, or to one side of there if somebody is in the way.
  aside(cat: Walker, x: number, y: number, z: number, dx: number | null, dz: number | null, dt: number) {
    stepAside(this, cat, x, y, z, dx, dz, dt); const off = Math.hypot(cat.sx, cat.sz);
    cat.x = x + cat.sx; cat.z = z + cat.sz; cat.y = off > 0.6 && this.ground ? Math.max(GROUND, this.ground.top(cat.x, cat.z, y + 2.1)) : y;
  }
  step(cat: Walker, dt: number) {
    if (cat.inside) { if (this.now < cat.until) return; cat.inside = false; }
    let p = cat.path![cat.leg];
    if (p.cross && !p.on) {
      if (p.cross.cars || this.now < p.cross.hold || (this.inTheWay.length && !crossingClear(this, p))) { cat.waits = true; cat.d = 0; if (this.inTheWay.length || cat.sx || cat.sz) this.aside(cat, p.ox, p.oy, p.oz, null, null, dt); return; }
      p.on = true; p.cross.cats++;
    }
    cat.waits = !!cat.stuck;
    const go = cat.stuck ? 0 : cat.pace * (p.hop || !this.awake(cat) ? 1.6 : 1) * dt; cat.d += go; cat.gone += go;
    while (cat.d >= p.l) {
      if (p.on) { p.cross!.cats--; p.on = false; }
      if (cat.leg === cat.path!.length - 1) {
        cat.x = p.x; cat.z = p.z; cat.y = p.y;
        if (!cat.car) return this.arrive(cat, cat.wants!);
        cat.d = p.l;
        if (!this.ride(cat)) cat.waits = true;
        return;
      }
      cat.d -= p.l; cat.leg++; p = cat.path![cat.leg];
      if (p.cross) { cat.d = 0; break; }
    }
    const k = Math.min(1, cat.d / p.l);
    cat.x = p.ox + (p.x - p.ox) * k; cat.z = p.oz + (p.z - p.oz) * k;
    cat.y = p.cross ? (Math.min(cat.d, p.l - cat.d) > SIZE.pavement - cat.off ? GROUND : KERB) : p.oy + (p.y - p.oy) * k + (p.hop ? Math.sin(k * Math.PI) * 5 : 0);
    if (p.l > 0.5) { const r = Math.atan2(p.x - p.ox, p.z - p.oz); cat.r = dt ? turnTo(cat.r, r, dt * 9) : r; }
    if (dt && !p.hop && (this.inTheWay.length || cat.sx || cat.sz || cat.stuck)) this.aside(cat, cat.x, cat.y, cat.z, (p.x - p.ox) / p.l, (p.z - p.oz) / p.l, dt);
  }
  count() { return census(this.cats); }
}
