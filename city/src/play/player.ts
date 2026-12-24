// Somebody who walks and drives about by hand. Everything here moves in equal steps and depends only
// on the ground and on what was pressed, so a server can run it exactly as the browser does.
import { KERB } from '../city/town.ts';
import { CAT, depth, sizeOf } from '../city/boxes.ts';
import type { Box, Flat } from '../city/boxes.ts';
import type { Ground } from '../city/ground.ts';
import type { Spot } from '../city/layout.ts';
import type { Ride } from '../city/town.ts';

export const STEP = 1 / 60;
export const RUN = 29, FAST = 58;                // the fastest on foot, and by car
const WALK = 14, JUMP = 34, FALL = 78;
const WIDE = CAT, TALL = 6.3, CLIMB = 2.1;       // half a cat's width, its height, and the highest step it takes in its stride
const BACK = 18, KERBS = 1.3;                    // a car's speed backwards, and the highest step it takes
const PI2 = Math.PI * 2;
export const turnBy = (a: number, b: number) => { const d = (b - a) % PI2; return d > Math.PI ? d - PI2 : d < -Math.PI ? d + PI2 : d; };
const FEET = [-WIDE, 0, WIDE].flatMap((x) => [-WIDE, 0, WIDE].map((z) => [x, z]));
// What can be held down. ahead and across: -1 to 1. way: which way is ahead on foot. use: in or out of the car, or call it.
export interface Input { ahead: number; across: number; way: number; run: boolean; jump: boolean; use: boolean }
export const IDLE: Input = { ahead: 0, across: 0, way: 0, run: false, jump: false, use: false };

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

// v: how fast it is going. wheel: which way it is steered, -1 to 1. bump: how hard it has just hit something.
// grow: how far it has unfolded, 0 to 1, or if it is `going`, how much of it is left.
export interface OwnCar extends Spot { v: number; wheel: number; fall: number; bump: number; grow: number; going?: boolean }

export class Player {
  ground!: Ground; ride!: Ride; x!: number; y!: number; z!: number; r!: number; vx!: number; vz!: number; vy!: number;
  air!: boolean; gone!: number; driving!: boolean; car!: OwnCar | null; boarding!: boolean; note!: string; others!: Box[];
  // ride: the model of its car
  constructor(ground: Ground, ride: Ride = 'car') {
    Object.assign(this, { ground, ride, x: 0, y: KERB, z: 0, r: 0, vx: 0, vz: 0, vy: 0, air: false, gone: 0, driving: false, car: null, boarding: false, note: '',
      others: [] });                               // boxes (city/boxes.ts) of whoever else is about, which are as solid as walls
  }
  get size() { return sizeOf(this.ride); }
  // Would they be in somebody else there? from: where they are now, as getting out again is always allowed
  // (backwards, not on through them), or null if they aren't there yet.
  meets(to: Flat & { y: number }, from: Flat | null) {
    for (const o of this.others) { if (Math.abs(o.y - to.y) > Math.min(o.high, 6)) continue; const d = depth(to, o); if (d > 0 && !(from && d <= depth(from, o) + 1e-6 && far(to, o) >= far(from, o) - 1e-6)) return true; }
    return false;
  }

  // ---- finding room -----------------------------------------------------------------------------
  // Where a cat's feet would be at x, z, or null if it doesn't fit there.
  stands(x: number, z: number, y = this.y, climb = CLIMB, fresh = false) {
    let floor = 0; for (const [a, b] of FEET) floor = Math.max(floor, this.ground.top(x + a, z + b, y + climb));
    const low = Math.max(floor, y) + 0.05;
    for (const [a, b] of FEET) if (this.ground.hit(x + a, z + b, low, low + TALL)) return null;
    if (this.car && !this.driving && !this.car.going && this.under(this.car, x, z, WIDE)) return null;
    const me = { r: 0, half: WIDE, wide: WIDE };
    return this.others.length && this.meets({ ...me, x, y: Math.max(y, floor), z }, fresh ? null : { ...me, x: this.x, z: this.z }) ? null : floor;
  }
  // The same for a car, felt out round its edge.
  parks(x: number, z: number, r: number, y: number, fresh = false) {
    const { half, wide } = this.size, s = Math.sin(r), c = Math.cos(r), n = Math.ceil(half * 2 / 2.4), m = Math.ceil(wide * 2 / 2.4), edge = [];
    for (let k = 0; k <= n; k++) for (const a of [-wide, wide]) edge.push([a, -half + k / n * half * 2]);
    for (let k = 1; k < m; k++) for (const b of [-half, half]) edge.push([-wide + k / m * wide * 2, b]);
    let floor = 0; for (const p of edge) { const [a, b] = p; p[0] = x + a * c + b * s; p[1] = z - a * s + b * c; floor = Math.max(floor, this.ground.top(p[0], p[1], y + KERBS)); }
    const low = Math.max(floor, y) + 0.05;
    for (const [a, b] of edge) if (this.ground.hit(a, b, low, low + 5)) return null;
    return this.others.length && this.meets({ x, y: floor, z, r, half, wide }, fresh ? null : { x: this.car!.x, z: this.car!.z, r: this.car!.r, half, wide }) ? null : floor;
  }
  // Is a point within `room` of a car?
  under(car: { x: number; z: number; r: number }, x: number, z: number, room = 0) {
    const { half, wide } = this.size, s = Math.sin(car.r), c = Math.cos(car.r), dx = x - car.x, dz = z - car.z;
    return Math.abs(dx * c - dz * s) < wide + room && Math.abs(dx * s + dz * c) < half + room;
  }
  // The nearest open spot on a street to a point.
  spawn(x: number, z: number): Player {
    this.driving = this.boarding = false; this.car = null;
    for (let d = 0; d < 4000; d += 4) for (let k = 0, n = Math.max(1, Math.round(d * PI2 / 6)); k < n; k++) {
      const a = k / n * PI2, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (!this.ground.onRoad(px, pz)) continue;
      const floor = this.stands(px, pz, KERB, CLIMB, true); if (floor === null || floor < KERB - 0.1 || floor > KERB + 0.1) continue;
      return Object.assign(this, { x: px, y: floor, z: pz, vx: 0, vz: 0, vy: 0, air: false });
    }
    return this;
  }
  // The city changed around them: stay put if that still works.
  rebuilt(ground: Ground): Player {
    this.ground = ground;
    if (this.car && this.parks(this.car.x, this.car.z, this.car.r, this.car.y) === null) { const { x, z } = this.car; if (this.driving) return this.spawn(x, z); this.car = null; }
    return this.driving || this.stands(this.x, this.z) !== null ? this : this.spawn(this.x, this.z);
  }

  // Put somewhere by whoever is in charge, such as the server.
  put({ x, y, z, r, driving, car }: Spot & { driving: boolean; car: Spot | null }) { Object.assign(this, { x, y, z, r, driving, vx: 0, vz: 0, vy: 0, air: false, boarding: false, car: driving && car ? { ...car, v: 0, wheel: 0, fall: 0, bump: 0, grow: 1 } : null }); return this; }

  // ---- a step -------------------------------------------------------------------------------------
  step(input: Input) {
    this.note = '';
    if (input.use) this.use();
    const { car } = this;
    if (car?.going) { car.grow -= STEP * 3.2; if (car.grow <= 0) this.car = null; } else if (car && car.grow < 1) { car.grow = Math.min(1, car.grow + STEP * 3.2); if (car.grow === 1 && this.boarding) this.board(); }
    if (this.driving) this.drive(input); else this.walk(this.boarding ? IDLE : input);
  }
  walk({ ahead, across, way, run, jump }: Input) {
    const push = Math.min(1, Math.hypot(ahead, across)), pace = push * (run ? RUN : WALK), s = Math.sin(way), c = Math.cos(way);
    let to = 0, tx = 0, tz = 0;
    if (push > 0.05) { to = Math.atan2(s * ahead - c * across, c * ahead + s * across); tx = Math.sin(to) * pace; tz = Math.cos(to) * pace; this.r += turnBy(this.r, to) * Math.min(1, STEP * 13); }
    const grip = Math.min(1, STEP * (this.air ? 4 : 13)); this.vx += (tx - this.vx) * grip; this.vz += (tz - this.vz) * grip;
    const ox = this.x, oz = this.z; let floor: number | null = null;
    const climb = this.air ? 0.4 : CLIMB, dx = this.vx * STEP, dz = this.vz * STEP;
    // Straight on, or else along whatever is in the way.
    for (const [a, b] of [[dx, dz], [dx, 0], [0, dz]]) { floor = this.stands(ox + a, oz + b, this.y, climb); if (floor !== null && this.inside(ox + a, oz + b)) { this.x = ox + a; this.z = oz + b; if (!a) this.vx *= 0.7; if (!b) this.vz *= 0.7; break; } }
    if (this.x === ox && this.z === oz) { this.vx *= 0.5; this.vz *= 0.5; floor = this.stands(ox, oz, this.y, climb) ?? this.y; }
    this.gone += Math.hypot(this.x - ox, this.z - oz);
    if (!this.air) this.y = Math.max(this.y, floor!);              // up the step first, then jump from it
    if (jump && !this.air) { this.vy = JUMP; this.air = true; }
    if (!this.air) { if (this.y - floor! > KERBS) { this.air = true; this.vy = 0; } else { this.y = floor!; return; } }
    this.vy -= FALL * STEP; const up = this.vy * STEP;
    if (up > 0 && FEET.some(([a, b]) => this.ground.wall(this.x + a, this.z + b, this.y + TALL, this.y + TALL + up + 0.06))) this.vy = 0; else this.y += up;
    if (this.vy <= 0 && this.y <= floor!) { this.y = floor!; this.vy = 0; this.air = false; }
  }
  drive({ ahead, across, jump }: Input) {
    const { car } = this as { car: OwnCar }, v = car.v;
    // The pedal slows a car before it turns it round; letting go lets it roll; jump is the brake.
    if (jump) car.v = Math.sign(v) * Math.max(0, Math.abs(v) - 85 * STEP);
    else if (ahead) car.v += ahead * (v * ahead < 0 ? 75 : ahead > 0 ? 30 * (1 - v / FAST) + 4 : 24) * STEP; else car.v = Math.sign(v) * Math.max(0, Math.abs(v) - (6 + Math.abs(v) * 0.35) * STEP);
    car.v = Math.max(-BACK, Math.min(FAST, car.v));
    car.wheel += (across - car.wheel) * Math.min(1, STEP * 8);
    const r = car.r - car.wheel * car.v / (this.size.half * 0.9 + 3 + Math.abs(car.v) * 0.36) * STEP, dx = Math.sin(r) * car.v * STEP, dz = Math.cos(r) * car.v * STEP;
    let floor: number | null = null;
    for (const [a, b, q, keep] of [[dx, dz, r, 1], [dx, dz, car.r, 1], [dx, 0, r, 0.96], [0, dz, r, 0.96], [dx, 0, car.r, 0.96], [0, dz, car.r, 0.96]]) {
      floor = this.parks(car.x + a, car.z + b, q, car.y); if (floor === null || !this.inside(car.x + a, car.z + b)) { floor = null; continue; }
      // Along a wall the car keeps only the speed it has that way.
      const kept = keep === 1 ? 1 : keep * Math.min(1, Math.hypot(a, b) / Math.max(1e-6, Math.hypot(dx, dz)) + 0.02);
      car.x += a; car.z += b; car.r = q; car.v *= kept; break;
    }
    if (floor === null) { car.bump = Math.abs(car.v); car.v *= -0.28; } else {
      car.bump = 0; car.fall = car.y - floor > 0.01 ? car.fall + FALL * STEP : 0;
      car.y = Math.max(floor, car.y - car.fall * STEP);
    }
    Object.assign(this, { x: car.x, y: car.y, z: car.z, r: car.r });
  }
  // Not beyond the edge of the woods.
  inside(x: number, z: number) { const { middle, radius } = this.ground.plan; return Math.hypot(x - middle.x, z - middle.z) < radius + 620; }

  // ---- the car --------------------------------------------------------------------------------------
  use() {
    if (this.boarding || this.air) return;
    if (this.driving) this.leave(); else this.call();
  }
  board() { this.driving = true; this.boarding = false; this.car!.v = this.car!.wheel = 0; this.vx = this.vz = 0; }
  // Out they get, and the car folds up again.
  leave() {
    const { car } = this as { car: OwnCar }, { half, wide } = this.size, s = Math.sin(car.r), c = Math.cos(car.r);
    if (Math.abs(car.v) > 12) { this.note = 'Slow down first'; return; }
    this.driving = false;
    for (const [a, b] of [[wide + 2.6, 0], [-wide - 2.6, 0], [wide + 2.6, -half], [-wide - 2.6, -half], [0, -half - 2.6], [0, half + 2.6]]) {
      const x = car.x + a * c + b * s, z = car.z - a * s + b * c, floor = this.stands(x, z, car.y, CLIMB, true);
      if (floor !== null) { car.v = car.wheel = 0; car.going = true; Object.assign(this, { x, y: floor, z, vx: 0, vz: 0, vy: 0 }); return; }
    }
    this.driving = true; this.note = 'No room to get out here';
  }
  // The car unfolds close by, in the road if it can, and in they get.
  call() {
    let best: OwnCar | null = null, least = Infinity;
    for (const d of [0, 6, 10, 14, 19, 25, 32]) for (let k = 0; k < 12; k++) for (const q of [0, Math.PI / 2]) {
      const a = this.r + k / 12 * PI2, x = this.x + Math.sin(a) * (d + this.size.half * 0.6), z = this.z + Math.cos(a) * (d + this.size.half * 0.6), r = Math.round(this.r / (Math.PI / 2)) * Math.PI / 2 + q;
      if (this.under({ x, z, r }, this.x, this.z, WIDE + 0.5)) continue;
      const floor = this.parks(x, z, r, this.y, true); if (floor === null) continue;
      const score = d + (this.ground.onRoad(x, z) && floor < KERB - 0.5 ? 0 : 14) + (q ? 1 : 0);
      if (score < least) { least = score; best = { x, y: floor, z, r, v: 0, wheel: 0, fall: 0, bump: 0, grow: 0 }; }
    }
    if (!best) { this.note = 'No room for your car here'; return; }
    this.car = best; this.boarding = true;
  }
}
