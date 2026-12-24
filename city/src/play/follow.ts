// A camera that keeps behind somebody. Dragging looks round, the wheel moves in and out, and it comes
// closer rather than let a building get in the way or go into a tree, and rises over a car rather than go into it.
import { turnBy } from './player.ts';
import { beside } from '../city/boxes.ts';
import type { PerspectiveCamera } from 'three';
import type { Box } from '../city/boxes.ts';
import type { Ground } from '../city/ground.ts';
import type { Spot } from '../city/layout.ts';

const LENS = 46, OVER = 6, BESIDE = 8;            // how far over a car it goes, and how close to one it starts to rise

const CLOSE = 9;                   // no closer to them than this
export const NEAR = 0.5;           // how close to the camera things are still drawn; its corners are within Ground's AIR of it

export class Follow {
  camera!: PerspectiveCamera; canvas!: HTMLCanvasElement; yaw!: number; tilt!: number; away!: number; room!: number; up!: number; lift!: number; hidden!: number; idle!: number;
  at!: { x: number; y: number; z: number } | null; finger!: Map<number, [x: number, y: number]>; on!: boolean; lens!: number;
  constructor(camera: PerspectiveCamera, canvas: HTMLCanvasElement) {
    Object.assign(this, { camera, canvas, yaw: 0, tilt: 0.42, away: 1, room: 60, up: 0, lift: 0, hidden: 0, idle: 9, at: null, finger: new Map(), on: false });
    canvas.addEventListener('pointerdown', (e) => { if (this.on) { this.finger.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); } });
    canvas.addEventListener('pointermove', (e) => {
      const was = this.finger.get(e.pointerId); if (!this.on || !was) return;
      const [x, y] = was; this.finger.set(e.pointerId, [e.clientX, e.clientY]);
      const other = [...this.finger].find(([id]) => id !== e.pointerId)?.[1];
      if (other) { this.zoom(Math.hypot(x - other[0], y - other[1]) / Math.max(1, Math.hypot(e.clientX - other[0], e.clientY - other[1]))); return; }
      this.yaw -= (e.clientX - x) * 0.0055; this.tilt = Math.max(0.08, Math.min(1.35, this.tilt + (e.clientY - y) * 0.004)); this.idle = 0;
    });
    for (const k of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(k, (e) => this.finger.delete(e.pointerId));
    canvas.addEventListener('wheel', (e) => { if (this.on) { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); } }, { passive: false });
  }
  zoom(k: number) { this.away = Math.max(0.45, Math.min(3.2, this.away * k)); }
  start(who: { r: number }) { this.on = true; this.lens = this.camera.fov; this.camera.fov = LENS; this.camera.updateProjectionMatrix(); this.yaw = who.r + Math.PI; this.at = null; this.idle = 9; this.lift = 0; this.up = 0; this.hidden = 0; }
  stop() { this.on = false; this.finger.clear(); this.camera.fov = this.lens; this.camera.updateProjectionMatrix(); }
  // boxes: the cars and people about (city/boxes.ts). Returns the point looked at.
  tick(dt: number, who: Spot & { driving: boolean; pace: number; size: { half: number; high: number } }, ground: Ground, boxes: Box[] = []) {
    if (!this.finger.size) this.idle += dt;
    // Swings round behind a car on the move, and more lazily behind somebody walking away from it.
    const behind = turnBy(this.yaw, who.r + Math.PI);
    if (this.idle > 1 && who.pace > 3) this.yaw += who.driving ? behind * Math.min(1, dt * 2.6) : Math.abs(behind) < 2.4 ? behind * Math.min(1, dt * 0.7) : 0;
    const high = who.y + (who.driving ? Math.max(7, who.size.high / 2) : 6), k = Math.min(1, dt * 9);
    this.at ??= { x: who.x, y: high, z: who.z }; Object.assign(this.at, { x: who.x, z: who.z, y: this.at.y + (high - this.at.y) * k });
    // Further back from something longer, so a bus fits too.
    const from = this.at, want = (who.driving ? 30 + who.size.half * 2.7 : 34) * this.away;
    const spot = (tilt: number, d: number) => ({ x: from.x + Math.sin(this.yaw) * Math.cos(tilt) * d, y: Math.max(1.6, from.y + Math.sin(tilt) * d), z: from.z + Math.cos(this.yaw) * Math.cos(tilt) * d });
    const airy = (tilt: number, d: number) => { const p = spot(tilt, d); return ground.airy(p.x, p.y, p.z); };
    // Passing behind a tree is fine, but it finds a way round one that keeps hiding them.
    this.hidden = ground.leaves(from, spot(this.tilt, want)) < 1 ? this.hidden + dt : 0;
    const free = (tilt: number, leaves: boolean) => { const to = spot(tilt, want); let d = want * Math.min(ground.sight(from, to), leaves ? ground.leaves(from, to) : 1) - 1.5; while (d > CLOSE && !airy(tilt, d)) d--; return d; };
    // With a wall or a tree right behind them there is no room at that height, so it looks from higher up.
    const find = (leaves: boolean) => { let tilt = this.tilt, seen = free(tilt, leaves); while (seen <= CLOSE && tilt < 1.5) { tilt = Math.min(1.5, tilt + 0.1); seen = free(tilt, leaves); } return { tilt, seen }; };
    let { tilt, seen } = find(this.hidden > 0.4); if (seen <= CLOSE && this.hidden > 0.4) ({ tilt, seen } = find(false));
    seen = Math.max(CLOSE, seen); this.up += (tilt - this.tilt - this.up) * Math.min(1, dt * 6); this.room += (seen - this.room) * Math.min(1, dt * (seen < this.room ? 16 : 3));
    if (!airy(this.tilt + this.up, this.room)) { this.up = tilt - this.tilt; this.room = Math.min(this.room, seen); if (!airy(tilt, this.room)) this.room = seen; }      // at once, rather than through a wall or a tree
    const { x, y, z } = spot(this.tilt + this.up, this.room);
    // Higher the nearer it is to a car, and clear of the roof by the time it is over one.
    let lift = 0; for (const b of boxes) { const gap = beside(b, x, z), top = b.y + b.high + OVER; if (gap < BESIDE && y < top) lift = Math.max(lift, (top - y) * Math.min(1, (BESIDE - gap) / (BESIDE - 2))); }
    if (lift && ground.wall(x, z, y, y + lift + 1)) lift = 0;
    this.lift += (lift - this.lift) * Math.min(1, dt * 18); this.camera.position.set(x, y + this.lift, z);
    this.camera.lookAt(this.at.x, this.at.y, this.at.z);
    return this.at;
  }
}
