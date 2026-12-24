// Where everything in a day's city stands: its plots and roads, the lamps and trees along them, and
// the woods outside. Nothing is drawn here. The picture is made from it, and so is what is solid.
import { TILE, at, hash, roads } from './city.ts';
import type { City, Lot } from './city.ts';
import { GROUND, KERB } from './town.ts';
import { SIZE } from '../models/models.ts';
import type { ModelName } from '../models/models.ts';

export const BASE = GROUND - 1;      // where tiles stand, so their first layer is sunk
const TURN = Math.PI / 2;
const EDGE = TILE / 2 - SIZE.pavement + 1.4;   // just in from the kerb

export interface Spot { x: number; y: number; z: number; r: number }
// lot is missing on roads and empty plots.
export interface Tile extends Spot { name: ModelName; tx: number; tz: number; size: number; lot?: Lot }
export interface Thing extends Spot { name: ModelName; sc?: number }
export interface Plan { tiles: Tile[]; things: Thing[]; lamps: [x: number, z: number][]; middle: { x: number; z: number }; radius: number }
export function layout(c: City, { trees = true } = {}): Plan {
  const tiles: Tile[] = [], things: Thing[] = [], lamps: Plan['lamps'] = [], taken = new Set<string>(), key = (x: number, z: number) => `${x},${z}`;
  for (const lot of c.lots) {
    const mid = (lot.size - 1) * TILE / 2;
    tiles.push({ name: lot.site ? (lot.size > 1 ? 'bigSite' : 'site') : lot.model, x: at(lot.tx) + mid, y: BASE, z: at(lot.tz) + mid, r: lot.turn * TURN, tx: lot.tx, tz: lot.tz, size: lot.size, lot });
    for (let x = 0; x < lot.size; x++) for (let z = 0; z < lot.size; z++) taken.add(key(lot.tx + x, lot.tz + z));
  }
  for (const { tx, tz } of c.free) { tiles.push({ name: 'empty', x: at(tx), y: BASE, z: at(tz), r: Math.floor(hash(tx, tz) * 4) * TURN, tx, tz, size: 1 }); taken.add(key(tx, tz)); }

  // Roads, with a lamp and a tree on opposite pavements along each straight piece.
  for (const [k, mask] of roads(c.blocks)) {
    const [tx, tz] = k.split(',').map(Number), x = at(tx), z = at(tz);
    taken.add(k); tiles.push({ name: `road${mask}`, x, y: BASE, z, r: 0, tx, tz, size: 1 });
    if (mask !== 5 && mask !== 10) continue;
    const flip = (tx + tz) & 2 ? 1 : -1, across = mask === 10, [lx, lz] = across ? [0, -EDGE * flip] : [-EDGE * flip, 0];
    if ((tx + tz) & 1) { things.push({ name: 'lamp', x: x + lx, y: KERB, z: z + lz, r: Math.atan2(-lx, -lz) }); lamps.push([x + lx * 0.8, z + lz * 0.8]); }
    things.push({ name: 'streetTree', x: x - lx + (across ? 9 : 0), y: KERB, z: z - lz + (across ? 0 : 9), r: Math.atan2(lx, lz) });
  }

  // Where the middle of it is, and how far it reaches.
  let far = 0; const box = [Infinity, -Infinity, Infinity, -Infinity];
  for (const b of c.blocks) {
    far = Math.max(far, Math.hypot(at(b.x + b.w / 2), at(b.z + 1)));
    box[0] = Math.min(box[0], at(b.x)); box[1] = Math.max(box[1], at(b.x + b.w - 1)); box[2] = Math.min(box[2], at(b.z)); box[3] = Math.max(box[3], at(b.z + 1));
  }
  const middle = { x: (box[0] + box[1]) / 2, z: (box[2] + box[3]) / 2 };
  const radius = Math.max(...c.blocks.map((b) => Math.hypot(at(b.x + b.w / 2) - middle.x, at(b.z + 1) - middle.z))) + TILE * 1.5;

  // Woods and lone trees out in the meadow.
  const R = trees ? Math.ceil(far / TILE) + 20 : -1;
  for (let tx = -R; tx <= R; tx++) for (let tz = -R; tz <= R; tz++) {
    if (taken.has(key(tx, tz)) || Math.hypot(tx, tz) > R) continue;
    const wood = hash(Math.floor(tx / 4), Math.floor(tz / 4), 71) * 0.7 + hash(Math.floor(tx / 9), Math.floor(tz / 9), 72) * 0.3;
    const many = wood > 0.62 ? 3 : hash(tx, tz, 73) < 0.22 ? 1 : 0;
    const beside = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]].some(([a, b]) => taken.has(key(tx + a, tz + b)));
    for (let k = 0; k < (beside ? Math.min(many, 1) : many); k++) {
      const r = hash(tx, tz, 80 + k), pine = hash(Math.floor(tx / 4), Math.floor(tz / 4), 74) < 0.45;
      // Only low things right beside a road, so the woods don't hide the city.
      const name = beside && r > 0.08 ? 'shrub' : r < 0.08 ? 'rock' : r < 0.22 ? 'shrub' : r < 0.32 ? 'blossomTree' : pine ? 'pineTree' : r < 0.55 ? 'earTree' : 'roundTree';
      things.push({ name, x: at(tx) + (hash(tx, tz, 90 + k) - 0.5) * 26, y: 0, z: at(tz) + (hash(tx, tz, 95 + k) - 0.5) * 26, r: (hash(tx, tz, 97 + k) - 0.3) * 1.8, sc: 0.85 + hash(tx, tz, 99 + k) * 0.35 });
    }
  }
  return { tiles, things, lamps, middle, radius };
}
