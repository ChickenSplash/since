// The pieces models are made of: walls, roofs, doors, windows, trees, ears.
// Buildings use voxels one world unit wide. Fronts face +z. 'A' is the wall tint, 'B' the roof tint.
import { Vox } from './vox.ts';
import type { Colour, Rows } from './vox.ts';
import { hash } from '../city/city.ts';

export const WHITE = '#fffaf4', STONE = '#d9ccd0', DARK = '#4a3b48', WOOD = '#c08a5c', WOOD2 = '#a06f48', PINK = '#ff9fb8', GLASS = '#a9def0';
export const LEAF = ['#74bd7a', '#86cd86', '#9bdb95'], BLOSSOM = ['#f59dbb', '#fbb4cb', '#ffcedd'], PINE = ['#4f9c80', '#5fae8d', '#73c09b'];
export const PETALS = ['#ff8fb0', '#ffd866', '#fffaf4', '#c3a0ee', '#ff8a80'];
export const DOORS = ['#ef6f8f', '#5fb0b8', '#f0a848', '#8a8fdc'];
export const PAW = ['..#.#..', '#.#.#.#', '#.....#', '..###..', '.#####.', '.#####.'], HEART = ['.#.#.', '#####', '#####', '.###.', '..#..'];

export type Side = 'f' | 'b' | 'l' | 'r';           // front, back, left, right
type Paint = Colour | null | ((x: number, y: number, z: number) => Colour);

// ---- pieces ---------------------------------------------------------------------------------
export function lot(h: number, ground = 'lawn', size = 40) {
  const v = new Vox(size, h, size);
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const c = ground === 'lawn' ? ((x >> 2) % 2 ? '#b0e096' : '#a7d98e')
      : ground === 'paved' ? ((x >> 3) + (z >> 3)) % 2 ? '#fbe9df' : '#f6dfd6'
      : ground === 'dirt' ? ((x >> 2) + (z >> 2)) % 3 ? '#e0bd92' : '#d8b387' : ground;
    v.set(x, 0, z, c); v.set(x, 1, z, c);
  }
  return v;
}
// A brush for one wall: (along, y, how far out, colour).
export const on = (v: Vox, side: Side, wall: number) => (a: number, y: number, out: number, c: Colour | null) => {
  if (side === 'f') v.set(a, y, wall + out, c); else if (side === 'b') v.set(a, y, wall - out, c);
  else if (side === 'r') v.set(wall + out, y, a, c); else v.set(wall - out, y, a, c);
};
// Recolours whatever is outermost at (a, y) when seen from a side; for faces on round things.
export function decal(v: Vox, side: Side, a: number, y: number, c: Colour, out = 0) {
  const far = side === 'f' || side === 'b' ? v.d : v.w;
  for (let k = 0; k < far; k++) {
    const q = side === 'f' || side === 'r' ? far - 1 - k : k, p: [number, number, number] = side === 'f' || side === 'b' ? [a, y, q] : [q, y, a];
    if (!v.get(...p)) continue;
    const way = side === 'f' || side === 'r' ? out : -out;
    if (side === 'f' || side === 'b') p[2] += way; else p[0] += way;
    v.set(...p, c); return;
  }
}
export const stamp = (rows: Rows, put: (i: number, j: number, ch: string) => unknown) => rows.forEach((row, r) => [...row].forEach((ch, i) => { if (ch !== '.') put(i, rows.length - 1 - r, ch); }));
export function paint(v: Vox, side: Side, wall: number, a: number, y: number, rows: Rows, c: Colour, out = 0) { const p = on(v, side, wall); stamp(rows, (i, j) => p(a + i, y + j, out, c)); }
export function floorPaw(v: Vox, x: number, z: number, c: Colour, y = 1) { stamp(PAW, (i, j) => v.set(x + i, y, z + 5 - j, c)); }

export function walls(v: Vox, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, tint = 'A') {
  for (let y = y0; y <= y1; y++) v.box(x0, y, z0, x1, y, z1, y < y0 + 2 && y0 < 4 ? STONE : (y - y0) % 4 === 1 ? `${tint}.94` : `${tint}1`);
}
export const tiles = (i: number) => (i % 4 < 2 ? 'B1' : 'B.9');
export function gableX(v: Vox, x0: number, x1: number, z0: number, z1: number, y: number) {        // ridge runs left to right
  let i = 0;
  for (; z0 - 1 + i <= z1 + 1 - i; i++) {
    const a = z0 - 1 + i, b = z1 + 1 - i;
    if (b - a > 4) v.box(x0, y + i, a + 2, x1, y + i, b - 2, 'A.97');
    v.box(x0 - 1, y + i, a, x1 + 1, y + i, Math.min(a + 1, b), tiles(i)).box(x0 - 1, y + i, Math.max(b - 1, a), x1 + 1, y + i, b, tiles(i));
  }
  return y + i - 1;
}
export function gableZ(v: Vox, x0: number, x1: number, z0: number, z1: number, y: number) {        // ridge runs front to back
  let i = 0;
  for (; x0 - 1 + i <= x1 + 1 - i; i++) {
    const a = x0 - 1 + i, b = x1 + 1 - i;
    if (b - a > 4) v.box(a + 2, y + i, z0, b - 2, y + i, z1, 'A.97');
    v.box(a, y + i, z0 - 1, Math.min(a + 1, b), y + i, z1 + 1, tiles(i)).box(Math.max(b - 1, a), y + i, z0 - 1, b, y + i, z1 + 1, tiles(i));
  }
  return y + i - 1;
}
export function hip(v: Vox, x0: number, x1: number, z0: number, z1: number, y: number, layers: number) {
  for (let i = 0; i < layers; i++) v.box(x0 - 1 + i, y + i, z0 - 1 + i, x1 + 1 - i, y + i, z1 + 1 - i, tiles(i));
  return y + layers;
}
// A cat's ear, 2n + 1 wide and two thick, its pink side to the front.
export function ear(v: Vox, cx: number, y: number, z: number, n: number, c: Colour = 'B1', inner: Colour = PINK) {
  for (let i = 0; i <= n; i++) {
    v.box(cx - n + i, y + i, z - 1, cx + n - i, y + i, z, c);
    if (n - i >= 2) v.box(cx - n + i + 2, y + i, z, cx + n - i - 2, y + i, z, inner);
  }
}
// A curled tail, three thick, standing in for a chimney.
export function tail(v: Vox, x: number, y: number, z: number, c: Colour = 'B1', tip: Colour = WHITE, dir = 1, tall = 7) {
  const at = (dx: number, y0: number, y1: number, k: Colour) => v.box(Math.min(x + dx * dir, x + (dx + 2) * dir), y0, z, Math.max(x + dx * dir, x + (dx + 2) * dir), y1, z + 2, k);
  at(0, y, y + tall, c); at(1, y + tall - 1, y + tall + 2, c); at(3, y + tall + 1, y + tall + 4, c); at(4, y + tall + 3, y + tall + 6, c); at(3, y + tall + 6, y + tall + 8, tip); at(2, y + tall + 8, y + tall + 9, tip);
}
export function win(v: Vox, side: Side, a: number, y: number, wall: number, { w = 5, h = 6, box = false, cat = false, round = false } = {}) {
  const p = on(v, side, wall), g = v.pane(GLASS);
  for (let i = -1; i <= w; i++) for (let j = -1; j <= h; j++) {
    const frame = i < 0 || j < 0 || i === w || j === h, corner = (i < 0 || i === w) && (j < 0 || j === h);
    const cut = round && (i === 0 || i === w - 1) && (j === 0 || j === h - 1);
    if (round && corner) continue;
    p(a + i, y + j, 0, frame || cut ? WHITE : !round && (i === w >> 1 && w > 3) ? WHITE : g);
  }
  if (!round) for (let i = -1; i <= w; i++) p(a + i, y - 1, 1, WHITE);
  if (cat) {                                   // somebody looking out
    const c = ['#5a4a58', '#e8a060', '#fff1e0'][Math.floor(hash(a, y, v.windows) * 3)];
    for (let i = 0; i < 3; i++) { p(a + i, y, 0, c); p(a + i, y + 1, 0, c); }
    p(a, y + 2, 0, c); p(a + 2, y + 2, 0, c);
  }
  if (box) for (let i = -1; i <= w; i++) { p(a + i, y - 2, 1, WOOD); p(a + i, y - 2, 2, WOOD); p(a + i, y - 1, 1, LEAF[1]); p(a + i, y - 1, 2, LEAF[0]); if (i % 2 === 0) p(a + i, y, 2, PETALS[(i + a) % 2 ? 0 : 2]); }
}
// Six wide and nine tall, with a rounded top, a paw on it and a cat flap.
export function door(v: Vox, x: number, z: number, c: Colour, y = 2) {
  const p = on(v, 'f', z);
  for (let i = -1; i <= 6; i++) for (let j = 0; j <= 9; j++) {
    if ((i < 0 || i > 5) && j === 9) continue;
    p(x + i, y + j, 0, i < 0 || i > 5 || j === 9 || ((i === 0 || i === 5) && j === 8) ? WHITE : c);
  }
  v.box(x + 1, y, z, x + 4, y + 2, z, WHITE).box(x + 2, y, z, x + 3, y + 1, z, DARK);
  p(x + 2, y + 5, 0, WHITE); p(x + 3, y + 5, 0, WHITE); p(x + 1, y + 6, 0, WHITE); p(x + 4, y + 6, 0, WHITE); p(x + 2, y + 7, 0, WHITE); p(x + 3, y + 7, 0, WHITE);
  p(x + 5, y + 4, 1, '#ffd866');
  v.entry = [x + 3 - v.w / 2, z + 1 - v.d / 2];
  v.box(x - 1, y - 1, z + 1, x + 6, y - 1, z + 3, '#e9d4cf').box(x, y - 1, z + 2, x + 5, y - 1, z + 3, c);
}
export function whiskers(v: Vox, z: number, x0: number, x1: number, y: number) { for (const k of [0, 2]) v.box(x0 - 4, y + k, z, x0, y + k, z, DARK).box(x1, y + k, z, x1 + 4, y + k, z, DARK); }
export function nose(v: Vox, x: number, y: number, z: number, c: Colour = '#f77f9c') { v.box(x, y + 1, z, x + 3, y + 1, z, c).box(x + 1, y, z, x + 2, y, z, c); }
export function path(v: Vox, x: number, z0: number, z1 = 39) { v.box(x, 1, z0, x + 5, 1, z1, '#f7e4d8'); if (z1 - z0 > 8) stamp(['#.#', '...', '.#.'], (i, j) => v.set(x + 1 + i, 1, z0 + 4 + j, '#eec4c0')); }
export function fence(v: Vox, x0: number, x1: number, c: Colour = WHITE, sides = true) {
  const post = (x: number, z: number, k: number) => { v.box(x, 2, z, x, k % 3 ? 4 : 6, z, k % 3 ? null : c); v.set(x, 3, z, c); v.set(x, 5, z, c); };
  for (let x = 0; x < 40; x++) if (x < x0 || x > x1) post(x, 39, x);
  if (sides) for (const x of [0, 39]) for (let z = 1; z < 39; z++) post(x, z, z);
}
export function flowers(v: Vox, x0: number, x1: number, z0: number, z1 = z0, salt = 0) {
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const r = hash(x, z, salt);
    if (r < 0.62) { v.set(x, 2, z, LEAF[0]); if (r < 0.4) v.set(x, 3, z, PETALS[Math.floor(r * 12.4)]); }
  }
}
export function ball(v: Vox, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, colour: Paint | readonly Colour[]) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 > 1.03) continue;
    v.set(x, y, z, typeof colour === 'function' ? colour(x, y, z) : Array.isArray(colour) ? colour[Math.max(0, Math.min(colour.length - 1, Math.floor((y - cy + ry) / (2 * ry) * colour.length)))] : colour);
  }
}
export function tree(v: Vox, x: number, z: number, { y = 2, r = 5, trunk = 6, c = LEAF, ears = false } = {}) {
  v.box(x, y, z, x + 1, y + trunk, z + 1, WOOD2);
  ball(v, x + 0.5, y + trunk + r * 0.85, z + 0.5, r, r * 0.92, r, c);
  if (ears) for (const s of [-1, 1]) ear(v, Math.round(x + 0.5 + s * r * 0.58), Math.round(y + trunk + r * 1.5), z + 1, Math.max(2, Math.round(r * 0.45)), c[2], '#d6f3c4');
}
export function bush(v: Vox, x: number, z: number, r = 2.5, c = LEAF) { ball(v, x, 3, z, r, r, r, c); }
export function bench(v: Vox, x: number, z: number, back = -1) { v.box(x, 2, z, x + 10, 2, z + 2, null).box(x, 2, z + 1, x, 3, z + 1, WOOD2).box(x + 10, 2, z + 1, x + 10, 3, z + 1, WOOD2).box(x, 4, z, x + 10, 4, z + 3, WOOD).box(x, 6, back < 0 ? z - 1 : z + 4, x + 10, 7, back < 0 ? z - 1 : z + 4, WOOD).box(x, 4, back < 0 ? z - 1 : z + 4, x, 7, back < 0 ? z - 1 : z + 4, WOOD2).box(x + 10, 4, back < 0 ? z - 1 : z + 4, x + 10, 7, back < 0 ? z - 1 : z + 4, WOOD2); }
export function cushion(v: Vox, x: number, z: number, c: Colour, y = 2, w = 8) { v.box(x + 1, y, z, x + w - 2, y + 1, z + w - 1, c).box(x, y, z + 1, x + w - 1, y + 1, z + w - 2, c).box(x + 2, y + 1, z + 2, x + w - 3, y + 1, z + w - 3, WHITE); }
export function mailbox(v: Vox, x: number, z: number) { v.box(x, 2, z, x, 5, z, WOOD2).box(x - 1, 6, z - 2, x + 1, 8, z + 1, '#ef6f8f'); v.set(x - 1, 9, z, '#ef6f8f'); v.set(x + 1, 9, z, '#ef6f8f'); }
export function yarn(v: Vox, x: number, y: number, z: number, r: number, a: Colour, b: Colour) { ball(v, x, y, z, r, r, r, (i, j, k) => ((i - x) * 0.8 + (j - y) + (k - z) * 0.5 + 60) % 4 < 1.2 ? b : a); }


export const FISH = ['..####...#', '.#######.#', '#o########', '#########.', '.#######.#', '..####...#'];
export const SISAL = (y: number) => (y % 3 ? '#ecd2a4' : '#dbbc88');
export function sisal(v: Vox, x: number, z: number, y0: number, y1: number, w = 4) { for (let y = y0; y <= y1; y++) v.box(x, y, z, x + w, y, z + w, SISAL(y)); }
export function sittingCat(v: Vox, x: number, y: number, z: number, k: number, c: Colour, belly: Colour) {  // k: how big
  ball(v, x, y + 6 * k, z, 5 * k, 6.5 * k, 4.6 * k, c); ball(v, x, y + 5 * k, z + 1.6 * k, 3.2 * k, 4.5 * k, 3.6 * k, belly);
  for (const s of [-1, 1]) ball(v, x + s * 2.4 * k, y + 0.8 * k, z + 4 * k, 1.8 * k, 1.3 * k, 2 * k, belly);
  ball(v, x, y + 15 * k, z + 0.6 * k, 6.4 * k, 5.2 * k, 5.2 * k, c); for (const s of [-1, 1]) ear(v, Math.round(x + s * 3.8 * k), Math.round(y + 18.4 * k), Math.round(z + k), Math.round(2.4 * k), c);
}
// Round windows on round walls: [side, along, y].
export function portholes(v: Vox, list: [side: Side, along: number, y: number][], w = 5) {
  for (const [side, a, y] of list) {
    const g = v.pane(GLASS);
    for (let i = -1; i <= w; i++) for (let j = -1; j <= w; j++) { const e = i < 0 || j < 0 || i >= w || j >= w; if ((i < 0 || i >= w) && (j < 0 || j >= w)) continue; decal(v, side, a + i, y + j, e ? WHITE : g); }
  }
}
// A round wall or a cone: r is a number or a function of y, the colour a name or a function of x, y, z.
export function tube(v: Vox, cx: number, cz: number, y0: number, y1: number, r: number | ((y: number) => number), c: Paint) {
  for (let y = y0; y <= y1; y++) {
    const R = typeof r === 'function' ? r(y) : r;
    for (let z = Math.floor(cz - R); z <= cz + R + 1; z++) for (let x = Math.floor(cx - R); x <= cx + R + 1; x++) if (Math.hypot(x - cx, z - cz) <= R) v.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
  }
}
// A little gabled entrance for houses with no flat wall to put a door in.
export function porch(v: Vox, z0: number, z1: number, c: Colour, flat = false) {
  walls(v, 13, 26, z0, z1, 2, 12);
  if (flat) v.box(12, 13, z0, 27, 14, z1 + 1, 'B1'); else { gableZ(v, 13, 26, z0, z1, 13); ear(v, 15, 15, z1 + 1, 3); ear(v, 24, 15, z1 + 1, 3); }
  door(v, 17, z1, c);
}
