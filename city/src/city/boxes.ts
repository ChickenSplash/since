// Boxes on the ground, turned any way: { x, y, z, r, half, wide, high }. half is along r, wide across it.
// Cars and cats that move by hand are these to each other, and to the residents.
import { model } from '../models/models.ts';
import type { Ride } from './town.ts';

// What it takes to tell whether two are into each other.
export interface Flat { x: number; z: number; r: number; half: number; wide: number }
export interface Box extends Flat { y: number; high: number; car?: boolean; vx?: number; vz?: number }
export interface Speed { vx?: number; vz?: number }
export type Mover = Box & Required<Speed>;
// Somebody by hand, as far as their boxes go.
export interface Body { x: number; y: number; z: number; driving: boolean; car: { x: number; y: number; z: number; r: number } | null }

export const CAT = 1.5;                                  // half as wide as a cat
export const sizeOf = (ride: Ride) => { const m = model(ride); return { half: m.depth / 2 - 0.3, wide: m.width / 2, high: m.height }; };

// How far two are into each other, or 0 if they are apart.
export function depth(a: Flat, b: Flat) {
  const dx = b.x - a.x, dz = b.z - a.z, reach = a.half + a.wide + b.half + b.wide; if (dx * dx + dz * dz > reach * reach) return 0;
  let least = Infinity;
  for (const r of [a.r, a.r + Math.PI / 2, b.r, b.r + Math.PI / 2]) {
    const s = Math.sin(r), c = Math.cos(r), span = (q: Flat) => q.half * Math.abs(Math.sin(q.r) * s + Math.cos(q.r) * c) + q.wide * Math.abs(Math.cos(q.r) * s - Math.sin(q.r) * c);
    const over = span(a) + span(b) - Math.abs(dx * s + dz * c); if (over <= 0) return 0; if (over < least) least = over;
  }
  return least;
}
// All the ground one will cover in the next t seconds, going as it is.
export function sweep<B extends Flat & Speed>(b: B, t: number): B {
  const v = Math.hypot(b.vx ?? 0, b.vz ?? 0); if (v < 2) return b;
  return { ...b, x: b.x + b.vx! * t / 2, z: b.z + b.vz! * t / 2, r: Math.atan2(b.vx!, b.vz!), half: b.half + v * t / 2 };
}
// Where a line through x, z along (lx, lz) is inside a box grown by `room`: [from, to] along it, or null.
export function within(b: Flat, x: number, z: number, lx: number, lz: number, room: number): [from: number, to: number] | null {
  const s = Math.sin(b.r), c = Math.cos(b.r), dx = x - b.x, dz = z - b.z; let from = -Infinity, to = Infinity;
  for (const [p, d, most] of [[dx * s + dz * c, lx * s + lz * c, b.half + room], [dx * c - dz * s, lx * c - lz * s, b.wide + room]]) {
    if (Math.abs(d) < 1e-6) { if (Math.abs(p) >= most) return null; continue; }
    const m = (-most - p) / d, n = (most - p) / d; from = Math.max(from, Math.min(m, n)); to = Math.min(to, Math.max(m, n));
  }
  return from < to ? [from, to] : null;
}
// How far a point is from the sides of one, seen from above: less than 0 is over it.
export function beside(b: Flat, x: number, z: number) { const s = Math.sin(b.r), c = Math.cos(b.r), dx = x - b.x, dz = z - b.z; return Math.max(Math.abs(dx * s + dz * c) - b.half, Math.abs(dx * c - dz * s) - b.wide); }
// The boxes somebody takes up: themselves, and their car wherever it is. v: how fast they are going.
export function boxesOf({ x, y, z, driving, car }: Body, ride: Ride, { vx = 0, vz = 0 }: Speed = {}) {
  const list: Mover[] = driving ? [] : [{ x, y, z, r: 0, half: CAT, wide: CAT, high: 6, vx, vz }];
  if (car) list.push({ x: car.x, y: car.y, z: car.z, r: car.r, ...sizeOf(ride), car: true, vx: driving ? vx : 0, vz: driving ? vz : 0 });
  return list;
}
