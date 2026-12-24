// What is solid in a city: every plot and road by its own voxels, and lamps, trees and rocks as round
// posts. Anything that moves freely asks here where it can stand and what is in its way.
import { TILE } from './city.ts';
import { model } from '../models/models.ts';
import type { Shape } from '../models/models.ts';
import type { Plan, Tile } from './layout.ts';

const LOW = 9;                       // things lower than this can be stood on; the rest have no top
const AIR = 1;                       // how much room a camera needs round it
const tileAt = (v: number) => Math.floor(v / TILE) + 1;

// r: how far round it is solid. wide and high: how big all of it is, leaves too.
interface Post { x: number; z: number; r: number; top: number; wide: number; high: number }
interface Point { x: number; y: number; z: number }

export class Ground {
  plan: Plan; tiles: Map<number, Tile>; posts: Map<number, Post[]>;
  shape!: Shape; base!: number;      // of the last column looked at
  constructor(plan: Plan) {
    this.plan = plan; this.tiles = new Map(); this.posts = new Map();
    for (const t of plan.tiles) for (let a = 0; a < t.size; a++) for (let b = 0; b < t.size; b++) this.tiles.set(this.key(t.tx + a, t.tz + b), t);
    for (const t of plan.things) {
      const m = model(t.name), k = t.sc ?? 1, high = m.height * k, r = Math.max(1.2, m.girth * k), wide = Math.max(r, m.width * k / 2), post = { x: t.x, z: t.z, r, top: high < LOW ? t.y + high : Infinity, wide, high: t.y + high };
      // Under every tile it reaches into, so only one tile need be looked at.
      for (let tx = tileAt(t.x - wide - AIR); tx <= tileAt(t.x + wide + AIR); tx++) for (let tz = tileAt(t.z - wide - AIR); tz <= tileAt(t.z + wide + AIR); tz++) { const n = this.key(tx, tz); if (!this.posts.has(n)) this.posts.set(n, []); this.posts.get(n)!.push(post); }
    }
  }
  key(tx: number, tz: number) { return (tx + 4096) * 8192 + tz + 4096; }
  tile(x: number, z: number) { return this.tiles.get(this.key(tileAt(x), tileAt(z))); }
  // The column of voxels at a point: its tile's shape, and where the column starts in it.
  column(x: number, z: number) {
    const t = this.tile(x, z); if (!t) return null;
    const s = model(t.name).shape, c = Math.round(Math.cos(t.r)), n = Math.round(Math.sin(t.r)), dx = x - t.x, dz = z - t.z;
    const i = Math.floor(dx * c - dz * n + s.w / 2), k = Math.floor(dx * n + dz * c + s.d / 2);
    this.shape = s; this.base = t.y;
    return i < 0 || k < 0 || i >= s.w || k >= s.d ? null : (k * s.w + i) * s.h;
  }
  *near(x: number, z: number) { for (const p of this.posts.get(this.key(tileAt(x), tileAt(z))) ?? []) if ((p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) yield p; }
  // The highest place to stand at a point that is no higher than `most`.
  top(x: number, z: number, most: number) {
    let best = 0; const at = this.column(x, z);
    if (at !== null) for (let j = Math.min(this.shape.h - 1, Math.floor(most - this.base) - 1); j >= 0; j--) if (this.shape.solid[at + j]) { best = this.base + j + 1; break; }
    for (const p of this.near(x, z)) if (p.top <= most) best = Math.max(best, p.top);
    return best;
  }
  // Is there a wall at a point, anywhere between two heights? Posts are left out.
  wall(x: number, z: number, low: number, high: number) {
    const at = this.column(x, z); if (at === null) return false;
    for (let j = Math.max(0, Math.floor(low - this.base)), n = Math.min(this.shape.h - 1, Math.floor(high - this.base)); j <= n; j++) if (this.shape.solid[at + j]) return true;
    return false;
  }
  hit(x: number, z: number, low: number, high: number) { if (this.wall(x, z, low, high)) return true; for (const p of this.near(x, z)) if (p.top > low) return true; return false; }
  onRoad(x: number, z: number) { return !!this.tile(x, z)?.name.startsWith('road'); }
  // Is there room for a camera: nothing within AIR of it, leaves and all?
  airy(x: number, y: number, z: number) {
    for (const a of [-AIR, 0, AIR]) for (const b of [-AIR, 0, AIR]) if (this.wall(x + a, z + b, y - AIR, y + AIR)) return false;
    for (const p of this.posts.get(this.key(tileAt(x), tileAt(z))) ?? []) if (y - AIR < p.high && Math.hypot(p.x - x, p.z - z) < p.wide + AIR) return false;
    return true;
  }
  // The same for the leaves of a tree in between, which only hide things.
  leaves(a: Point, b: Point) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
    for (let k = 1; k <= n; k++) {
      const f = k / n, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, z = a.z + (b.z - a.z) * f;
      for (const p of this.posts.get(this.key(tileAt(x), tileAt(z))) ?? []) if (p.wide > 3 && y < p.high && y > p.high - p.wide * 2 && Math.hypot(p.x - x, p.z - z) < p.wide) return (k - 1) / n;
    }
    return 1;
  }
  // How far one can see from one point towards another before a wall: 0 to 1.
  sight(a: Point, b: Point) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
    for (let k = 1; k <= n; k++) { const f = k / n, y = a.y + (b.y - a.y) * f; if (this.wall(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, y - 0.6, y + 0.6)) return (k - 1) / n; }
    return 1;
  }
}
