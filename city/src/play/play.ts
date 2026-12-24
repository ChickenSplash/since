// Walking and driving about in the city as yourself. While it runs it takes over the stage's camera
// and keys. The rules of moving are in player.ts; this reads the keys, keeps time and shows it.
import { Player, STEP, turnBy } from './player.ts';
import { Follow } from './follow.ts';
import { catOf } from './looks.ts';
import { boxesOf, sizeOf } from '../city/boxes.ts';
import { peek } from '../draw/look.ts';
import type { Stage } from '../draw/stage.ts';
import type { Link } from '../net/link.ts';
import type { Why } from '../net/wire.ts';
import type { Box } from '../city/boxes.ts';
import type { Spot } from '../city/layout.ts';
import type { Seen } from '../city/town.ts';
import type { Guest, Look } from './looks.ts';
import type { Input } from './player.ts';

// Where they were a step ago, to draw them part way from.
interface Then extends Spot { gone: number; car: (Spot & { grow: number }) | null }

const TELL = 1 / 20;                  // how often, in seconds, the server is told where they are
const KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift', 'e', 'q', 'escape']);

export class Play {
  stage!: Stage; link!: Link | null; left!: (why: Why | null) => void; told!: (text: string) => void; changed!: () => void;
  on!: boolean; reach!: number; owed!: number; quiet!: number; use!: boolean; stick!: { x: number; y: number }; jump!: boolean; driving!: boolean; seen!: Seen;
  follow: Follow; player!: Player; guest!: Guest; look!: Look; was!: Then;
  // link: the line to the server (net/link.ts), so everybody else sees them too. left(why): they stopped.
  // What shows on the screen is hud.ts, which fills in told(text) and changed(), and the thumb stick.
  constructor(stage: Stage, { link = null, left = () => {} }: { link?: Link | null; left?: (why: Why | null) => void } = {}) {
    Object.assign(this, { stage, link, left, told: () => {}, changed: () => {}, on: false, reach: 200, owed: 0, quiet: 0, use: false, stick: { x: 0, y: 0 }, jump: false, driving: false, seen: { name: null, level: 0, m: new Float32Array(16).fill(1, 15) } });
    this.follow = new Follow(stage.cams.city.camera, stage.canvas);
    // Before the stage hears of them, so the keys do one thing at a time.
    addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase(); if (!this.on || !stage.on || !KEYS.has(key) || (e.target as Element).matches('input, select') || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); if (e.repeat) return;
      if (key === 'e') this.use = true; else if (key === 'q') this.meow(); else if (key === 'escape') this.stop();
    });
    // Residents who meow or honk at somebody are heard if it is close by.
    stage.city.called = (cat) => { const { player: p } = this; if (!this.on) return; const far = Math.hypot(cat.x - p.x, cat.z - p.z); if (far < 90) stage.sound.call(cat, 1 - far / 110); };
  }
  start(look: Look) {
    const { stage } = this, { city } = stage, { orbit } = stage.cams.city;
    stage.forget(); (document.activeElement as HTMLElement | null)?.blur();
    this.player = new Player(city.ground, look.ride); this.player.others = this.others(); this.player.spawn(orbit.target.x, orbit.target.z); this.player.r = this.toRoad();
    this.guest = { x: 0, y: 0, z: 0, r: 0, seen: this.seen, seed: 0.5, phase: 0 } as Guest; city.guests.push(this.guest);
    this.wear(look); this.was = this.now(); this.on = true; this.owed = 0; stage.guide = this; orbit.enabled = false; this.follow.start(this.player);
    this.stick.x = this.stick.y = 0; this.jump = this.use = this.driving = false; this.join(); this.changed();
  }
  // Asks the server to let them in, or tells it of new clothes.
  join() {
    this.link?.join({ look: this.look, back: (state) => { this.player.put(state); this.was = this.now(); }, sorry: (why) => this.stop(why) });
  }
  // why: null if they chose to, or else 'full' or 'idle'
  stop(why: Why | null = null) {
    if (!this.on) return; this.on = false; this.link?.leave(); this.stage.city.town.inTheWay = []; this.stage.guide = null; this.stage.held.clear(); this.follow.stop(); peek(null);
    const { city } = this.stage, { orbit, camera } = this.stage.cams.city; city.guests.splice(city.guests.indexOf(this.guest), 1);
    // Step back for a look at the street they were in.
    const { x, z } = this.player; orbit.enabled = true; this.stage.lookFrom(camera.position.clone().set(x, 0, z), this.follow.yaw, 0.6, 320); this.changed(); this.left(why);
  }
  wear(look: Look) {
    this.look = look; Object.assign(this.guest, catOf(look));
    // A new kind of car comes when next called.
    if (this.player.ride !== look.ride) { const p = this.player; p.ride = look.ride; if (p.driving) { p.driving = false; p.spawn(p.x, p.z); } p.car = null; p.boarding = false; }
    if (this.on) this.join();
  }
  // Start off facing along the street.
  toRoad() { const { x, z } = this.player, g = this.stage.city.ground, far = (r: number) => { let d = 0; while (d < 160 && g.onRoad(x + Math.sin(r) * d, z + Math.cos(r) * d)) d += 8; return d; }; return [0, 1, 2, 3].map((k) => k * Math.PI / 2).reduce((a, b) => (far(b) > far(a) ? b : a)); }
  meow() { const { sound } = this.stage; if (this.player.driving) sound.model(this.look.ride); else sound.cat(this.guest); }
  input(): Input {
    const on = (...k: string[]) => (k.some((q) => this.stage.held.has(q)) ? 1 : 0), one = (v: number) => Math.max(-1, Math.min(1, v)), use = this.use, { x, y } = this.stick; this.use = false;
    return { ahead: one(on('w', 'arrowup') - on('s', 'arrowdown') + (this.player.driving ? y * 1.4 : y)), across: one(on('d', 'arrowright') - on('a', 'arrowleft') + x), way: this.follow.yaw + Math.PI, run: !!on('shift') || Math.hypot(x, y) > 0.92, jump: !!on(' ') || this.jump, use };
  }
  // Everything on the move that is solid to them: other people, and the residents' cars.
  others(): Box[] {
    const { town } = this.stage.city, list: Box[] = town.company?.boxes() ?? [], { x, z } = this.player;
    for (const c of town.cats) if (c.car?.edge && Math.abs(c.x - x) < 90 && Math.abs(c.z - z) < 90) list.push({ x: c.x, y: c.y, z: c.z, r: c.r, ...sizeOf(c.ride) });
    return list;
  }
  // Lets the residents know, whoever is running them.
  tell(dt: number) {
    const { player: p, link, look } = this, { town, ground } = this.stage.city, v = p.driving ? p.car!.v : 1;
    town.ground = ground; town.inTheWay = boxesOf(p, look.ride, p.driving ? { vx: Math.sin(p.r) * v, vz: Math.cos(p.r) * v } : p);
    this.quiet += dt; if (!link || this.quiet < TELL) return; this.quiet %= TELL;
    link.tell({ time: performance.now(), x: p.x, y: p.y, z: p.z, r: p.r, driving: p.driving, air: p.air, moving: Math.hypot(p.vx, p.vz) > 1.5, car: p.car && { ...p.car, lean: p.car.wheel * p.car.v * 0.0011 } });
  }
  now(): Then { const { x, y, z, r, gone, car } = this.player; return { x, y, z, r, gone, car: car && { x: car.x, y: car.y, z: car.z, r: car.r, grow: car.grow } }; }

  tick(dt: number) {
    const { player: p, stage, guest: g } = this, { city } = stage;
    if (p.ground !== city.ground) { p.rebuilt(city.ground); this.was = this.now(); }
    this.owed = Math.min(this.owed + dt, 0.12); p.others = this.others();
    while (this.owed >= STEP) {
      this.was = this.now(); this.owed -= STEP; p.step(this.input());
      if (p.note) this.told(p.note);
      if (p.car && p.car.bump > 22) this.meow();
      if (Math.hypot(p.x - this.was.x, p.z - this.was.z) > 5) this.was = this.now();          // got in or out, not moved
    }
    this.tell(dt); if (p.driving !== this.driving) { this.driving = p.driving; this.changed(); }
    // Shown part way between the last two steps, so it is smooth however fast the screen is.
    const k = this.owed / STEP, a = this.was, b = p, mix = (u: number, v: number) => u + (v - u) * k, turn = (u: number, v: number) => u + turnBy(u, v) * k, ease = (u: number, v: number) => u + (v - u) * Math.min(1, dt * 18);
    Object.assign(g, { x: mix(a.x, b.x), z: mix(a.z, b.z), r: turn(a.r, b.r), gone: mix(a.gone, b.gone), driving: p.driving, air: p.air, moving: Math.hypot(p.vx, p.vz) > 1.5 });
    // Up and down kerbs softly, but jumps as they are.
    const y = mix(a.y, b.y); g.y = p.air || Math.abs(y - g.y) > 4 ? y : ease(g.y, y);
    if (p.car) { const c = p.car, o = a.car ?? c, was = g.car, high = mix(o.y, c.y); g.car = { x: mix(o.x, c.x), z: mix(o.z, c.z), r: turn(o.r, c.r), grow: mix(o.grow, c.grow), y: was && Math.abs(was.y - high) < 4 ? ease(was.y, high) : high, lean: c.wheel * c.v * 0.0011 }; } else g.car = null;
    const who = p.driving ? g.car! : g, at = this.follow.tick(dt, { x: who.x, y: who.y, z: who.z, r: who.r, driving: p.driving, pace: p.driving ? p.car!.v : Math.hypot(p.vx, p.vz) }, city.ground, p.car ? [...p.others, { ...p.car, ...p.size }] : p.others);
    stage.cams.city.orbit.target.set(at.x, 0, at.z); peek(at, p.driving ? p.size.half + 3 : 4);
  }
}
