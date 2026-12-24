// The one city everybody sees: today's, with its residents going about their day and the visitors among
// them (visitors.ts). It knows nothing of sockets. step() moves it on, and moves(), news() and whole() are what to tell people.
import { cityWithSites } from '../src/city/city.ts';
import { layout } from '../src/city/layout.ts';
import { Ground } from '../src/city/ground.ts';
import { Town } from '../src/city/town.ts';
import { today, utc } from '../src/city/time.ts';
import { INDOORS, WALKS, DRIVES, WAITS, STANDS, NAPS, STAIRS, packMoves, packStates, alike } from '../src/net/wire.ts';
import { Visitors } from './visitors.ts';
import type { Move, News } from '../src/net/wire.ts';
import type { Walker } from '../src/city/town.ts';

const modeOf = (c: Walker) => (c.at ? { door: INDOORS, spot: STANDS, nap: NAPS }[c.at.type] : c.car?.edge ? DRIVES : c.inside ? STAIRS : c.waits ? WAITS : WALKS);
const told = (c: Walker): News => [c.id, c.doing, c.at?.lot.id ?? null];

export class World {
  dayNow!: () => number; hourNow!: () => number; town!: Town; visitors!: Visitors; day!: number; sent!: Move[]; said!: string[]; time!: number;
  constructor({ day = today, hour = utc, seed = 1 } = {}) { Object.assign(this, { dayNow: day, hourNow: hour, town: new Town(seed), visitors: new Visitors(), day: 0, sent: [], said: [], time: 0 }); this.turn(); }
  // A new resident moves in at the minute the counter goes up.
  turn() { const day = this.dayNow(); if (day === this.day) return; this.day = day; const c = cityWithSites(day); this.town.ground = this.visitors.ground = new Ground(layout(c)); this.town.open(c, this.hourNow()); }
  get seconds() { return this.time / 1000; }
  step(dt: number) { this.turn(); this.time += dt * 1000; this.town.inTheWay = this.visitors.boxes(this.seconds); this.town.tick(dt, this.hourNow()); }
  where(c: Walker): Move { return { id: c.id, mode: modeOf(c), x: c.x, y: c.y, z: c.z, r: c.r, grow: c.car?.edge ? c.car.grow : 0 }; }

  // Whoever has moved since this was last asked.
  moves() {
    const list: Move[] = [];
    for (const c of this.town.cats) { const s = this.where(c); if (alike(this.sent[c.id], s)) continue; this.sent[c.id] = s; list.push(s); }
    return packMoves(this.time, list);
  }
  // What has changed about what people are up to, or null.
  news() {
    const list: News[] = [];
    for (const c of this.town.cats) { const n = told(c), key = `${n[2]} ${n[1]}`; if (this.said[c.id] !== key) { this.said[c.id] = key; list.push(n); } }
    return list.length ? list : null;
  }
  // Residents who have just meowed or honked, or null; and visitors who have moved, or null.
  calls() { const list = this.town.calls.splice(0); return list.length ? list : null; }
  states() { const list = this.visitors.moved(); return list.length ? packStates(this.time, list) : null; }
  // Everything, for somebody who has just arrived. As last sent, so that what follows adds up.
  whole() { return { moves: packMoves(this.time, this.town.cats.map((c) => this.sent[c.id] ?? this.where(c))), news: this.town.cats.map(told), visitors: this.visitors.whole().looks, states: packStates(this.time, this.visitors.whole().states) }; }
}
