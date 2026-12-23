// Walking and driving about in the city as yourself. While it runs it takes over the stage's camera
// and keys. The rules of moving are in player.js; this reads the keys, keeps time and shows it.
import { Player, STEP, turnBy } from './player.js';
import { Follow } from './follow.js';
import { catOf } from './looks.js';
import { peek } from '../draw/look.js';

const KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift', 'e', 'q', 'escape']);

export class Play {
  // told(text): something to say to them, such as why the car won't come. left(): they stopped.
  constructor(stage, { told = () => {}, left = () => {} } = {}) {
    Object.assign(this, { stage, told, left, on: false, reach: 200, owed: 0, use: false, seen: { name: null, level: 0, m: new Float32Array(16).fill(1, 15) } });
    this.follow = new Follow(stage.cams.city.camera, stage.canvas);
    // Before the stage hears of them, so the keys do one thing at a time.
    addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase(); if (!this.on || !stage.on || !KEYS.has(key) || e.target.matches('input, select') || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); if (e.repeat) return;
      if (key === 'e') this.use = true; else if (key === 'q') this.meow(); else if (key === 'escape') this.stop();
    });
  }
  // look: { fur, hat, jumper, ride, paint, name }, see looks.js
  start(look) {
    const { stage } = this, { city } = stage, { orbit } = stage.cams.city;
    stage.forget(); document.activeElement?.blur();
    this.player = new Player(city.ground, look.ride).spawn(orbit.target.x, orbit.target.z); this.player.r = this.toRoad();
    this.guest = { x: 0, y: 0, z: 0, r: 0, seen: this.seen, seed: 0.5, phase: 0 }; city.guests.push(this.guest);
    this.wear(look); this.was = this.now(); this.on = true; this.owed = 0; stage.guide = this; orbit.enabled = false; this.follow.start(this.player);
  }
  stop() {
    if (!this.on) return; this.on = false; this.stage.guide = null; this.stage.held.clear(); this.follow.stop(); peek(null);
    const { city } = this.stage, { orbit, camera } = this.stage.cams.city; city.guests.splice(city.guests.indexOf(this.guest), 1);
    // Step back for a look at the street they were in.
    const { x, z } = this.player; orbit.enabled = true; this.stage.lookFrom(camera.position.clone().set(x, 0, z), this.follow.yaw, 0.6, 320); this.left();
  }
  wear(look) {
    this.look = look; Object.assign(this.guest, catOf(look));
    // A new kind of car comes when next called.
    if (this.player.ride !== look.ride) { const p = this.player; p.ride = look.ride; if (p.driving) { p.driving = false; p.spawn(p.x, p.z); } p.car = null; p.boarding = false; }
  }
  // Start off facing along the street.
  toRoad() { const { x, z } = this.player, g = this.stage.city.ground, far = (r) => { let d = 0; while (d < 160 && g.onRoad(x + Math.sin(r) * d, z + Math.cos(r) * d)) d += 8; return d; }; return [0, 1, 2, 3].map((k) => k * Math.PI / 2).reduce((a, b) => (far(b) > far(a) ? b : a)); }
  meow() { const { sound } = this.stage; if (this.player.driving) sound.model(this.look.ride); else sound.cat(this.guest); }
  input() {
    const on = (...k) => (k.some((q) => this.stage.held.has(q)) ? 1 : 0), use = this.use; this.use = false;
    return { ahead: on('w', 'arrowup') - on('s', 'arrowdown'), across: on('d', 'arrowright') - on('a', 'arrowleft'), way: this.follow.yaw + Math.PI, run: !!on('shift'), jump: !!on(' '), use };
  }
  now() { const { x, y, z, r, gone, car } = this.player; return { x, y, z, r, gone, car: car && { x: car.x, y: car.y, z: car.z, r: car.r, grow: car.grow } }; }

  tick(dt) {
    const { player: p, stage, guest: g } = this, { city } = stage;
    if (p.ground !== city.ground) { p.rebuilt(city.ground); this.was = this.now(); }
    this.owed = Math.min(this.owed + dt, 0.12);
    while (this.owed >= STEP) {
      this.was = this.now(); this.owed -= STEP; p.step(this.input());
      if (p.note) this.told(p.note);
      if (p.car?.bump > 22) this.meow();
      if (Math.hypot(p.x - this.was.x, p.z - this.was.z) > 5) this.was = this.now();          // got in or out, not moved
    }
    // Shown part way between the last two steps, so it is smooth however fast the screen is.
    const k = this.owed / STEP, a = this.was, b = p, mix = (u, v) => u + (v - u) * k, turn = (u, v) => u + turnBy(u, v) * k, ease = (u, v) => u + (v - u) * Math.min(1, dt * 18);
    Object.assign(g, { x: mix(a.x, b.x), z: mix(a.z, b.z), r: turn(a.r, b.r), gone: mix(a.gone, b.gone), driving: p.driving, air: p.air, moving: Math.hypot(p.vx, p.vz) > 1.5 });
    // Up and down kerbs softly, but jumps as they are.
    const y = mix(a.y, b.y); g.y = p.air || Math.abs(y - g.y) > 4 ? y : ease(g.y, y);
    if (p.car) { const c = p.car, o = a.car ?? c, was = g.car, high = mix(o.y, c.y); g.car = { x: mix(o.x, c.x), z: mix(o.z, c.z), r: turn(o.r, c.r), grow: mix(o.grow, c.grow), y: was && Math.abs(was.y - high) < 4 ? ease(was.y, high) : high, lean: c.wheel * c.v * 0.0011 }; } else g.car = null;
    const who = p.driving ? g.car : g, at = this.follow.tick(dt, { x: who.x, y: who.y, z: who.z, r: who.r, driving: p.driving, pace: p.driving ? p.car.v : Math.hypot(p.vx, p.vz) }, city.ground);
    stage.cams.city.orbit.target.set(at.x, 0, at.z); peek(at, p.driving ? p.size.half + 3 : 4);
  }
}
