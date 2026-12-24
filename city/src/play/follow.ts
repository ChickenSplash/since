// A camera that keeps behind somebody. Dragging looks round, the wheel moves in and out, and it comes
// closer rather than let a building get in the way, and rises over a car rather than go into it.
import { turnBy } from './player.ts';
import { beside } from '../city/boxes.ts';
import type { PerspectiveCamera } from 'three';
import type { Box } from '../city/boxes.ts';
import type { Ground } from '../city/ground.ts';
import type { Spot } from '../city/layout.ts';

const LENS = 46, OVER = 6, NEAR = 8;            // how far over a car it goes, and how close to one it starts to rise

export class Follow {
  camera!: PerspectiveCamera; canvas!: HTMLCanvasElement; yaw!: number; tilt!: number; away!: number; room!: number; lift!: number; idle!: number;
  at!: { x: number; y: number; z: number } | null; finger!: Map<number, [x: number, y: number]>; on!: boolean; lens!: number;
  constructor(camera: PerspectiveCamera, canvas: HTMLCanvasElement) {
    Object.assign(this, { camera, canvas, yaw: 0, tilt: 0.42, away: 1, room: 60, lift: 0, idle: 9, at: null, finger: new Map(), on: false });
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
  start(who: { r: number }) { this.on = true; this.lens = this.camera.fov; this.camera.fov = LENS; this.camera.updateProjectionMatrix(); this.yaw = who.r + Math.PI; this.at = null; this.idle = 9; this.lift = 0; }
  stop() { this.on = false; this.finger.clear(); this.camera.fov = this.lens; this.camera.updateProjectionMatrix(); }
  // boxes: the cars and people about (city/boxes.ts). Returns the point looked at.
  tick(dt: number, who: Spot & { driving: boolean; pace: number }, ground: Ground, boxes: Box[] = []) {
    if (!this.finger.size) this.idle += dt;
    // Swings round behind a car on the move, and more lazily behind somebody walking away from it.
    const behind = turnBy(this.yaw, who.r + Math.PI);
    if (this.idle > 1 && who.pace > 3) this.yaw += who.driving ? behind * Math.min(1, dt * 2.6) : Math.abs(behind) < 2.4 ? behind * Math.min(1, dt * 0.7) : 0;
    const high = who.y + (who.driving ? 7 : 6), k = Math.min(1, dt * 9);
    this.at ??= { x: who.x, y: high, z: who.z }; Object.assign(this.at, { x: who.x, z: who.z, y: this.at.y + (high - this.at.y) * k });
    const want = (who.driving ? 50 : 34) * this.away, c = Math.cos(this.tilt), to = { x: this.at.x + Math.sin(this.yaw) * c * want, y: this.at.y + Math.sin(this.tilt) * want, z: this.at.z + Math.cos(this.yaw) * c * want };
    const seen = Math.max(9, want * ground.sight(this.at, to) - 1.5);
    this.room += (seen - this.room) * Math.min(1, dt * (seen < this.room ? 16 : 3));
    const f = this.room / want, x = this.at.x + (to.x - this.at.x) * f, y = Math.max(1.6, this.at.y + (to.y - this.at.y) * f), z = this.at.z + (to.z - this.at.z) * f;
    // Higher the nearer it is to a car, and clear of the roof by the time it is over one.
    let lift = 0; for (const b of boxes) { const gap = beside(b, x, z), top = b.y + b.high + OVER; if (gap < NEAR && y < top) lift = Math.max(lift, (top - y) * Math.min(1, (NEAR - gap) / (NEAR - 2))); }
    if (lift && ground.wall(x, z, y, y + lift + 1)) lift = 0;
    this.lift += (lift - this.lift) * Math.min(1, dt * 18); this.camera.position.set(x, y + this.lift, z);
    this.camera.lookAt(this.at.x, this.at.y, this.at.z);
    return this.at;
  }
}
