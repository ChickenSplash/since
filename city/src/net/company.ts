// The other people walking and driving about, as the server passes them on. `list` is what the picture
// draws, and boxes() is what is solid about them.
import { catOf } from '../play/looks.ts';
import { boxesOf, sweep } from '../city/boxes.ts';
import { Track, between } from './track.ts';
import { PEOPLE } from './wire.ts';
import type { State } from './wire.ts';
import type { Guest, Look } from '../play/looks.ts';

interface Visitor extends Guest { visitor: number; track: Track<State>; vx: number; vz: number }

const LATE = 130, BEHIND = 0.25;     // ms; and s, from them moving to it showing here, with the trip there and back
export class Company {
  clock!: () => number; me!: number; all!: Map<number, Visitor>; list!: Visitor[];
  constructor(clock: () => number) { Object.assign(this, { clock, me: 0, all: new Map(), list: [] }); }
  forget() { this.all.clear(); this.list.length = 0; this.me = 0; }
  // Somebody new, or in new clothes.
  looks(list: [id: number, look: Look][]) {
    for (const [id, look] of list) {
      const had = this.all.get(id); if (had) { Object.assign(had, catOf(look)); continue; }
      this.all.set(id, { ...catOf(look), visitor: id, track: new Track(1000 / PEOPLE), x: 0, y: 0, z: 0, r: 0, gone: 0, phase: id % 7, seed: 0.5, car: null, driving: false, seen: { name: null, level: 0, m: new Float32Array(16).fill(1, 15) } } as Visitor);
    }
  }
  gone(ids: number[]) { for (const id of ids) this.all.delete(id); this.list = this.list.filter((g) => this.all.has(g.visitor)); }
  states(list: [id: number, state: State][]) { const now = this.clock(); for (const [id, s] of list) { const g = this.all.get(id); if (!g || id === this.me) continue; g.track.clock(s.time, now); g.track.push(s); } }
  tick() {
    const now = this.clock(); this.list.length = 0;
    for (const g of this.all.values()) {
      if (g.visitor === this.me || !g.track.samples.length) continue; this.list.push(g);
      const [a, b, t] = g.track.at(now - g.track.behind! - LATE), k = t && a.driving === b!.driving && Math.hypot(b!.x - a.x, b!.z - a.z) < 14 ? t : 0, x = g.x, z = g.z, was = g.driving;
      Object.assign(g, between(a, b, k), { driving: a.driving, air: a.air, moving: a.moving, doing: a.driving ? 'out for a drive' : a.moving ? 'out for a walk' : 'having a look round' });
      if (was === g.driving) g.gone += Math.hypot(g.x - x, g.z - z);
      const dt = b ? (b.time - a.time) / 1000 : 0; g.vx = k ? (b!.x - a.x) / dt : 0; g.vz = k ? (b!.z - a.z) / dt : 0;
      const c = a.car, d = b?.car, q = c && d && t && Math.hypot(d.x - c.x, d.z - c.z) < 14 ? t : 0;
      g.car = c && { ...between(c, d, q), grow: q ? c.grow + (d!.grow - c.grow) * q : c.grow, lean: q ? c.lean + (d!.lean - c.lean) * q : c.lean };
    }
  }
  // From where they are seen to where they must have got to by now.
  boxes() { return this.list.flatMap((g) => boxesOf(g, g.ride, g).map((b) => sweep(b, BEHIND))); }
}
