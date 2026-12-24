// The residents as the server says they are. It stands in for a Town (city/town.ts): the same cats,
// tick and count, but moved by what arrives rather than by their own plans. `company` is whoever else
// is about, see company.ts.
import { resident, census } from '../city/town.ts';
import { INDOORS, DRIVES, WAITS, STANDS, NAPS, STAIRS, RATE, readMoves } from './wire.ts';
import { Track, between } from './track.ts';
import { Company } from './company.ts';
import type { Move, News } from './wire.ts';
import type { Cat, Residents } from '../city/town.ts';
import type { City } from '../city/city.ts';
import type { PlaceType } from '../models/models.ts';

const LATE = 220, TYPE: Record<number, PlaceType | undefined> = { [INDOORS]: 'door', [STANDS]: 'spot', [NAPS]: 'nap' };       // LATE in ms

type Heard = { track: Track<Move & { time: number }>; doing: string; lot: number | null; still: boolean };
type SharedCat = Cat & { mode: number };

export class SharedTown implements Residents {
  clock!: () => number; cats!: SharedCat[]; heard!: Heard[]; now!: number; calls!: number[]; all!: Track<{ time: number }>; company!: Company; city!: City;
  // clock(): this machine's time, in ms
  constructor(clock = () => performance.now()) { Object.assign(this, { clock, cats: [], heard: [], now: 0, calls: [], all: new Track(1000 / RATE), company: new Company(clock) }); }
  // What has been heard about somebody, whether or not they have moved in yet as far as we know.
  about(id: number) { return (this.heard[id] ??= { track: new Track(1000 / RATE), doing: 'at home', lot: null, still: false }); }

  // ---- from the server --------------------------------------------------------------------------
  forget() { this.heard = []; this.calls = []; this.all.behind = null; this.company.forget(); }
  moves(buffer: ArrayBuffer) {
    const { time, list } = readMoves(buffer); this.all.clock(time, this.clock());
    for (const s of list) { const h = this.about(s.id); (s as Move & { time: number }).time = time; h.track.push(s as Move & { time: number }); h.still = false; }
  }
  news(list: News[]) { for (const [id, doing, lot] of list) Object.assign(this.about(id), { doing, lot, still: false }); }

  // ---- for the picture -----------------------------------------------------------------------------
  open(c: City) {
    this.city = c; this.cats.length = Math.min(this.cats.length, c.residents.length);
    for (let id = this.cats.length + 1; id <= c.residents.length; id++) { const { home } = c.residents[id - 1]; this.cats.push(Object.assign(resident(id, home), { inside: true, at: { type: 'door' as const, lot: c.lots[home] }, since: 0, doing: 'at home', car: null, mode: -1 })); }
    for (const h of this.heard) if (h) h.still = false;
  }
  settle() {}
  tick(dt: number) {
    this.now += dt; this.company.tick(); if (this.all.behind === null) return;
    const time = this.clock() - this.all.behind - LATE;
    for (const cat of this.cats) { const h = this.heard[cat.id]; if (h && !h.still && h.track.samples.length) this.show(cat, h, time); }
  }
  show(cat: SharedCat, h: Heard, time: number) {
    const [a, b, t] = h.track.at(time);
    const k = t && a.mode !== INDOORS && b!.mode !== INDOORS && (a.mode === DRIVES) === (b!.mode === DRIVES) && Math.hypot(b!.x - a.x, b!.z - a.z) < 6 ? t : 0, to = between(a, b, k);
    if (cat.mode !== a.mode) { cat.mode = a.mode; cat.since = this.now; } else cat.gone += Math.hypot(to.x - cat.x, to.z - cat.z);
    const type = TYPE[a.mode], lot = type && this.city.lots[h.lot ?? cat.home];
    Object.assign(cat, to, { doing: h.doing, inside: a.mode === INDOORS || a.mode === STAIRS, asleep: a.mode === NAPS, waits: a.mode === WAITS, at: lot ? { type, lot } : null, car: a.mode === DRIVES ? { edge: true, grow: a.grow + (k && (b!.grow - a.grow) * k) } : null });
    h.still = !b;
  }
  count() { return census(this.cats); }
}
