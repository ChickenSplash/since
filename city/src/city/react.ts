// How the residents take to people walking and driving about among them. Cats step round whoever is in
// their way, and leap aside from a car. Traffic stops for them, honks, and waits for as long as it takes.
//
// Town asks these about town.inTheWay, a list of boxes (boxes.ts) that whoever runs the town fills in.
import { depth, sweep, within } from './boxes.ts';
import type { Flat, Mover } from './boxes.ts';
import type { Driven, Leg, OnRoad, Placed, Town, Walker } from './town.ts';

const ROOM = 2.1, SOON = 0.9, FAST = 6;       // how wide a berth cats give, how far ahead they see a car coming (s), and what counts as one
const STREET = 5;                             // anybody higher up than this is no bother to a car

// The front half of a car, which is the end that matters.
const nose = (at: { x: number; z: number; r: number }, half: number): Flat => ({ x: at.x + Math.sin(at.r) * half / 2, z: at.z + Math.cos(at.r) * half / 2, r: at.r, half: half / 2 + 0.5, wide: 3.2 });
const close = (list: Mover[], x: number, z: number, far: number) => list.filter((b) => b.y < STREET && Math.hypot(b.x - x, b.z - z) < far + b.half);

// How much further a car can go before it would touch somebody.
export function roomAhead(town: Town, car: Pick<Driven, 'edge' | 's' | 'v' | 'half'> & Pick<OnRoad, 'cat'>) {
  const near = close(town.inTheWay, car.cat!.x, car.cat!.z, car.half + 34); if (!near.length) return Infinity;
  const list = near.map((b) => sweep(b, 0.4)), at = {} as Placed, most = Math.min(car.v * car.v / 52 + 8, Math.max(0, car.edge.L - car.s));
  for (let d = 0; d <= most; d += 1.5) { town.pose(car, car.s + d, at); const n = nose(at, car.half); if (list.some((b) => depth(n, b))) return d - 2.5; }
  return Infinity;
}
// Is anybody in the junction a car would cross to get into the next lane?
export function junctionTaken(town: Town, car: Driven, next: Driven['edge'], turn: number) {
  const near = close(town.inTheWay, car.cat.x, car.cat.z, 70); if (!near.length) return false;
  const way: OnRoad = { edge: next, prev: car.edge, turn }, long = way.P = town.curve(way), at = {} as Placed;
  for (let u = 0; u < long + 2 * car.half; u += 3) { town.pose(way, u - long, at); const n = nose(at, car.half); if (near.some((b) => depth(n, b))) return true; }
  return false;
}
// Held up by somebody: honks after a moment, and then every so often.
export function impatient(town: Town, car: Driven, held: boolean, dt: number) {
  if (!held) { if (car.v > 1) car.held = 0; return; }              // a cat crossing meanwhile doesn't cheer it up
  car.held = (car.held ?? 0) + dt; if (car.held > (car.honk ?? 1.5)) { car.honk = car.held + 4 + town.random() * 6; town.calls.push(car.cat.id); }
  if (car.held === dt) car.honk = 1 + town.random() * 1.5;
}
// Is it safe to start over a crossing, or is somebody's car on it or about to be?
export function crossingClear(town: Town, leg: Leg) {
  const over = { x: (leg.x + leg.ox) / 2, z: (leg.z + leg.oz) / 2, r: Math.atan2(leg.x - leg.ox, leg.z - leg.oz), half: leg.l / 2, wide: 2.4 };
  return !town.inTheWay.some((b) => b.car && depth(over, sweep(b, 1.6)));
}

// Could a cat stand here, about as high up as it is now?
function free(town: Town, x: number, z: number, y: number) {
  const g = town.ground; if (!g) return true;
  for (const [a, b] of [[0, 0], [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) { const top = g.top(x + a, z + b, y + 2.1); if (top < y - 1.5 || g.hit(x + a, z + b, Math.max(top, y) + 0.05, y + 5)) return false; }
  return true;
}
// Moves a cat off the line it would take, by cat.sx and cat.sz, to keep clear of everybody. x, y, z: where
// it would be. dx, dz: the way it is going, or null if it isn't. Sets cat.stuck if it can't go on.
export function stepAside(town: Town, cat: Walker, x: number, y: number, z: number, dx: number | null, dz: number | null, dt: number) {
  cat.stuck = false; let t: number | null = 0, lx = 0, lz = 0, hurry = false;
  const near = town.inTheWay.filter((b) => Math.abs(b.y - y) < STREET && Math.hypot(b.x - x, b.z - z) < b.half + 12 + Math.hypot(b.vx, b.vz) * SOON);
  if (near.length) {
    const walks = dx !== null;
    if (!walks) { const b = near[0], v = Math.hypot(b.vx, b.vz); [dx, dz] = v > 2 ? [b.vx / v, b.vz / v] : [Math.sin(b.r), Math.cos(b.r)]; }
    lx = dz!; lz = -dx!;
    // Every stretch of the line across its way that is taken, here or a few paces on.
    const taken: [number, number][] = [], add = (b: Flat, list: number[]) => { for (const k of list) { const q = within(b, x + dx! * k, z + dz! * k, lx, lz, ROOM); if (q) taken.push(q); } };
    for (const b of near) { add(b, walks ? [0, 3, 6] : [0]); if (Math.hypot(b.vx, b.vz) > FAST) { const n = taken.length; add(sweep(b, SOON), [0]); if (b.car && taken.slice(n).some(([p, q]) => p < 0 && q > 0)) hurry = true; } }
    const now = cat.sx * lx + cat.sz * lz, clear = (d: number) => !taken.some(([p, q]) => d > p + 1e-6 && d < q - 1e-6);
    if (!clear(0)) {
      let least = Infinity; t = null;
      for (const d of taken.flat()) { const cost = Math.abs(d) + Math.abs(d - now) * 0.7; if (Math.abs(d) < 22 && cost < least && clear(d) && free(town, x + lx * d, z + lz * d, y)) { least = cost; t = d; } }
      if (t === null) t = now;                          // nowhere to go
    }
    if (hurry && town.now > (cat.called ?? -9) + 3) { cat.called = town.now; town.calls.push(cat.id); }
    const px = x + cat.sx + dx! * 1.2, pz = z + cat.sz + dz! * 1.2;
    cat.stuck = walks && near.some((b) => { const q = within(b, px, pz, 1, 0, 1.4); return q && q[0] < 0 && q[1] > 0; });
  }
  const ax = lx * t - cat.sx, az = lz * t - cat.sz, far = Math.hypot(ax, az), go = (hurry ? 46 : 13) * dt;
  if (far <= go) { cat.sx += ax; cat.sz += az; } else { cat.sx += ax / far * go; cat.sz += az / far * go; }
}
