// The residents as the server says they are. It stands in for a Town (city/town.js): the same cats,
// tick and count, but moved by what arrives rather than by their own plans.
//
// The server speaks ten times a second and a screen draws far more often, so everybody is shown a
// moment late, part way between the last two things heard about them.
import { resident, census } from '../city/town.js';
import { INDOORS, DRIVES, WAITS, STANDS, NAPS, STAIRS, RATE, readMoves } from './wire.js';

const LATE = 220, BEAT = 1000 / RATE;             // ms
const TYPE = { [INDOORS]: 'door', [STANDS]: 'spot', [NAPS]: 'nap' };
const round = (a, b) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

export class SharedTown {
  // clock(): this machine's time, in ms
  constructor(clock = () => performance.now()) { Object.assign(this, { clock, cats: [], heard: [], now: 0, behind: null }); }
  // What has been heard about somebody, whether or not they have moved in yet as far as we know.
  about(id) { return (this.heard[id] ??= { samples: [], doing: 'at home', lot: null, still: false }); }

  // ---- from the server --------------------------------------------------------------------------
  forget() { this.heard = []; this.behind = null; }
  moves(buffer) {
    const { time, list } = readMoves(buffer), late = this.clock() - time;
    // How far its clock is behind ours, going by whatever arrived quickest, but allowing for drift.
    this.behind = this.behind === null || late < this.behind ? late : this.behind + (late - this.behind) * 0.01;
    for (const s of list) {
      const h = this.about(s.id), last = h.samples.at(-1); s.time = time;
      // Nothing is sent about those who stay put: they were still where they were a beat ago.
      if (last && time - last.time > BEAT * 2.5) h.samples.push({ ...last, time: time - BEAT });
      h.samples.push(s); h.still = false; if (h.samples.length > 40) h.samples.splice(0, h.samples.length - 40);
    }
  }
  news(list) { for (const [id, doing, lot] of list) Object.assign(this.about(id), { doing, lot, still: false }); }

  // ---- for the picture -----------------------------------------------------------------------------
  open(c) {
    this.city = c; this.cats.length = Math.min(this.cats.length, c.residents.length);
    for (let id = this.cats.length + 1; id <= c.residents.length; id++) { const { home } = c.residents[id - 1]; this.cats.push(Object.assign(resident(id, home), { inside: true, at: { type: 'door', lot: c.lots[home] }, since: 0, doing: 'at home', car: null, mode: -1 })); }
    for (const h of this.heard) if (h) h.still = false;
  }
  settle() {}
  tick(dt) {
    this.now += dt; if (this.behind === null) return;
    const time = this.clock() - this.behind - LATE;
    for (const cat of this.cats) { const h = this.heard[cat.id]; if (h && !h.still && h.samples.length) this.show(cat, h, time); }
  }
  show(cat, h, time) {
    const s = h.samples; while (s.length > 1 && s[1].time <= time) s.shift();
    const [a, b] = s, t = b && time > a.time ? (time - a.time) / (b.time - a.time) : 0;
    const flows = t && a.mode !== INDOORS && b.mode !== INDOORS && (a.mode === DRIVES) === (b.mode === DRIVES) && Math.hypot(b.x - a.x, b.z - a.z) < 4, k = flows ? t : 0, x = a.x + (k && (b.x - a.x) * k), z = a.z + (k && (b.z - a.z) * k);
    if (cat.mode !== a.mode) { cat.mode = a.mode; cat.since = this.now; cat.hop = undefined; } else cat.gone += Math.hypot(x - cat.x, z - cat.z);
    const type = TYPE[a.mode], lot = type && this.city.lots[h.lot ?? cat.home];
    Object.assign(cat, { x, z, y: a.y + (k && (b.y - a.y) * k), r: a.r + (k && round(a.r, b.r) * k), doing: h.doing, inside: a.mode === INDOORS || a.mode === STAIRS, asleep: a.mode === NAPS, waits: a.mode === WAITS, at: lot ? { type, lot } : null, car: a.mode === DRIVES ? { edge: true, grow: a.grow + (k && (b.grow - a.grow) * k) } : null });
    h.still = !b;
  }
  count() { return census(this.cats); }
}
