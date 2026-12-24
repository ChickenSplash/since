// Everybody walking and driving about by hand. Each moves in their own browser, and this checks that
// they could have: no faster than anyone can go, not into a wall and not out of the woods.
import { RUN, FAST } from '../src/play/player.ts';
import { boxesOf } from '../src/city/boxes.ts';
import { lookOf } from '../src/play/looks.ts';
import type { Claimed, Look } from '../src/play/looks.ts';
import type { State } from '../src/net/wire.ts';
import type { Ground } from '../src/city/ground.ts';

// saved: how far they may go at once. turns: how often they may get in or out. stirred: where they last did something, and when.
interface Visitor {
  id: number; look: Look; state: State | null; saved: number; at: number; heard: number; vx: number; vz: number; turns: number; changed: boolean;
  stirred: { x: number; z: number; r: number; at: number } | null;
}

const MOST = 40, AWAY = 10 * 60, LEAP = 48;   // people at once; seconds before somebody who does nothing has gone; how far getting in or out, or calling a car, may take them
const SLACK = 1.25, SAVED = 1.5;              // speeds are allowed this much over, and this many seconds' worth at once after a hiccup
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export class Visitors {
  all!: Map<number, Visitor>; next!: number; ground!: Ground | null; fresh!: number[]; left!: number[];
  constructor() { Object.assign(this, { all: new Map(), next: 1, ground: null, fresh: [], left: [] }); }
  // Lets somebody in, or changes what they look like. Returns who they are, or 0 if it is full, or null if that isn't a look.
  join(id: number, look: Claimed) {
    const clean = lookOf(look); if (!clean) return null;
    let v = this.all.get(id);
    if (!v) { if (this.all.size >= MOST) return 0; id = this.next; this.next = this.next % 65000 + 1; while (this.all.has(this.next)) this.next++; this.all.set(id, v = { id, state: null, saved: 0, at: 0, stirred: null, vx: 0, vz: 0, turns: 5, changed: false } as Visitor); }
    v.look = clean; this.fresh.push(id); return id;
  }
  leave(id: number) { if (this.all.delete(id)) this.left.push(id); }

  // now: seconds. Returns true, or false if that can't be.
  move(id: number, s: State | null, now: number) {
    const v = this.all.get(id); if (!v || !s) return false;
    const was = v.state; if (!this.could(s)) return false;
    if (was) {
      const top = (s.driving ? FAST : RUN) * SLACK, d = far(s, was);
      v.saved = Math.min(top * SAVED, v.saved + (now - v.at) * top); v.turns = Math.min(5, v.turns + (now - v.at) * 3); v.at = now;
      if (s.driving !== was.driving) { if (d > LEAP || v.turns < 1) return false; v.turns--; } else { if (d > v.saved) return false; v.saved -= d; }
      // A car that nobody is in stays where it is, unless it has just been called.
      if (s.car && !s.driving && !(was.car && far(s.car, was.car) < 1) && far(s.car, s) > LEAP) return false;
      const dt = (s.time - was.time) / 1000;
      if (dt > 0 && s.driving === was.driving) { const k = Math.min(1, dt * 8); v.vx += ((s.x - was.x) / dt - v.vx) * k; v.vz += ((s.z - was.z) / dt - v.vz) * k; } else v.vx = v.vz = 0;
    } else { v.at = now; v.saved = RUN; }
    if (!v.stirred || far(v.stirred, s) > 0.5 || Math.abs(v.stirred.r - s.r) > 0.05) v.stirred = { x: s.x, z: s.z, r: s.r, at: now };
    v.state = s; v.changed = true; v.heard = now; return true;
  }
  could(s: State) {
    const { ground: g } = this as { ground: Ground }, { middle, radius } = g.plan;
    if (s.driving && (!s.car || far(s, s.car) > 1)) return false;
    if (far(s, middle) > radius + 640 || s.y > 200) return false;
    // Anybody can have something thin between their feet or under their car, but not be mostly in a wall.
    const [long, wide] = s.driving ? [4, 2.4] : [1, 1], a = Math.sin(s.r), b = Math.cos(s.r);
    return [[0, 0], [long, 0], [-long, 0], [0, wide], [0, -wide]].filter(([u, w]) => g.wall(s.x + a * u + b * w, s.z + b * u - a * w, s.y + 1.6, s.y + 4)).length < 4;
  }

  // Those who have done nothing for a long while.
  away(now: number) { return [...this.all.values()].filter((v) => v.stirred && now - v.stirred.at > AWAY).map((v) => v.id); }
  // What the town should keep clear of. Somebody not heard from for a moment is taken to have stopped.
  boxes(now: number) { return [...this.all.values()].filter((v) => v.state).flatMap((v) => boxesOf(v.state!, v.look.ride, now - v.heard > 0.3 ? {} : v)); }
  // What to pass on: who has moved, who is new and who has left, each since last asked.
  moved() { const list: [number, State][] = []; for (const v of this.all.values()) if (v.changed) { v.changed = false; list.push([v.id, v.state!]); } return list; }
  comings() { const list = [...new Set(this.fresh.splice(0))].filter((id) => this.all.has(id)).map((id): [number, Look] => [id, this.all.get(id)!.look]); return list.length ? list : null; }
  goings() { const list = this.left.splice(0); return list.length ? list : null; }
  whole() { const all = [...this.all.values()]; return { looks: all.map((v): [number, Look] => [v.id, v.look]), states: all.filter((v) => v.state).map((v): [number, State] => [v.id, v.state!]) }; }
}
