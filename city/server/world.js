// The one city everybody sees: today's, with its residents going about their day. It knows nothing of
// sockets. step() moves it on, and moves(), news() and whole() are what to tell people.
import { cityWithSites } from '../src/city/city.js';
import { Town } from '../src/city/town.js';
import { today, utc } from '../src/city/time.js';
import { INDOORS, WALKS, DRIVES, WAITS, STANDS, NAPS, STAIRS, packMoves, alike } from '../src/net/wire.js';

const modeOf = (c) => (c.at ? { door: INDOORS, spot: STANDS, nap: NAPS }[c.at.type] : c.car?.edge ? DRIVES : c.inside ? STAIRS : c.waits ? WAITS : WALKS);
const told = (c) => [c.id, c.doing, c.at?.lot.id ?? null];

export class World {
  constructor({ day = today, hour = utc, seed = 1 } = {}) { Object.assign(this, { dayNow: day, hourNow: hour, town: new Town(seed), day: 0, sent: [], said: [], time: 0 }); this.turn(); }
  // A new resident moves in at the minute the counter goes up.
  turn() { const day = this.dayNow(); if (day === this.day) return; this.day = day; this.town.open(cityWithSites(day), this.hourNow()); }
  step(dt) { this.turn(); this.time += dt * 1000; this.town.tick(dt, this.hourNow()); }
  where(c) { return { id: c.id, mode: modeOf(c), x: c.x, y: c.y, z: c.z, r: c.r, grow: c.car?.edge ? c.car.grow : 0 }; }

  // Whoever has moved since this was last asked.
  moves() {
    const list = [];
    for (const c of this.town.cats) { const s = this.where(c); if (alike(this.sent[c.id], s)) continue; this.sent[c.id] = s; list.push(s); }
    return packMoves(this.time, list);
  }
  // What has changed about what people are up to, or null.
  news() {
    const list = [];
    for (const c of this.town.cats) { const n = told(c), key = `${n[2]} ${n[1]}`; if (this.said[c.id] !== key) { this.said[c.id] = key; list.push(n); } }
    return list.length ? list : null;
  }
  // Everything, for somebody who has just arrived. As last sent, so that what follows adds up.
  whole() { return { moves: packMoves(this.time, this.town.cats.map((c) => this.sent[c.id] ?? this.where(c))), news: this.town.cats.map(told) }; }
}
