// Every model, written as code. Buildings use voxels one world unit wide; cats and vehicles use
// half that. Fronts face +z. 'A' is the wall (or body, or jumper) tint, 'B' the roof tint.
//
// Everything is sized from the cats: SIZE below, and test/models.test.ts checks it.
import { Vox } from './vox.ts';
import { BEDS, hash } from '../city/city.ts';

export const SIZE = { cat: 7.5, door: 9, doorWidth: 6, storey: 13, lane: 12, pavement: 8 };

import { WHITE, STONE, DARK, WOOD, WOOD2, PINK, GLASS, LEAF, BLOSSOM, PINE, PETALS, DOORS, PAW, HEART, lot, on, decal, stamp, floorPaw, walls, ear, tail, win, door, path, flowers, ball, tree, bush, bench, cushion, yarn, FISH, sisal, sittingCat, tube } from './pieces.ts';
import { BUILD } from './homes.ts';
import { search } from '../city/search.ts';
import type { HomeName, LandmarkName, PARKS, SHOPS } from '../city/city.ts';
import type { Ride } from '../city/town.ts';
import type { BufferGeometry } from 'three';
import type { Side } from './pieces.ts';
import type { Colour, Nap, Rows, Spot } from './vox.ts';

// Everything there is a model of.
export type ShopName = typeof SHOPS[number];
export type ParkName = typeof PARKS[number];
type StreetName = 'site' | 'bigSite' | 'streetTree' | 'lamp' | 'roundTree' | 'earTree' | 'blossomTree' | 'pineTree' | 'shrub' | 'rock' | 'empty';
type PartName = 'ferrisRim' | 'ferrisCabin' | 'arrow' | 'heart' | 'cloud' | 'zed';
export type CatName = `cat-${Fur}-${Extra}` | `loaf-${Fur}`;
export type ModelName = HomeName | ShopName | ParkName | LandmarkName | Ride | StreetName | PartName | CatName | `road${number}`;
export type Group = 'Homes for 1 or 2' | 'Homes for 3 to 5' | 'Bigger homes' | 'Shops' | 'Parks' | 'Landmarks' | 'Vehicles' | 'Building sites' | 'Street and meadow' | 'Residents';
// No group: a part of something else, or one of too many to list.
type Entry = [group: Group | null, title: string, build?: () => Vox];

// ---- shops ----------------------------------------------------------------------------------
// Each sign stands on the roof round x = 20, z = 13, from y = 21 up.
const SIGNS: Partial<Record<ShopName, [colour: string, sign: (v: Vox) => void]>> = {
  cafe: ['#c08a5c', (v) => {
    for (let y = 21; y <= 33; y++) for (let z = 4; z < 23; z++) for (let x = 8; x < 32; x++) { const r = Math.hypot(x - 18.5, z - 13), R = 6 + (y - 21) * 0.25; if (r <= R) v.set(x, y, z, y > 31 && r < R - 1.2 ? (y === 32 ? '#b9855c' : null) : WHITE); }
    ear(v, 14, 33, 14, 2, WHITE); ear(v, 23, 33, 14, 2, WHITE); v.box(27, 24, 12, 30, 25, 14, WHITE).box(30, 25, 12, 31, 30, 14, WHITE).box(27, 30, 12, 31, 31, 14, WHITE);
    for (const x of [14, 22]) v.box(x, 27, 0, x, 27, 0, null); for (const [a, y] of [[15, 28], [15, 27], [22, 28], [22, 27]]) decal(v, 'f', a, y, DARK); for (const a of [18, 19]) decal(v, 'f', a, 26, '#f77f9c');
    stamp(HEART, (i, j) => v.set(16 + i, 32, 15 - j, '#fff1dc'));
  }],
  fishmonger: ['#6fb6d6', (v) => {
    ball(v, 18, 28, 13, 10, 6.5, 4.5, (x, y) => (y < 26 ? '#e6f6fb' : (x + y) % 5 === 0 ? '#6fb6d6' : '#8fd0ee'));
    for (let i = 0; i < 7; i++) v.box(27 + i, 27 - i, 12, 28 + i, 29 + i, 14, '#5fa6ca'); v.box(15, 34, 12, 21, 36, 13, '#5fa6ca').box(19, 21, 12, 20, 22, 14, DARK);
    for (const s of ['f', 'b'] as const) { decal(v, s, 11, 29, DARK); decal(v, s, 12, 29, DARK); decal(v, s, 11, 30, DARK); decal(v, s, 12, 30, WHITE); decal(v, s, 10, 26, '#ff9fb8'); }
  }],
  bakery: ['#f0a848', (v) => {
    ball(v, 20, 26, 13, 11, 6, 6, (x, y) => (y < 24 ? '#f8d79c' : (x + 60) % 6 < 2 && y > 27 ? '#fbe3b4' : '#e9ab5e'));
    ear(v, 14, 29, 16, 3, '#e9ab5e', '#fbe3b4'); ear(v, 26, 29, 16, 3, '#e9ab5e', '#fbe3b4');
    for (const a of [15, 24]) for (const y of [26, 27]) decal(v, 'f', a, y, DARK); for (const a of [19, 20]) decal(v, 'f', a, 25, '#f77f9c'); for (const a of [13, 26]) decal(v, 'f', a, 24, '#ffb08a');
  }],
  yarnShop: ['#ef6f8f', (v) => { yarn(v, 19.5, 29, 13, 8.5, '#ff9fb8', '#ef6f8f'); for (let i = 0; i < 13; i++) { v.box(16 - i * 0.7 | 0, 34 + i, 12, (16 - i * 0.7 | 0) + 1, 34 + i, 13, i > 10 ? '#ffd866' : WOOD); v.box(22 + i * 0.7 | 0, 34 + i, 14, (22 + i * 0.7 | 0) + 1, 34 + i, 15, i > 10 ? '#ffd866' : WOOD); } }],
  doughnuts: ['#f59dbb', (v) => {
    for (let y = 20; y < 40; y++) for (let z = 8; z < 19; z++) for (let x = 8; x < 32; x++) {
      const r = Math.hypot(x - 19.5, y - 30) - 6.2, q = Math.hypot(r, z - 13);
      if (q <= 3.7) v.set(x, y, z, z !== 13 && Math.abs(r) < 3.2 ? (hash(x, y, 8) < 0.12 ? PETALS[Math.floor(hash(x, y, 9) * 5)] : '#ff9fc0') : '#edb878');
    }
    ear(v, 13, 37, 13, 3, '#ff9fc0'); ear(v, 26, 37, 13, 3, '#ff9fc0'); v.box(17, 21, 11, 22, 21, 15, DARK);
  }],
  milkBar: ['#8b9be0', (v) => {
    v.box(13, 21, 7, 26, 35, 19, WHITE).box(13, 21, 7, 26, 26, 19, '#8b9be0'); for (let i = 0; i < 6; i++) v.box(13, 36 + i, 7 + i, 26, 36 + i, 19 - i, '#a9b6ee'); v.box(13, 42, 13, 26, 44, 13, WHITE);
    for (const a of [16, 22]) v.box(a, 31, 19, a + 1, 32, 19, DARK); v.box(19, 29, 19, 20, 29, 19, '#f77f9c').box(14, 29, 19, 15, 29, 19, '#ffb9c8').box(24, 29, 19, 25, 29, 19, '#ffb9c8'); ear(v, 16, 39, 17, 2, '#a9b6ee'); ear(v, 23, 39, 17, 2, '#a9b6ee');
  }],
  toyShop: ['#74c2a4', (v) => {
    ball(v, 20, 26, 13, 10, 6, 6, ['#b9b4c8', '#c9c4d6', '#d8d4e2']); for (const z of [9, 17]) ball(v, 15, 32, z, 1, 3.4, 3.4, '#ffb9c8');
    v.box(9, 25, 12, 10, 26, 14, '#f77f9c'); for (const s of ['f', 'b'] as const) for (const y of [28, 29]) decal(v, s, 13, y, DARK);
    for (let i = 0; i < 9; i++) v.box(29 + (i >> 1), 24 + (i > 4 ? i - 4 : 0), 13, 30 + (i >> 1), 24 + (i > 4 ? i - 4 : 0), 13, '#ff9fb8'); v.box(20, 32, 13, 20, 34, 13, '#ffd866').box(18, 35, 13, 22, 37, 13, '#ffd866').set(20, 36, 13, null);   // wound up
  }],
  bookshop: ['#a98bd6', (v) => {
    ([['#ef6f8f', 10, 29, 0], ['#6fb6d6', 12, 30, 1], ['#ffd866', 11, 27, 0]] as [string, number, number, number][]).forEach(([c, x0, x1, o], k) => { const y = 21 + k * 5; v.box(x0, y, 6 + o, x1, y + 4, 19 + o, c).box(x0 + 1, y + 1, 6 + o, x1, y + 3, 19 + o, WHITE).box(x0, y, 6 + o, x0, y + 4, 19 + o, c); v.box(x0 + 1, y + 2, 19 + o, x1, y + 2, 19 + o, '#efe3dc'); });
  }],
  sushiBar: ['#74bd9a', (v) => {
    v.box(10, 21, 7, 29, 29, 19, WHITE); for (let i = 0; i < 60; i++) { const x = 10 + Math.floor(hash(i, 3) * 20), y = 21 + Math.floor(hash(i, 4) * 9); v.set(x, y, 19, '#f3ebe2'); }
    ball(v, 19.5, 31, 13, 12, 4.4, 7.4, (x, y, z) => ((x + z * 0.4 + 60) % 5 < 1.6 ? '#ffd9c4' : '#ff9d7a')); v.box(17, 21, 6, 22, 35, 20, '#3f5a4e'); ear(v, 12, 33, 16, 3, '#ff9d7a', '#ffd9c4'); ear(v, 27, 33, 16, 3, '#ff9d7a', '#ffd9c4');
    for (const x of [13, 25]) v.box(x, 25, 19, x + 1, 26, 19, DARK); v.box(11, 23, 19, 12, 23, 19, '#ffb9c8').box(27, 23, 19, 28, 23, 19, '#ffb9c8');
  }],
  florist: ['#f28ba8', (v) => {
    tube(v, 19.5, 13, 21, 27, (y) => 4 + (y - 21) * 0.35, '#d98a62'); v.box(18, 28, 13, 20, 33, 14, LEAF[0]); ball(v, 14, 30, 13, 3.4, 1.4, 2, LEAF[1]); ball(v, 25, 31, 13, 3.4, 1.4, 2, LEAF[1]);
    for (let k = 0; k < 8; k++) ball(v, 19.5 + Math.cos(k * 0.785) * 6.4, 40 + Math.sin(k * 0.785) * 6.4, 13, 3.3, 3.3, 1.8, k % 2 ? '#ffb4cb' : '#ff9fc0'); ball(v, 19.5, 40, 14, 5, 5, 2.4, '#ffd866');
    for (const s of ['f', 'b'] as const) { for (const a of [17, 22]) for (const y of [40, 41]) decal(v, s, a, y, DARK); for (const a of [19, 20]) decal(v, s, a, 38, '#f77f9c'); } ear(v, 15, 45, 14, 2, '#ffd866'); ear(v, 24, 45, 14, 2, '#ffd866');
  }],
  pizzeria: ['#ef7a5a', (v) => {
    for (let y = 0; y < 20; y++) { const h = Math.round(1 + y * 0.6); v.box(20 - h, 21 + y, 12, 19 + h, 21 + y, 14, y > 16 ? '#e2a860' : '#ffdf8a'); } for (const [x, y] of [[19, 28], [15, 34], [23, 35]]) for (const z of [11, 15]) v.box(x - 1, y, z, x + 1, y, z, '#ef6f5a').box(x, y - 1, z, x, y + 1, z, '#ef6f5a');
    v.box(8, 38, 11, 31, 41, 15, '#e2a860').box(8, 42, 12, 31, 42, 14, '#d49850'); ear(v, 12, 42, 14, 3, '#e2a860'); ear(v, 27, 42, 14, 3, '#e2a860'); for (const x of [14, 24]) v.box(x, 39, 16, x + 1, 40, 16, DARK); v.box(19, 38, 16, 20, 38, 16, '#f77f9c');
  }],
  recordShop: ['#8a7fd0', (v) => {
    for (let y = 21; y < 44; y++) for (let x = 7; x < 33; x++) { const r = Math.hypot(x - 19.5, y - 32); if (r <= 11.4) v.box(x, y, 12, x, y, 14, r < 1.2 ? WHITE : r < 4.6 ? '#ff9fb8' : Math.floor(r) % 2 ? '#4a4258' : '#5c536c'); }
    ear(v, 12, 41, 14, 3, '#4a4258'); ear(v, 27, 41, 14, 3, '#4a4258'); for (const [x, y] of [[12, 36], [13, 37], [14, 38], [26, 27], [25, 26]]) for (const z of [12, 14]) v.set(x, y, z, '#8d84a0'); v.box(31, 21, 13, 32, 38, 13, WHITE).box(25, 36, 15, 31, 37, 15, WHITE);
  }],
  iceCream: ['#8fd0ee', (v) => {
    tube(v, 19.5, 13, 21, 33, (y) => 1.6 + (y - 21) * 0.42, (x, y, z) => ((x + y + z) % 4 === 0 || (x - y - z + 90) % 4 === 0 ? '#d09a58' : '#edbf82')); ball(v, 19.5, 36, 13, 7.6, 5, 7, '#ffc4d8'); ball(v, 19.5, 42, 13, 6, 5, 5.6, '#fff1c9');
    ear(v, 15, 45, 14, 2, '#fff1c9'); ear(v, 24, 45, 14, 2, '#fff1c9'); ball(v, 19.5, 48, 13, 1.8, 1.8, 1.8, '#ef6f8f'); for (const a of [17, 22]) for (const y of [42, 43]) decal(v, 'f', a, y, DARK); for (const a of [19, 20]) decal(v, 'f', a, 40, '#f77f9c');
  }],
  hatShop: ['#a98bd6', (v) => {
    tube(v, 19.5, 13, 21, 22, 11, '#6a5a86'); tube(v, 19.5, 13, 23, 38, (y) => 7 + (y - 23) * 0.06, (x, y) => (y < 27 ? '#ff9fb8' : '#77669a')); tube(v, 19.5, 13, 39, 39, 7.4, '#8a78ae'); ear(v, 15, 38, 16, 3, '#77669a'); ear(v, 24, 38, 16, 3, '#77669a');
    for (const a of [16, 22]) for (const y of [32, 33]) for (const b of [0, 1]) decal(v, 'f', a + b, y, '#ffe9a8'); for (const a of [19, 20]) decal(v, 'f', a, 30, '#f77f9c'); ball(v, 27, 27, 17, 2, 2, 1.6, '#ffd866');
  }],
};
function shop(name: ShopName) {
  const [colour, sign] = SIGNS[name]!, v = lot(52, 'paved');
  walls(v, 3, 36, 4, 23, 2, 19); v.box(2, 19, 3, 37, 20, 24, colour).box(4, 20, 5, 35, 20, 22, '#efe2e2');
  ear(v, 7, 21, 24, 4, colour); ear(v, 32, 21, 24, 4, colour);
  door(v, 27, 23, colour);
  v.box(5, 4, 23, 23, 13, 23, WHITE).box(6, 5, 23, 22, 12, 23, v.pane('#bfe8f4')); for (const x of [11, 17]) v.box(x, 5, 23, x, 12, 23, WHITE);
  for (let i = 0; i < 7; i++) for (let x = 3; x <= 36; x++) { const c = ((x - 3) >> 2) % 2 ? WHITE : colour; v.set(x, 17 - (i >> 1), 24 + i, c); if (i === 6 && (x - 3) % 4 !== 3) v.set(x, 13, 30, c); }
  for (const x of [7, 17, 27]) win(v, 'b', x, 6, 4, { w: 6 }); for (const z of [7, 15]) { win(v, 'r', z, 6, 36); win(v, 'l', z, 6, 3); }
  sign(v);
  floorPaw(v, 13, 32, '#f2c6c6');
  if (name === 'cafe') for (const x of [4, 30]) {
    v.box(x + 2, 2, 34, x + 3, 13, 35, WHITE).box(x, 6, 32, x + 5, 6, 37, WOOD); for (let i = 0; i < 3; i++) v.box(x - 2 + i * 2, 13 + i, 30 + i * 2, x + 7 - i * 2, 13 + i, 39 - i * 2, i % 2 ? WHITE : '#ff9fb8');
  } else {
    v.box(4, 2, 32, 10, 5, 37, WOOD).box(5, 5, 33, 9, 5, 36, colour); for (const [x, z] of [[5, 33], [8, 34], [6, 36], [9, 36]]) v.set(x, 6, z, PETALS[(x + z) % 5]);
    bush(v, 36, 34, 2.6); v.box(34, 2, 32, 38, 2, 36, WOOD);
  }
  v.spots = [[-3, 16, 3], [4, 17, -2.6], name === 'cafe' ? [-9, 12.5, 1.2] : [10, 14, 0.2]]; v.naps = [[-13, 19, 3, 0.7]];
  return v;
}

// ---- parks ----------------------------------------------------------------------------------
function pawPond() {
  const v = lot(26);
  const pools = [[20, 24, 11, 8.5], [7, 14, 4, 5], [15.5, 8, 4, 5], [25.5, 8, 4, 5], [34, 14, 4, 5]];
  for (let z = 0; z < 40; z++) for (let x = 0; x < 40; x++) {
    const r = Math.min(...pools.map(([a, b, c, d]) => Math.hypot((x - a) / c, (z - b) / d)));
    if (r < 0.84) { v.set(x, 1, z, null); v.set(x, 0, z, r < 0.5 ? '#74c6e8' : '#93d8f0'); } else if (r < 1.06) v.set(x, 1, z, '#fbe6d2');
  }
  for (const [x, z, c] of [[15, 23, '#ff9a5c'], [22, 27, '#fffaf4'], [25, 21, '#ff9a5c'], [15, 8, '#ff9a5c']] as [number, number, string][]) v.box(x, 0, z, x + 3, 0, z, c).set(x + 4, 0, z - 1, c), v.set(x + 4, 0, z + 1, c);
  for (const [x, z] of [[18, 20], [26, 26]]) { v.box(x, 1, z, x + 2, 1, z + 2, '#8fd48a'); v.set(x + 1, 2, z + 1, '#ff9fb8'); }
  bench(v, 14, 34, 1); tree(v, 3, 28, { r: 5, ears: true }); tree(v, 35, 27, { r: 4.6, c: BLOSSOM }); flowers(v, 1, 8, 1, 4); flowers(v, 31, 38, 1, 4, 3); flowers(v, 5, 10, 36, 38, 6);
  v.spots = [[-14, 9, 1.9], [12, 13, -2.2], [0, -4, 0]]; v.naps = [[1, 3, 15.5, 0], [15, 0, 16, -0.6]];
  return v;
}
function playground() {
  const v = lot(44, '#fbe6bf');
  v.box(0, 1, 0, 39, 1, 2, '#a7d98e').box(0, 1, 37, 39, 1, 39, '#a7d98e').box(0, 1, 0, 2, 1, 39, '#a7d98e').box(37, 1, 0, 39, 1, 39, '#a7d98e');
  for (const x of [5, 16]) for (const z of [6, 17]) sisal(v, x, z, 2, 22, 2);                                       // climbing frame
  v.box(4, 13, 5, 19, 14, 20, '#ff9fb8').box(3, 23, 4, 20, 24, 21, '#a98bd6').box(5, 25, 6, 18, 25, 19, '#a98bd6').box(7, 26, 8, 16, 26, 17, '#a98bd6'); ear(v, 7, 26, 18, 3, '#a98bd6'); ear(v, 16, 26, 18, 3, '#a98bd6');
  for (let i = 0; i < 12; i++) v.box(9, 13 - i, 21 + i, 14, 13 - i, 21 + i, '#8fd0ee').box(8, 14 - i, 21 + i, 8, 15 - i, 21 + i, WHITE).box(15, 14 - i, 21 + i, 15, 15 - i, 21 + i, WHITE);
  sisal(v, 27, 6, 2, 24, 4); v.box(24, 25, 3, 34, 26, 13, '#74c2a4'); v.box(24, 2, 3, 34, 2, 13, '#74c2a4'); v.box(33, 16, 12, 33, 24, 12, WHITE); ball(v, 33, 14, 12, 1.6, 1.6, 1.6, '#ef6f8f');
  for (let z = 20; z <= 33; z++) for (let x = 24; x <= 34; x++) for (let y = 2; y <= 12; y++) { const r = Math.hypot(x - 29, y - 6); if (r <= 5.4 && r > 3.9 && y >= 2) v.set(x, y, z, z % 4 < 2 ? '#ffd866' : '#f0a848'); }   // tunnel
  yarn(v, 21, 5, 34, 3.4, '#ff9fb8', '#ef6f8f');
  v.spots = [[1, 6, -0.6], [-14, 8, 1], [9, -5, 2.4], [0, -13, 0.6]]; v.naps = [[9, 25, -11.5, 0.7], [-9, 13, -7, 0.4]];
  return v;
}
function napGarden() {
  const v = lot(34);
  tree(v, 5, 6, { r: 6, ears: true, trunk: 8 }); tree(v, 33, 6, { r: 6, c: BLOSSOM, trunk: 8 }); tree(v, 34, 32, { r: 4.6, ears: true });
  path(v, 17, 0); v.box(17, 1, 0, 22, 1, 39, '#f7e4d8');
  cushion(v, 4, 17, '#ff9fb8'); cushion(v, 26, 17, '#a98bd6'); cushion(v, 5, 29, '#8fd0ee'); cushion(v, 25, 27, '#ffd866');
  v.box(9, 2, 15, 9, 17, 15, WHITE); for (let i = 0; i < 4; i++) v.box(1 + i * 2, 17 + i, 7 + i * 2, 17 - i * 2, 17 + i, 23 - i * 2, i % 2 ? WHITE : '#ff9fb8');
  flowers(v, 12, 15, 2, 12); flowers(v, 25, 28, 2, 12, 4); yarn(v, 15, 4, 27, 2.6, '#8fd0ee', '#6fb6d6');
  v.spots = [[0, 8, 0.4], [0, -10, 2.8]]; v.naps = [[-12, 2, 1, 0.6], [10, 2, 1, -0.4], [-11, 2, 13, 0.3], [9, 2, 11, 0.9]];
  return v;
}
function topiary() {                           // a hedge clipped into a cat, among the catnip
  const v = lot(40), c = LEAF;
  v.box(8, 1, 8, 31, 1, 31, '#f7e4d8').box(17, 1, 0, 22, 1, 39, '#f7e4d8').box(0, 1, 17, 39, 1, 22, '#f7e4d8');
  ball(v, 19.5, 9, 18, 8, 8.5, 7, c); ball(v, 19.5, 21, 19, 8.5, 7, 7, c); ear(v, 14, 26, 20, 3, c[2], '#d6f3c4'); ear(v, 25, 26, 20, 3, c[2], '#d6f3c4');
  for (const a of [16, 23]) for (const y of [21, 22]) decal(v, 'f', a, y, DARK); for (const a of [19, 20]) decal(v, 'f', a, 19, '#f77f9c'); ball(v, 15, 3, 25, 2.4, 2, 2.4, c[2]); ball(v, 24, 3, 25, 2.4, 2, 2.4, c[2]);
  for (const [x, z] of [[1, 1], [27, 1], [1, 27], [27, 27]]) { v.box(x, 2, z, x + 11, 2, z + 11, LEAF[0]).box(x + 1, 2, z + 1, x + 10, 2, z + 10, LEAF[1]); for (let i = 0; i < 40; i++) { const a = x + Math.floor(hash(i, x, z) * 12), b = z + Math.floor(hash(i, z, x + 1) * 12); v.set(a, 3, b, i % 3 ? '#c3a0ee' : '#ff9fb8'); if (i % 4 === 0) v.set(a, 4, b, '#d9c0f6'); } }
  v.spots = [[0, 15, 0.2], [14, 0, -1.4], [-14, 0, 1.4], [3, -14, 2.8]];
  return v;
}
function bandstand() {
  const v = lot(48), cx = 19.5, cz = 17;
  tube(v, cx, cz, 1, 1, 17, '#f7e4d8'); v.box(17, 1, 30, 22, 1, 39, '#f7e4d8'); tube(v, cx, cz, 2, 3, 11, (x, y) => (y === 3 ? WHITE : '#ffd3de'));
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, x = Math.round(cx + Math.cos(a) * 10), z = Math.round(cz + Math.sin(a) * 10); v.box(x, 4, z, x, 19, z, WHITE).set(x, 18, z, '*#ffe6a0'); }
  tube(v, cx, cz, 19, 20, 13, WHITE); tube(v, cx, cz, 21, 32, (y) => 12.6 * (1 - (y - 21) / 13), (x, y, z) => (Math.floor((Math.atan2(z - cz, x - cx) + 7) * 2.546) % 2 ? '#ff9fb8' : '#fff1dc')); ball(v, cx, 34, cz, 2, 2, 2, '#ffd866'); ear(v, 13, 24, 24, 4, '#ff9fb8', WHITE); ear(v, 26, 24, 24, 4, '#ff9fb8', WHITE);
  v.box(15, 4, 14, 17, 9, 16, '#e9ab5e').box(16, 10, 15, 16, 15, 15, WOOD2); tube(v, 24, 16, 4, 8, 2.6, '#ef6f8f'); tube(v, 24, 16, 9, 9, 2.6, WHITE);           // a cello and a drum
  tree(v, 2, 33, { r: 4.4, ears: true }); tree(v, 36, 33, { r: 4.4, c: BLOSSOM }); flowers(v, 1, 5, 1, 5); flowers(v, 34, 38, 1, 5, 2); flowers(v, 7, 12, 36, 38, 4);
  v.spots = [[-6, 14, 2.8], [0, 13, 3.1], [6, 14, -2.8], [-15, 5, 1.8], [15, 5, -1.8], [-9, 11.5, 2.5], [10, 11, -2.4]]; v.naps = [];
  return v;
}
function vegPatch() {
  const v = lot(40);
  for (const [z, kind] of [[8, 0], [15, 1], [22, 2], [29, 0]]) { v.box(3, 1, z, 24, 1, z + 3, '#b98a62').box(3, 2, z + 1, 24, 2, z + 2, '#a5774f'); for (let x = 4; x < 24; x += kind === 1 ? 5 : 3) { if (kind === 0) v.box(x, 3, z + 1, x, 3, z + 1, '#ff9a4c').box(x, 4, z + 1, x, 5, z + 1, LEAF[0]); else if (kind === 1) { ball(v, x + 1, 4, z + 1.5, 2, 1.6, 1.8, '#ff9f55'); v.set(x + 1, 6, z + 1, LEAF[0]); } else ball(v, x + 0.5, 3.4, z + 1.5, 1.4, 1.3, 1.4, '#b4e29c'); } }
  v.box(28, 2, 3, 38, 12, 14, '#e9c79a'); for (let i = 0; i < 6; i++) v.box(27, 13 + i, 2 + i, 39, 13 + i, 15 - i, i % 2 ? '#74c2a4' : '#86d0b4'); v.box(31, 2, 14, 35, 9, 14, '#74c2a4'); ear(v, 30, 14, 14, 2, '#74c2a4'); ear(v, 37, 14, 14, 2, '#74c2a4');
  v.box(28, 2, 24, 28, 14, 24, WOOD2).box(23, 11, 24, 33, 11, 24, WOOD2).box(26, 7, 23, 30, 12, 25, '#8fd0ee'); ball(v, 28, 16, 24, 3.4, 3, 3, '#ffe19a'); ear(v, 26, 18, 25, 1, '#ffe19a'); ear(v, 30, 18, 25, 1, '#ffe19a'); for (const a of [27, 29]) decal(v, 'f', a, 16, DARK); decal(v, 'f', 28, 15, '#f77f9c');
  v.box(26, 1, 15, 29, 1, 39, '#f7e4d8'); tree(v, 35, 33, { r: 4.4, c: ['#74bd7a', '#86cd86', '#ff8a80'] }); flowers(v, 3, 22, 36, 38);
  v.spots = [[8, 12, -1.6], [8, 2, -1.8], [12, 0, -0.4], [7, -7, -1.5]]; v.naps = [[14, 16, -11, 0.4]];
  return v;
}
function picnic() {
  const v = lot(36), rug = (x: number, z: number, c: string) => { for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) v.set(x + i, 1, z + j, (i >> 1) % 2 && (j >> 1) % 2 ? c : (i >> 1) % 2 || (j >> 1) % 2 ? WHITE : c); };
  rug(4, 7, '#ff9fb8'); rug(23, 15, '#8fd0ee'); rug(5, 25, '#ffd866');
  for (const [x, z] of [[8, 11], [28, 19], [9, 29]]) { v.box(x, 2, z, x + 3, 4, z + 2, '#d8a974').box(x, 5, z + 1, x + 3, 5, z + 1, WOOD).set(x + 1, 5, z + 1, null); v.set(x + 5, 2, z + 1, '#ff7f8e'); v.set(x + 5, 2, z + 3, '#ffd866'); v.set(x - 2, 2, z + 2, WHITE); }
  tree(v, 32, 5, { r: 6, trunk: 8, ears: true }); tree(v, 3, 20, { r: 3.6, c: BLOSSOM }); tree(v, 35, 34, { r: 4.6, ears: true }); yarn(v, 20, 4, 30, 2.4, '#c3a0ee', '#a98bd6'); flowers(v, 1, 3, 1, 5); flowers(v, 18, 23, 2, 6); flowers(v, 26, 31, 35, 38, 3); bush(v, 20, 12, 2.4);
  v.spots = [[-13, -7, 0.8], [-6, -4, -1.6], [5, 2, 0.9], [13, 5, -1.4], [-13, 12, 1.2], [-4, 14, -2]]; v.naps = [[-6, 1, -10, 0.4], [12, 1, -2, 0.7]];
  return v;
}
function beach() {
  const v = lot(36, '#fbe6bf');
  for (let x = 0; x < 40; x++) { const e = 11 + Math.round(Math.sin(x * 0.32) * 1.6); for (let z = 0; z <= e; z++) { v.set(x, 1, z, null); v.set(x, 0, z, z > e - 2 ? '#e9f9fd' : z > e - 6 ? '#a9e2f3' : '#86cfec'); } }
  for (let k = 0; k < 40; k++) v.set(Math.floor(hash(k, 71) * 40), 1, 14 + Math.floor(hash(k, 72) * 26), k % 5 ? '#f3d9a8' : '#ffb4a8');
  for (const [x, z, c] of [[4, 20, '#ff9fb8'], [28, 24, '#8fd0ee']] as [number, number, string][]) { for (let i = 0; i < 12; i++) v.box(x, 1, z + i, x + 6, 1, z + i, (i >> 1) % 2 ? WHITE : c); v.box(x + 9, 2, z + 4, x + 9, 15, z + 4, WHITE); for (let i = 0; i < 4; i++) tube(v, x + 9, z + 4, 16 + i, 16 + i, 7.5 - i * 2, (a, y, b) => (Math.floor((Math.atan2(b - z - 4, a - x - 9) + 7) * 1.91) % 2 ? c : WHITE)); }
  v.box(16, 2, 27, 23, 5, 33, '#f0d096'); for (const x of [15, 23]) for (const z of [26, 33]) { tube(v, x + 0.5, z + 0.5, 2, 8, 1.8, '#e9c584'); v.set(x, 9, z, '#e9c584'); } v.box(17, 6, 28, 22, 8, 32, '#f0d096'); ear(v, 18, 9, 31, 1, '#e9c584', '#f8e2b4'); ear(v, 22, 9, 31, 1, '#e9c584', '#f8e2b4'); v.box(20, 9, 29, 20, 12, 29, WHITE).box(21, 11, 29, 22, 12, 29, '#ff8fb0');
  ball(v, 22, 4, 19, 2.6, 2.6, 2.6, (x, y, z) => (Math.floor((Math.atan2(z - 19, x - 22) + 7) * 1.91) % 2 ? '#ff8a80' : WHITE)); v.box(7, 0, 4, 12, 1, 6, '#ffb37a').box(9, 2, 5, 9, 7, 5, WHITE).box(10, 3, 5, 12, 5, 5, '#ff9fb8');   // a toy boat
  v.spots = [[2, -6, 3.1], [-10, -5, 2.8], [14, -5, -2.9], [6, 11, -2], [-6, 12, 1.6], [0, 17, 3]]; v.naps = [[-12, 1, 5, 0.1], [12, 1, 9, -0.2]];
  return v;
}
function empty() { const v = lot(12); for (let i = 0; i < 26; i++) { const x = Math.floor(hash(i, 1) * 40), z = Math.floor(hash(i, 2) * 40); v.set(x, 2, z, LEAF[0]); v.set(x, 3, z, PETALS[i % 5]); } bush(v, 9, 26, 3); bush(v, 30, 11, 2.6); v.naps = []; return v; }

// ---- landmarks, two lots square -------------------------------------------------------------
function plaza(h: number) {
  const v = lot(h, 'paved', 80);
  for (const x of [6, 72]) for (const z of [6, 72]) { v.box(x - 4, 2, z - 4, x + 5, 4, z + 5, WHITE).box(x - 3, 4, z - 3, x + 4, 4, z + 4, '#c4a188'); tree(v, x, z, { y: 5, r: 5.4, trunk: 5, ears: true }); }
  for (const x of [20, 49]) { bench(v, x, 4); bench(v, x, 72, 1); }
  for (const [x, z] of [[12, 36], [61, 36], [36, 66], [36, 9]]) floorPaw(v, x, z, '#f2c0c4');
  v.spots = [[-24, 20, 2], [-18, 26, 2.6], [22, 22, -2.4], [28, 4, -1.6], [-28, -10, 1.2], [14, -28, 0.2], [-8, 29, 3], [8, 29, -2.9], [28, -16, -1], [-22, -24, 0.6], [30, 14, -2], [-30, 5, 1.5], [18, 29, -2.8], [-29, 14, 1.9]];
  v.naps = [[-14, 3, -34, 0], [15, 3, 34, 0.2], [-15, 3, 34, -0.3]];
  return v;
}
const ring = (v: Vox, r0: number, r1: number, y: number, c: Colour) => { for (let z = 0; z < v.d; z++) for (let x = 0; x < v.w; x++) { const r = Math.hypot(x + 0.5 - 40, z + 0.5 - 40); if (r >= r0 && r < r1) v.set(x, y, z, c); } };
function fountain() {
  const v = plaza(60);
  ring(v, 0, 27, 1, '#fff1e8'); ring(v, 24, 25.5, 1, '#f5b8c4');
  for (const y of [2, 3, 4]) ring(v, 17, 20, y, WHITE); ring(v, 17, 20, 5, '#ffd3de'); ring(v, 0, 17, 2, '#8fd8f2'); ring(v, 9, 11, 2, '#c9f0fb'); ring(v, 14, 15, 2, '#b4e8f8');
  ring(v, 0, 3.5, 3, WHITE); for (let y = 4; y < 14; y++) ring(v, 0, 2.6, y, WHITE); ring(v, 0, 9, 14, '#ffd3de'); ring(v, 7.4, 9.4, 15, WHITE); ring(v, 0, 7.4, 15, '#8fd8f2');
  for (let a = 0; a < 8; a++) for (let i = 0; i < 6; i++) { const r = 9.5 + i * 0.8; v.set(Math.round(39.5 + Math.cos(a * Math.PI / 4) * r), 15 - Math.round(i * i * 0.45), Math.round(39.5 + Math.sin(a * Math.PI / 4) * r), '#c9f0fb'); }
  sittingCat(v, 39.5, 16, 39.5, 1.15, '#ffd35c', '#ffe9a8'); for (const a of [37, 42]) for (const y of [33, 34]) decal(v, 'f', a, y, DARK); for (const a of [39, 40]) decal(v, 'f', a, 31, '#f77f9c');
  return v;
}
function clockTower() {
  const v = plaza(170);
  v.box(24, 2, 24, 55, 5, 55, WHITE); v.box(27, 6, 27, 52, 92, 52, '#ffd9c4');
  for (const y of [30, 56, 82]) v.box(25, y, 25, 54, y + 2, 54, WHITE); for (const x of [27, 50]) for (const z of [27, 50]) v.box(x - (x < 30 ? 1 : 0), 6, z - (z < 30 ? 1 : 0), x + (x > 30 ? 3 : 1), 92, z + (z > 30 ? 3 : 1), WHITE);
  for (const y of [38, 64]) for (const [s, w] of [['f', 52], ['r', 52], ['b', 27], ['l', 27]] as [Side, number][]) for (const a of [32, 43]) win(v, s, a, y, w, { h: 11 });
  door(v, 37, 52, DOORS[0], 6); v.box(34, 2, 56, 45, 3, 59, WHITE).box(34, 4, 56, 45, 5, 57, WHITE);
  v.box(22, 93, 22, 57, 127, 57, '#fff1dc').box(21, 92, 21, 58, 93, 58, '#f28ba8').box(21, 127, 21, 58, 129, 58, '#f28ba8');
  const lit = v.pane('#fff6dc');
  for (const [s, w] of [['f', 57], ['r', 57], ['b', 22], ['l', 22]] as [Side, number][]) {
    const p = on(v, s, w), m = s === 'f' || s === 'l' ? 1 : -1;
    for (let i = -15; i <= 15; i++) for (let j = -15; j <= 15; j++) {
      const r = Math.hypot(i, j); if (r > 15) continue;
      let c = r > 13 ? '#f28ba8' : lit;
      if (r > 10.5 && r < 12.6 && (Math.abs(i) < 1.2 || Math.abs(j) < 1.2)) c = DARK;
      const hand = (dx: number, dy: number, l: number) => { const t = (i * dx + j * dy); return t >= 0 && t <= l && Math.abs(i * dy - j * dx) < 1; };
      if (hand(-0.8, 0.6, 7) || hand(0.8, 0.6, 10)) c = DARK;
      if (r < 2.3) c = '#f77f9c';
      p(39 + i * m, 110 + j, r > 13 ? 1 : 0, c);
    }
  }
  for (let i = 0; i < 12; i++) v.box(22 + i, 130 + i, 22 + i, 57 - i, 130 + i, 57 - i, i % 4 < 2 ? '#a98bd6' : '#9b7cca');
  for (const x of [29, 50]) ear(v, x, 130, 54, 8, '#a98bd6'); for (const x of [29, 50]) ear(v, x, 130, 27, 8, '#a98bd6');
  tail(v, 56, 6, 38, '#a98bd6', WHITE, 1, 60);
  return v;
}
export const WHEEL = { y: 62, r: 40, half: 44.5 };
function ferrisBase() {
  const v = plaza(72);
  ring(v, 0, 34, 1, '#fff1e8');
  for (const z of [32, 46]) for (let i = 0; i <= 61; i++) { const o = Math.round((61 - i) * 0.33); v.box(38 - o, 2 + i, z, 40 - o, 2 + i, z + 1, WHITE).box(39 + o, 2 + i, z, 41 + o, 2 + i, z + 1, WHITE); }
  v.box(33, 2, 57, 46, 13, 66, '#ff9fb8').box(32, 14, 56, 47, 15, 67, WHITE).box(36, 7, 66, 43, 11, 66, v.pane()); ear(v, 35, 16, 65, 3, WHITE); ear(v, 44, 16, 65, 3, WHITE);
  return v;
}
function ferrisRim() {                         // turns about its middle; the cabins are separate, so they hang level
  const v = new Vox(89, 89, 10), c = 44;
  v.floating = true;
  for (const z of [0, 9]) for (let y = 0; y < 89; y++) for (let x = 0; x < 89; x++) {
    const r = Math.hypot(x - c, y - c), a = Math.atan2(y - c, x - c);
    if ((r > 38.6 && r <= 41.2) || (r > 24 && r < 25.6)) v.set(x, y, z, Math.floor((a + 7) * 5) % 2 ? '#ff9fb8' : '#ffe08a');
    else if (r < 39 && Math.abs(Math.sin(a * 4)) * r < 1.6) v.set(x, y, z, WHITE);
  }
  for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, x = Math.round(c + 40 * Math.cos(a)), y = Math.round(c + 40 * Math.sin(a)); if (k % 3) v.box(x, y, 0, x, y, 9, '*#ffe6a0'); else v.box(x - 1, y - 1, 0, x, y, 9, WHITE); }
  ball(v, c, c, 4.5, 5, 5, 5, '#ff9fb8');
  return v;
}
function ferrisCabin() {                       // a cat's head you can sit in
  const v = new Vox(13, 17, 9);
  v.floating = true;
  v.box(0, 1, 0, 12, 10, 8, 'A1').box(1, 0, 1, 11, 0, 7, 'A.9').box(1, 11, 0, 11, 11, 8, 'A1');
  for (const z of [0, 8]) { for (const x of [2, 8]) v.box(x, 5, z, x + 2, 8, z, v.pane('#ffe9a8')).box(x + 1, 5, z, x + 1, 7, z, DARK); v.box(5, 4, z, 7, 4, z, '#f77f9c'); v.box(1, 3, z, 2, 3, z, '#ffb9c8').box(10, 3, z, 11, 3, z, '#ffb9c8'); }
  v.box(0, 5, 2, 0, 8, 6, v.pane()).box(12, 5, 2, 12, 8, 6, v.pane()); ear(v, 2, 12, 5, 2, 'A1'); ear(v, 10, 12, 5, 2, 'A1'); v.box(6, 12, 4, 6, 14, 4, WHITE);
  return v;
}
function carousel() {
  const v = plaza(80), c = 39.5;
  ring(v, 0, 31, 1, '#fff1e8'); tube(v, c, c, 2, 4, 25, (x, y) => (y === 4 ? '#fff1dc' : '#ff9fb8')); tube(v, c, c, 5, 34, 5, (x, y, z) => (Math.floor((Math.atan2(z - c, x - c) + 7) * 2.546) % 2 ? '#ffd866' : WHITE));
  const stripe = (a: Colour, b: Colour) => (x: number, y: number, z: number) => (Math.floor((Math.atan2(z - c, x - c) + 7) * 2.546) % 2 ? a : b);
  tube(v, c, c, 33, 37, 26, stripe('#ff9fb8', WHITE)); tube(v, c, c, 38, 54, (y) => 26 * (1 - (y - 38) / 18) + 1, stripe('#a98bd6', '#fff1dc')); ball(v, c, 57, c, 3.4, 3.4, 3.4, '#ffd866'); for (const x of [26, 53]) { ear(v, x, 40, 56, 6, '#a98bd6'); ear(v, x, 40, 25, 6, '#a98bd6'); }
  for (let k = 0; k < 24; k++) v.box(Math.round(c + Math.cos(k / 24 * 6.283) * 25.4), 35, Math.round(c + Math.sin(k / 24 * 6.283) * 25.4), Math.round(c + Math.cos(k / 24 * 6.283) * 25.4), 35, Math.round(c + Math.sin(k / 24 * 6.283) * 25.4), '*#ffe6a0');
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * 6.283, x = c + Math.cos(a) * 18, z = c + Math.sin(a) * 18, y = 12 + (k % 2) * 4, col = PETALS[k % 5], dx = -Math.sin(a), dz = Math.cos(a);
    v.box(Math.round(x), 5, Math.round(z), Math.round(x), 33, Math.round(z), '#ffd866'); for (const q of [-2, 0, 2]) ball(v, x + dx * q, y, z + dz * q, 2.5, 2.5, 2.5, col); ball(v, x + dx * 5, y + 3.4, z + dz * 5, 3, 2.8, 3, col);
    for (const m of [-1, 1]) { const ex = Math.round(x + dx * 5 - dz * m * 2), ez = Math.round(z + dz * 5 + dx * m * 2); v.box(ex, Math.round(y + 6), ez, ex, Math.round(y + 7), ez, '#ff9fb8'); } ball(v, x - dx * 5, y + 2, z - dz * 5, 1.2, 2.4, 1.2, WHITE);
  }
  return v;
}
function aquarium() {                          // the best view in town
  const v = plaza(92), c = 39.5;
  ring(v, 0, 31, 1, '#fff1e8'); tube(v, c, c, 2, 9, (y) => 25 - Math.abs(y - 5) * 0.4, (x, y) => (y === 5 || y === 6 ? '#ffd866' : '#ff9fb8'));
  ball(v, c, 33, c, 27, 25, 27, (x, y) => (y < 15 ? '#f8dfb0' : y < 17 ? '#fff0c8' : y > 47 ? '#e4f7fc' : ['#7fd0ee', '#8cd7f1', '#9bdef4'][Math.min(2, (y - 17) >> 3 > 2 ? 2 : (y - 17) >> 3)])); v.box(0, 54, 0, 79, 91, 79, null); tube(v, c, c, 53, 55, 17, WHITE); tube(v, c, c, 53, 55, 14.6, null); tube(v, c, c, 52, 52, 14.6, '#c4eef9');
  const big = (s: Side, a: number, y: number, col: Colour) => stamp(FISH, (i, j, ch) => { for (const p of [0, 1]) for (const q of [0, 1]) decal(v, s, a + i * 2 + p, y + j * 2 + q, ch === 'o' ? DARK : col); });
  for (const [s, o] of [['f', 0], ['r', 1], ['b', 2], ['l', 3]] as [Side, number][]) { big(s, 24, 34, ['#ffa552', '#ff8fb0', '#ffd866', '#ffa552'][o]); stamp(FISH, (i, j, ch) => decal(v, s, 45 + i, 26 + j, ch === 'o' ? DARK : '#fffaf4')); for (const [a, y] of [[50, 40], [52, 43], [50, 46], [30, 28], [31, 31]]) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) decal(v, s, a + i, y + j, '#eafaff'); for (const [a, h] of [[27, 9], [30, 12], [53, 10], [41, 7]]) for (let i = 0; i < h; i++) for (const q of [0, 1]) decal(v, s, a + q + (i % 4 < 2 ? 0 : 1), 17 + i, LEAF[i % 3]); }
  for (const x of [26, 53]) ear(v, x, 52, 41, 6, WHITE); sittingCat(v, c, 55, 40, 1, '#f5b870', '#fff0dc'); v.box(35, 52, 36, 44, 54, 45, WHITE); for (const a of [37, 42]) for (const y of [70, 71]) decal(v, 'f', a, y, DARK); for (const a of [39, 40]) decal(v, 'f', a, 68, '#f77f9c');
  return v;
}
function goldenCat() {
  const v = plaza(100), G = '#ffcf4d', S = '#ffe9a8';
  ring(v, 0, 30, 1, '#fff1e8'); for (const [y, r] of [[2, 25], [3, 25], [4, 25], [5, 23], [6, 23], [7, 23]]) ring(v, 0, r, y, y < 5 ? '#f28ba8' : WHITE);
  sittingCat(v, 39.5, 8, 39, 3.2, G, S);
  for (let y = 40; y <= 43; y++) for (let z = 20; z < 62; z++) for (let x = 20; x < 60; x++) { const r = Math.hypot(x - 39.5, z - 40.5); if (r < 13.5 && r > 8) v.set(x, y, z, '#ef6f8f'); } ball(v, 39.5, 38, 54, 3.4, 3.4, 3, '*#ffe08a');
  for (const m of [-1, 1]) for (const [i, j] of [[0, 0], [1, 1], [2, 2], [3, 2], [4, 1], [5, 0]]) { const a = 39.5 + m * 9 - 2.5 + i; for (const q of [0, 1]) decal(v, 'f', Math.round(a), 57 + j + q, DARK); }
  for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) if (Math.abs(i) <= j) decal(v, 'f', 40 + i, 51 + j, '#f77f9c'); for (const [i, j] of [[-3, 0], [-2, -1], [-1, -1], [0, 0], [1, -1], [2, -1], [3, 0], [0, 1]]) decal(v, 'f', 40 + i, 49 + j, DARK);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) decal(v, 'f', Math.round(39.5 + s * 14) + i - 2, 50 + j, '#ffb08a');
  ball(v, 59, 46, 46, 5, 13, 5, G); ball(v, 59, 60, 47, 6, 6, 5.5, S); ball(v, 25, 28, 50, 5, 7, 6, G);                      // one paw waving
  v.box(33, 14, 53, 46, 32, 57, '#ffe08a').box(35, 16, 58, 44, 30, 58, '#f0a848'); stamp(PAW, (i, j) => v.set(36 + i, 20 + j, 58, '#fff1c4'));  // a lucky coin
  return v;
}

// ---- building sites -------------------------------------------------------------------------
function site(size: number) {
  const v = lot(40, 'dirt', size), e = size - 8, box = (x: number, z: number, w: number, h: number, y = 2) => v.box(x, y, z, x + w, y + h, z + w, '#e6bd8c').box(x, y + h, z + (w >> 1), x + w, y + h, z + (w >> 1) + 1, '#f8e6c4');
  v.box(7, 2, 5, e, 3, e - 9, STONE).box(8, 4, 6, e - 1, 15, 7, '#f0a890').box(8, 4, 6, 9, 11, e - 10, '#f0a890');
  for (const x of [5, e + 1]) for (const z of [3, e - 7]) v.box(x, 2, z, x + 1, 29, z + 1, '#ffcf6b');
  for (const y of [15, 28]) v.box(5, y, 3, e + 2, y + 1, 3, '#ffcf6b').box(5, y, 3, 5, y + 1, e - 6, '#ffcf6b').box(e + 2, y, 3, e + 2, y + 1, e - 6, '#ffcf6b'); v.box(5, 17, 2, e + 2, 17, 5, WOOD);
  box(6, e - 3, 7, 7); box(8, e - 1, 4, 4, 10); box(16, e, 5, 5);                                                       // moving boxes
  for (let x = 1; x < size - 1; x++) v.box(x, 6, size - 1, x, 8, size - 1, (x >> 2) % 2 ? WHITE : '#ff8fa8'); for (let x = 2; x < size; x += 12) v.box(x, 2, size - 1, x + 1, 9, size - 1, WHITE);
  v.spots = []; return v;
}

// ---- roads and street furniture -------------------------------------------------------------
export function roadTile(mask: number) {
  const v = new Vox(40, 2, 40), P = SIZE.pavement, Q = 39 - P, N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8;
  const arms = [N, E, S, W].filter(Boolean).length, inX = (x: number) => x >= P && x <= Q;
  const road = (x: number, z: number) => (inX(x) && inX(z)) || (inX(x) && ((z < P && N) || (z > Q && S))) || (inX(z) && ((x < P && W) || (x > Q && E)));
  for (let z = 0; z < 40; z++) for (let x = 0; x < 40; x++) {
    const r = road(x, z);
    v.set(x, 0, z, r ? '#9a93b0' : '#cdb8b8');
    if (r) continue;
    const kerb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && z + b >= 0 && x + a < 40 && z + b < 40 && road(x + a, z + b));
    v.set(x, 1, z, kerb ? WHITE : ((x >> 2) + (z >> 2)) % 2 ? '#fbe7de' : '#f6dcd4');
  }
  const LINE = '#fff6ec';
  if (arms >= 3) {
    for (let i = P + 1; i < Q; i += 4) { if (N) v.box(i, 0, 1, i + 1, 0, 6, LINE); if (S) v.box(i, 0, 33, i + 1, 0, 38, LINE); if (W) v.box(1, 0, i, 6, 0, i + 1, LINE); if (E) v.box(33, 0, i, 38, 0, i + 1, LINE); }
    floorPaw(v, 16, 17, '#b9b0cc', 0);
  } else if (N && S) for (const z of [3, 16, 29]) v.box(19, 0, z, 20, 0, z + 7, LINE);
  else if (E && W) for (const x of [3, 16, 29]) v.box(x, 0, 19, x + 7, 0, 20, LINE);
  return v;
}
function lamp() {                              // a lantern with ears
  const v = new Vox(7, 29, 7), M = '#8a7fa8';
  v.box(2, 0, 2, 4, 1, 4, M).box(3, 2, 3, 3, 19, 3, M).box(2, 19, 2, 4, 19, 4, M).box(1, 20, 1, 5, 24, 5, '*#fff0c0').box(1, 25, 1, 5, 25, 5, M).box(1, 20, 1, 1, 20, 5, M).box(5, 20, 1, 5, 20, 5, M);
  for (const x of [1, 4]) v.box(x, 26, 3, x + 1, 26, 3, M).set(x === 1 ? 1 : 5, 27, 3, M);
  return v;
}
function streetTree() { const v = new Vox(13, 24, 13); tree(v, 6, 6, { y: 0, r: 5.4, trunk: 8, ears: true }); return v; }
function roundTree() { const v = new Vox(12, 20, 12, 1.5); tree(v, 5, 5, { y: 0, r: 5, trunk: 5 }); return v; }
function earTree() { const v = new Vox(12, 20, 12, 1.5); tree(v, 5, 5, { y: 0, r: 5, trunk: 5, ears: true, c: ['#82c98a', '#93d796', '#a9e4a4'] }); return v; }
function blossomTree() { const v = new Vox(11, 18, 11, 1.5); tree(v, 5, 5, { y: 0, r: 4.6, trunk: 5, c: BLOSSOM }); return v; }
function pineTree() {
  const v = new Vox(12, 21, 12, 1.5); v.box(5, 0, 5, 6, 5, 6, WOOD2);
  for (const [y0, r0, c] of [[4, 5.2, 0], [9, 4.2, 1], [14, 3, 2]]) for (let i = 0; i < 6; i++) for (let z = 0; z < 12; z++) for (let x = 0; x < 12; x++) if (Math.hypot(x - 5.5, z - 5.5) <= r0 - i * 0.72) v.set(x, y0 + i, z, PINE[c]);
  return v;
}
function shrub() { const v = new Vox(7, 6, 7, 1.5); ball(v, 3, 2, 3, 3, 2.6, 3, LEAF); for (const [x, z] of [[1, 4], [4, 3], [3, 1]]) v.set(x, 4, z, PETALS[0]); return v; }
function rock() { const v = new Vox(7, 5, 6, 1.5); ball(v, 3, 1, 2.5, 3, 2.4, 2.5, ['#c4b9c8', '#d3c9d6', '#e2dae4']); return v; }

// ---- cats -----------------------------------------------------------------------------------
// fur, muzzle and paws, ears and tail, stripes or patches
export type Fur = 'ginger' | 'grey' | 'black' | 'white' | 'calico' | 'siamese' | 'tuxedo' | 'cocoa';
export const FURS: Record<Fur, [coat: string, pale: string, dark: string, marks: string | null]> = {
  ginger: ['#f5a860', '#fff0dc', '#ea8a3e', '#ea8a3e'], grey: ['#b3b0c2', '#f1eef6', '#918ea6', '#918ea6'],
  black: ['#5a5068', '#7a6e8a', '#473e54', null], white: ['#fff8f0', '#ffffff', '#f3e2da', null],
  calico: ['#fff7ec', '#ffffff', '#f5a860', '#6a5a66'], siamese: ['#f8ead6', '#8a6a5e', '#74564c', null],
  tuxedo: ['#524a5e', '#fffaf4', '#423a4e', null], cocoa: ['#c4936a', '#f8e2c4', '#a4744e', '#a4744e'],
};
export const EXTRAS = ['plain', 'bow', 'beret', 'strawHat', 'flower'] as const;
export type Extra = typeof EXTRAS[number];
function head(v: Vox, fur: Fur, x: number, y: number, z: number, asleep?: boolean) {       // nine wide, seven tall, seven deep, from its lower left back corner
  const [f, pale, dark, mark] = FURS[fur];
  v.box(x + 1, y, z + 1, x + 7, y + 6, z + 6, f).box(x, y + 1, z + 1, x + 8, y + 5, z + 5, f).box(x + 1, y + 1, z, x + 7, y + 5, z, f);
  if (mark && fur !== 'calico') { v.box(x + 4, y + 5, z + 6, x + 4, y + 6, z + 6, mark).box(x + 4, y + 6, z + 2, x + 4, y + 6, z + 5, mark); for (const a of [2, 6]) v.box(x + a, y + 6, z + 3, x + a, y + 6, z + 6, mark); for (const a of [0, 8]) v.box(x + a, y + 3, z + 2, x + a, y + 3, z + 4, mark); }
  if (fur === 'calico') v.box(x + 5, y + 4, z + 1, x + 8, y + 5, z + 5, mark).box(x + 5, y + 6, z + 1, x + 7, y + 6, z + 6, mark).box(x + 5, y + 5, z + 6, x + 7, y + 5, z + 6, mark).box(x, y + 4, z + 1, x + 2, y + 5, z + 4, dark).box(x + 1, y + 6, z + 1, x + 3, y + 6, z + 4, dark);
  if (fur === 'siamese') v.box(x + 2, y + 1, z + 6, x + 6, y + 3, z + 6, pale);
  v.box(x + 3, y + 1, z + 7, x + 5, y + 1, z + 7, pale).box(x + 3, y + 2, z + 7, x + 5, y + 2, z + 7, pale).set(x + 4, y + 2, z + 7, '#ff8fa8');
  const night = fur === 'black' || fur === 'tuxedo', ink = night ? '#2c2536' : '#4a3846';
  if (asleep) for (const a of [1, 6]) v.box(x + a, y + 2, z + 6, x + a + 1, y + 2, z + 6, night ? ink : '#7a5450');
  else for (const a of [2, 6]) v.box(x + a, y + 3, z + 6, x + a, y + 4, z + 6, night ? '#ffe28a' : ink);
  for (const a of [1, 7]) v.set(x + a, y + 1, z + 6, '#ffb0c0');
  for (const s of [0, 1]) {                    // ears: three wide, then one at the outer side
    const a = s ? x + 6 : x, tip = s ? a + 2 : a;
    v.box(a, y + 6, z + 3, a + 2, y + 7, z + 4, dark).box(s ? a + 1 : a, y + 8, z + 3, s ? a + 2 : a + 1, y + 8, z + 4, dark).set(a + 1, y + 7, z + 4, PINK); v.set(tip, y + 6, z + 3, dark);
  }
}
function cat(fur: Fur, extra: Extra) {
  const [f, pale, dark] = FURS[fur], v = new Vox(11, 20, 12, 0.5);
  for (const x of [3, 6]) v.box(x, 0, 3, x + 1, 1, 5, f).box(x, 0, 6, x + 1, 0, 6, pale);
  v.box(3, 2, 3, 7, 5, 6, 'A1').box(3, 2, 3, 7, 2, 6, 'A.88').box(2, 3, 4, 2, 5, 5, 'A.94').box(8, 3, 4, 8, 5, 5, 'A.94').box(2, 2, 4, 2, 2, 5, pale).box(8, 2, 4, 8, 2, 5, pale);
  v.box(5, 2, 2, 5, 3, 2, dark).box(5, 3, 1, 5, 7, 1, dark).box(6, 7, 1, 6, 8, 1, dark).set(6, 9, 1, pale);
  head(v, fur, 1, 5, 2);
  if (extra === 'bow') v.box(6, 11, 6, 9, 13, 7, '#ff6f98').box(7, 11, 6, 8, 13, 7, null).box(7, 12, 6, 8, 12, 7, '#e04f7c');
  if (extra === 'beret') v.box(2, 12, 3, 8, 12, 8, '#e8607a').box(3, 13, 3, 7, 13, 7, '#e8607a').set(5, 14, 5, '#c0405a');
  if (extra === 'strawHat') v.box(0, 12, 2, 10, 12, 9, '#ffe19a').box(2, 13, 3, 8, 14, 7, '#ffe19a').box(2, 13, 3, 8, 13, 7, '#ff8fa8');
  if (extra === 'flower') { v.box(6, 12, 6, 8, 12, 8, '#fff0f4').box(7, 12, 5, 7, 12, 9, '#fff0f4').set(7, 13, 7, '#ffd866'); }
  return v;
}
function loaf(fur: Fur) {                           // curled up asleep, in a scarf
  const [f, pale, dark, mark] = FURS[fur], v = new Vox(12, 13, 17, 0.5);
  ball(v, 5, 2, 6, 4.6, 4.4, 6, (x, y, z) => (mark && z % 3 === 0 && y > 3 ? (fur === 'calico' && x > 5 ? dark : mark) : f));
  v.box(2, 1, 9, 8, 2, 10, 'A1'); head(v, fur, 1, 0, 8, true);
  v.box(9, 0, 3, 10, 1, 9, dark).box(9, 0, 10, 10, 1, 12, pale); v.box(3, 0, 14, 3, 0, 15, pale).box(7, 0, 14, 7, 0, 15, pale);
  return v;
}

// ---- vehicles -------------------------------------------------------------------------------
function wheels(v: Vox, zs: number[], w: number) { for (const z of zs) for (const x of [0, w - 1]) { v.box(x, 0, z + 1, x, 4, z + 3, '#5a5068').box(x, 1, z, x, 3, z + 4, '#5a5068').set(x, 2, z + 2, '#fffaf4'); v.box(x === 0 ? 1 : w - 2, 0, z + 1, x === 0 ? 1 : w - 2, 4, z + 3, '#5a5068'); } }
function carFace(v: Vox, w: number, y: number, z: number, cheek = '#ffb9c8') {   // headlamps for eyes
  const m = w >> 1;
  for (const x of [1, w - 4]) v.box(x, y, z, x + 2, y + 2, z, '*#fff6d0').box(x + 1, y, z, x + 1, y + 1, z, DARK);
  v.box(m - 1, y, z, m + 1, y, z, '#f77f9c').set(m, y - 1, z, DARK); v.set(m - 1, y - 2, z, DARK); v.set(m + 1, y - 2, z, DARK); v.box(1, y - 2, z, 2, y - 2, z, cheek).box(w - 3, y - 2, z, w - 2, y - 2, z, cheek);
}
function tailLights(v: Vox, w: number, y: number, z: number) { for (const x of [1, w - 4]) v.box(x, y, z, x + 2, y + 1, z, '!#ff5f70'); }
function smallTail(v: Vox, x: number, y: number, c = 'A1') { v.box(x, y, 0, x, y + 1, 1, c).box(x, y + 1, 0, x, y + 6, 0, c).box(x + 1, y + 6, 0, x + 1, y + 8, 0, c).set(x + 1, y + 9, 0, WHITE); }
function driver(v: Vox, x: number, y: number, z: number) { v.box(x, y, z, x + 4, y + 4, z + 4, '#f5a860').box(x + 1, y + 1, z + 5, x + 3, y + 1, z + 5, '#fff0dc').set(x, y + 5, z + 2, '#ea8a3e'); v.set(x + 4, y + 5, z + 2, '#ea8a3e'); v.set(x + 1, y + 3, z + 4, DARK); v.set(x + 3, y + 3, z + 4, DARK); }
function car(taxi?: boolean) {
  const w = 15, v = new Vox(w, 24, 31, 0.5);
  v.box(1, 2, 1, 13, 8, 29, 'A1').box(0, 3, 3, 14, 7, 27, 'A1').box(1, 1, 3, 13, 1, 27, '#7a7088').box(0, 5, 3, 14, 5, 27, 'A.9');
  v.box(1, 9, 7, 13, 15, 21, 'A1').box(2, 9, 8, 12, 14, 20, null).box(2, 9, 21, 12, 14, 21, GLASS).box(2, 9, 7, 12, 14, 7, GLASS);
  for (const x of [1, 13]) v.box(x, 9, 9, x, 13, 13, null).box(x, 9, 15, x, 13, 19, null); v.box(2, 8, 8, 12, 8, 20, '#fff0dc');
  driver(v, 2, 9, 14); v.box(8, 9, 10, 12, 11, 12, '#ff9fb8');
  for (const x of [3, 11]) ear(v, x, 16, 18, 2, 'A1'); carFace(v, w, 6, 30 - 1); tailLights(v, w, 6, 1); smallTail(v, 7, 7);
  wheels(v, [4, 21], w);
  if (taxi) {
    for (const [from, to] of [['A1', '#ffd34f'], ['A.9', '#f3bf38']]) { const a = v.colour(from), b = v.colour(to); for (let i = 0; i < v.data.length; i++) if (v.data[i] === a) v.data[i] = b; }
    for (const x of [0, 14]) for (let z = 3; z <= 27; z++) for (const y of [5, 6]) v.set(x, y, z, ((z >> 1) + y) % 2 ? DARK : WHITE); wheels(v, [4, 21], w); v.box(4, 16, 11, 10, 18, 13, '*#fff6d0');
  }
  return v;
}
function milkFloat() {
  const w = 16, v = new Vox(w, 34, 38, 0.5);
  v.box(0, 2, 2, 15, 8, 36, 'A1').box(0, 6, 2, 15, 6, 36, WHITE).box(1, 1, 4, 14, 1, 34, '#7a7088').box(1, 9, 27, 14, 19, 34, 'A1').box(2, 11, 34, 13, 17, 34, GLASS); for (const x of [1, 14]) v.box(x, 11, 29, x, 17, 32, GLASS).box(x, 9, 3, x, 21, 3, WHITE).box(x, 9, 25, x, 21, 25, WHITE);
  v.box(0, 22, 1, 15, 23, 27, 'A.92').box(1, 9, 26, 14, 21, 26, WHITE); for (let z = 5; z < 24; z += 4) for (const x of [2, 7, 11]) v.box(x, 9, z, x + 2, 13, z + 2, WHITE).box(x, 14, z, x + 2, 14, z + 2, ['#6fb6d6', '#ff9fb8', '#ffd866'][(x + z) % 3]);
  for (const x of [3, 12]) ear(v, x, 20, 31, 2, 'A1'); carFace(v, w, 7, 36); tailLights(v, w, 4, 2); smallTail(v, 7, 8); wheels(v, [5, 27], w);
  return v;
}
function sideArt(v: Vox, w: number, rows: Rows, y: number, z: number, key: Record<string, Colour>) { for (const [x, m] of [[0, 1], [w - 1, -1]]) stamp(rows, (i, j, ch) => v.set(x, y + j, m > 0 ? z + rows[0].length - 1 - i : z + i, key[ch])); }
function van() {
  const w = 16, v = new Vox(w, 34, 38, 0.5);
  v.box(0, 2, 2, 15, 22, 26, WHITE).box(0, 2, 27, 15, 9, 36, 'A1').box(1, 10, 27, 14, 17, 33, 'A1').box(2, 10, 33, 13, 16, 33, GLASS).box(0, 6, 2, 15, 8, 26, 'A1').box(1, 1, 4, 14, 1, 34, '#7a7088');
  for (const x of [1, 14]) v.box(x, 11, 28, x, 16, 32, GLASS); sideArt(v, w, FISH, 11, 8, { '#': '#6fb6d6', o: DARK });
  for (const x of [3, 12]) ear(v, x, 18, 31, 2, 'A1'); carFace(v, w, 7, 36); tailLights(v, w, 4, 2); smallTail(v, 7, 8, '#6fb6d6'); wheels(v, [5, 27], w);
  return v;
}
function iceCreamVan() {
  const w = 16, v = new Vox(w, 46, 38, 0.5);
  v.box(0, 2, 2, 15, 10, 36, '#ffb4cb').box(0, 11, 2, 15, 21, 27, WHITE).box(1, 11, 28, 14, 18, 33, WHITE).box(2, 11, 33, 13, 17, 33, GLASS).box(1, 1, 4, 14, 1, 34, '#7a7088').box(0, 22, 2, 15, 22, 27, '#ffb4cb');
  for (const x of [0, 15]) { v.box(x, 12, 8, x, 18, 20, v.pane('#ffe9c4')); for (let z = 7; z <= 21; z++) v.box(x, 19, z, x, 20, z, (z >> 1) % 2 ? WHITE : '#ff8fb0'); } for (const x of [1, 14]) v.box(x, 12, 29, x, 17, 32, GLASS);
  for (let i = 0; i < 7; i++) { const r = 1 + i * 0.6; ball(v, 7.5, 23 + i, 14, r, 0.6, r, i % 2 ? '#e9b878' : '#d9a262'); } ball(v, 7.5, 33, 14, 5.4, 4.6, 5.4, '#ffc4d8'); ear(v, 4, 36, 14, 2, '#ffc4d8'); ear(v, 11, 36, 14, 2, '#ffc4d8');
  for (const s of ['f', 'b'] as const) { for (const a of [5, 10]) decal(v, s, a, 33, DARK); decal(v, s, 7, 32, '#f77f9c'); decal(v, s, 8, 32, '#f77f9c'); } carFace(v, w, 7, 36); tailLights(v, w, 5, 2); smallTail(v, 7, 8, '#ffb4cb'); wheels(v, [5, 27], w);
  return v;
}
function bus() {
  const w = 18, v = new Vox(w, 48, 60, 0.5);
  v.box(0, 3, 2, 17, 37, 57, 'A1').box(1, 2, 1, 16, 36, 58, 'A1').box(1, 1, 4, 16, 1, 55, '#7a7088').box(1, 38, 3, 16, 38, 56, 'A.94').box(0, 19, 2, 17, 21, 57, WHITE);
  for (let z = 5; z < 52; z += 9) for (const x of [0, 17]) for (const y of [11, 25]) {
    v.box(x, y, z, x, y + 7, z + 6, v.pane(GLASS));
    if (hash(z, y, x) < 0.55) { const c = ['#f5a860', '#5a5068', '#fff8f0', '#b3b0c2'][Math.floor(hash(z, y, x + 1) * 4)]; v.box(x, y, z + 1, x, y + 3, z + 5, c).set(x, y + 4, z + 1, c); v.set(x, y + 4, z + 5, c); v.set(x, y + 2, z + 2, DARK); v.set(x, y + 2, z + 4, DARK); }
  }
  v.box(2, 24, 58, 15, 33, 58, GLASS).box(2, 12, 58, 15, 18, 58, GLASS).box(4, 35, 58, 13, 36, 58, DARK); carFace(v, w, 7, 59); v.box(1, 5, 58, 16, 10, 58, 'A1');
  for (const x of [4, 13]) ear(v, x, 39, 54, 3, 'A1'); for (const z of [12, 24, 36]) v.box(4, 39, z, 13, 39, z + 3, 'A.86'); tailLights(v, w, 7, 1); smallTail(v, 8, 12); wheels(v, [7, 44], w);
  return v;
}
function cloud() {                             // with ears, naturally
  const v = new Vox(26, 14, 12, 4); v.floating = true;
  for (const [x, y, r] of [[6, 4, 4], [12.5, 5.5, 5.4], [19, 4, 4.2]]) ball(v, x, y, 5.5, r, r * 0.85, r * 0.8, '#ffffff'); v.box(0, 0, 0, 25, 1, 11, null);
  ear(v, 10, 9, 6, 2, '#ffffff', '#ffdbe6'); ear(v, 15, 9, 6, 2, '#ffffff', '#ffdbe6'); return v;
}
function heart() { const v = new Vox(5, 5, 2, 0.6); v.floating = true; stamp(HEART, (i, j) => v.box(i, j, 0, i, j, 1, '#ff6f98')); return v; }
function zed() { const v = new Vox(4, 5, 1, 0.6); v.floating = true; stamp(['####', '...#', '.##.', '#...', '####'], (i, j) => v.set(i, j, 0, '#8b7fd0')); return v; }
function arrow() {                             // a big heart over the newest home
  const v = new Vox(11, 10, 4, 1.3); v.floating = true;
  stamp(['..##...##..', '.####.####.', '###########', '###########', '###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....'], (i, j) => v.box(i, j, 0, i, j, 3, '#ff6f98'));
  v.box(2, 7, 0, 3, 7, 3, '#ffc4d6').box(2, 6, 0, 2, 6, 3, '#ffc4d6'); return v;
}

// ---- the list -------------------------------------------------------------------------------
const TITLES: Record<HomeName, string> = { cottage: 'Cottage', catHouse: 'Cat face house', boxHouse: 'Cardboard box', milkHouse: 'Milk carton', mushroomHouse: 'Toadstool', teapotHouse: 'Teapot', strawberryHouse: 'Strawberry', tinHouse: 'Tuna tin', basketHouse: 'Wicker basket', birdHouse: 'Bird house', familyHouse: 'Family house', villa: 'Villa', townhouse: 'Townhouse', yarnHouse: 'Yarn ball house', treeHouse: 'Tree house', loafHouse: 'Sleeping cat house', cakeHouse: 'Cake house', castle: 'Castle', lighthouse: 'Lighthouse', catTree: 'Cat tree flats', boxStack: 'Parcel flats', tinStack: 'Tin flats', pagoda: 'Pagoda', mansion: 'Mansion block', catTower: 'Cat tower', skyTower: 'Skyscratcher', bookTower: 'Book tower', rocketTower: 'Rocket tower' };
const HOUSES = Object.fromEntries((Object.entries(BEDS) as [HomeName, number][]).map(([k, n]): [HomeName, Entry] => [k, [n < 3 ? 'Homes for 1 or 2' : n < 6 ? 'Homes for 3 to 5' : 'Bigger homes', `${TITLES[k]} (${n})`, BUILD[k]]])) as Record<HomeName, Entry>;
// name -> [group, title, builder]
export const MODELS = {
  ...HOUSES,
  cafe: ['Shops', 'Café'], fishmonger: ['Shops', 'Fishmonger'], bakery: ['Shops', 'Bakery'], yarnShop: ['Shops', 'Yarn shop'], doughnuts: ['Shops', 'Doughnut shop'], milkBar: ['Shops', 'Milk bar'], toyShop: ['Shops', 'Toy mouse shop'], bookshop: ['Shops', 'Bookshop'], sushiBar: ['Shops', 'Sushi bar'], florist: ['Shops', 'Florist'], pizzeria: ['Shops', 'Pizzeria'], recordShop: ['Shops', 'Record shop'], iceCream: ['Shops', 'Ice cream parlour'], hatShop: ['Shops', 'Hat shop'],
  pawPond: ['Parks', 'Paw pond', pawPond], playground: ['Parks', 'Playground', playground], napGarden: ['Parks', 'Nap garden', napGarden], topiary: ['Parks', 'Catnip garden', topiary], bandstand: ['Parks', 'Bandstand', bandstand], vegPatch: ['Parks', 'Vegetable patch', vegPatch], picnic: ['Parks', 'Picnic lawn', picnic], beach: ['Parks', 'Beach', beach],
  fountain: ['Landmarks', 'Fountain (day 1)', fountain], clockTower: ['Landmarks', 'Clock tower (day 100)', clockTower], carousel: ['Landmarks', 'Carousel (day 200)', carousel], ferrisWheel: ['Landmarks', 'Ferris wheel (day 365)', ferrisBase], aquarium: ['Landmarks', 'Aquarium (day 500)', aquarium], goldenCat: ['Landmarks', 'Lucky cat (day 1000)', goldenCat],
  car: ['Vehicles', 'Car', () => car()], taxi: ['Vehicles', 'Taxi', () => car(true)], milkFloat: ['Vehicles', 'Milk float', milkFloat], van: ['Vehicles', 'Fish van', van], iceCreamVan: ['Vehicles', 'Ice cream van', iceCreamVan], bus: ['Vehicles', 'Cat bus', bus],
  site: ['Building sites', 'Tomorrow\'s building', () => site(40)], bigSite: ['Building sites', 'Tomorrow\'s landmark', () => site(80)],
  streetTree: ['Street and meadow', 'Street tree', streetTree], lamp: ['Street and meadow', 'Lamp', lamp], roundTree: ['Street and meadow', 'Tree', roundTree], earTree: ['Street and meadow', 'Cat tree', earTree], blossomTree: ['Street and meadow', 'Blossom', blossomTree], pineTree: ['Street and meadow', 'Pine', pineTree], shrub: ['Street and meadow', 'Shrub', shrub], rock: ['Street and meadow', 'Rock', rock], empty: ['Street and meadow', 'Empty lot', empty],
  ferrisRim: [null, '', ferrisRim], ferrisCabin: [null, '', ferrisCabin], arrow: [null, '', arrow], heart: [null, '', heart], cloud: [null, '', cloud], zed: [null, '', zed],
} as Partial<Record<ModelName, Entry>> as Record<ModelName, Entry>;
for (const name of Object.keys(SIGNS) as ShopName[]) MODELS[name].push(() => shop(name));
for (let m = 0; m < 16; m++) MODELS[`road${m}`] = [null, '', () => roadTile(m)];
(Object.keys(FURS) as Fur[]).forEach((fur, n) => {
  for (const extra of EXTRAS) MODELS[`cat-${fur}-${extra}`] = [EXTRAS[n % EXTRAS.length] === extra ? 'Residents' : null, fur[0].toUpperCase() + fur.slice(1), () => cat(fur, extra)];
});
(Object.keys(FURS) as Fur[]).forEach((fur, n) => { MODELS[`loaf-${fur}`] = [n < 3 ? 'Residents' : null, `${fur[0].toUpperCase() + fur.slice(1)}, napping`, () => loaf(fur)]; });

// One model at three levels of detail: 0 as written, 1 and 2 in voxels twice and four times the size.
// The meshes are made when first wanted, since each takes a moment.
export interface Shape { w: number; h: number; d: number; solid: Uint8Array }
export type PlaceType = 'door' | 'spot' | 'nap';
export type Step = [x: number, z: number, y?: number, hop?: boolean];
export interface Way { x: number; y: number; z: number; r: number; path: Step[]; back?: boolean; stairs?: boolean }
export class Model {
  name!: ModelName; scale!: number; size!: number; width!: number; height!: number; depth!: number; plain!: boolean;
  spots!: Spot[]; naps!: Nap[]; entry?: [x: number, z: number]; ways!: Map<string, Way>; made!: BufferGeometry[];
  tread: Uint8Array | null; voxels: Vox[] | null; radius: number; solid?: Shape; reach?: number;
  constructor(name: ModelName) {
    const v = MODELS[name][2]!(), flat = /^(road|empty)/.test(name);
    Object.assign(this, { name, scale: v.scale, spots: v.spots, naps: v.naps, entry: v.entry, size: v.w, width: v.w * v.scale, height: v.top * v.scale, depth: v.d * v.scale, ways: new Map(), made: [], plain: flat });
    this.tread = v.scale === 1 && v.w >= 40 && MODELS[name][0] ? tread(v) : null;
    this.voxels = [v];
    this.radius = Math.hypot(this.width * 0.71, this.height / 2);
  }
  lod(k: number) {
    if (this.plain) k = 0;
    if (!this.made[k]) {
      for (let n = 1; n <= k; n++) this.voxels![n] ??= this.voxels![n - 1].half();
      const g = this.made[k] = this.voxels![k].mesh(); g.computeBoundingBox(); g.computeBoundingSphere();
      if (this.plain || (this.made[0] && this.made[1] && this.made[2])) this.voxels = null;
    }
    return this.made[k];
  }
  // Which voxels are filled, column by column from the bottom, for bumping into. Only made for models somebody comes near.
  get shape() {
    if (!this.solid) { const v = this.voxels?.[0] ?? MODELS[this.name][2]!(), { w, h, d } = v, solid = new Uint8Array(w * h * d); for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (v.get(x, y, z)) solid[(z * w + x) * h + y] = 1; this.solid = { w, h, d, solid }; }
    return this.solid;
  }
  // How far it reaches from its middle at a cat's height.
  get girth() {
    if (this.reach === undefined) { const { w, h, d, solid } = this.shape; this.reach = 0; for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) for (let y = 0; y < Math.min(h, 6 / this.scale); y++) if (solid[(z * w + x) * h + y]) this.reach = Math.max(this.reach, Math.hypot(x + 0.5 - w / 2, z + 0.5 - d / 2) * this.scale); }
    return this.reach;
  }
  // The nearest level to k already made, if any.
  ready(k: number) { if (this.plain) k = 0; for (const n of [k, k - 1, k + 1, k - 2, k + 2]) if (this.made[n]) return n; return -1; }
  get geometry() { return this.lod(0); }
}
const built = new Map<ModelName, Model>();
export function model(name: ModelName) { if (!built.has(name)) built.set(name, new Model(name)); return built.get(name)!; }

// ---- ways across a lot ----------------------------------------------------------------------
// What it costs a cat to stand on each square: 1 with room to spare, more when squeezing past
// something, and a great deal inside a wall or on water, so there is always some way through.
function tread(v: Vox) {
  const { w, d } = v, solid = new Uint8Array(w * d), cost = new Uint8Array(w * d);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) { let s = v.get(x, 1, z) ? 0 : 2; for (let y = 2; y < 9 && s < 2; y++) if (v.get(x, y, z)) s = y > 3 || v.get(x, y + 1, z) ? 2 : 1; solid[z * w + x] = s; }
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    let c = solid[z * w + x] === 2 ? 60 : solid[z * w + x] ? 3 : 1;
    if (c < 60) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b < 6 && x + a >= 0 && x + a < w && z + b >= 0 && z + b < d && solid[(z + b) * w + x + a] === 2) c = Math.max(c, a * a + b * b < 3 ? 12 : 5);
    cost[z * w + x] = c;
  }
  return cost;
}
export const places = (name: ModelName, type: PlaceType) => (type === 'nap' ? model(name).naps : model(name).spots)?.length ?? 0;
// A door, spot or nap on a model and the way from it to the pavement:
// a Way, in the model's own coordinates.
export function way(name: ModelName, type: PlaceType, k = 0): Way {
  const m = model(name), key = `${type}${k}`;
  if (m.ways.has(key)) return m.ways.get(key)!;
  const half = m.size / 2, S = m.size, big = S > 40, cell = (x: number, z: number) => Math.max(0, Math.min(S - 1, Math.floor(z + half))) * S + Math.max(0, Math.min(S - 1, Math.floor(x + half))), mid = (n: number): [x: number, z: number] => [n % S + 0.5 - half, Math.floor(n / S) + 0.5 - half];
  let place;
  if (type === 'nap') { const [x, y, z, r] = m.naps[k]; place = { x, y, z, r }; } else if (type === 'spot') { const [x, z, r] = m.spots[k]; place = { x, y: 0, z, r }; } else place = { x: (m.entry ?? [0, half])[0], y: 0, z: (m.entry ?? [0, half])[1] - 4, r: 0 };
  let way: Way;
  // Roofs of houses are reached by the stairs: in at the door and out at the top.
  if (type === 'nap' && place.y > 5 && m.entry) way = { ...place, path: wayOut(name).path, stairs: true };
  else {
    const from: [x: number, z: number] = type === 'door' && m.entry ? [m.entry[0], m.entry[1] + 3] : [place.x, place.z];
    let cells = search([[cell(...from), 0]], (n) => n >= S * (S - 1) || (big && n < S), (n, add) => {
      const x = n % S, z = Math.floor(n / S);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && x + a >= 0 && x + a < S && z + b >= 0 && z + b < S) add((z + b) * S + x + a, m.tread![(z + b) * S + x + a] * (a && b ? 1.42 : 1));
    }, (n) => (big ? 0 : S - 1 - Math.floor(n / S)))!;
    const back = big && cells.at(-1)! < S;
    let first = 0; if (type === 'nap' && place.y > 1.5) while (first < cells.length - 1 && m.tread![cells[first]] > 5) first++;
    // Straighten it wherever the direct line is clear.
    const pts = cells.map(mid), keep = [first];
    const clear = (a: number, b: number) => { const [ax, az] = pts[a], [bx, bz] = pts[b], n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2), most = Math.max(1, m.tread![cells[a]], m.tread![cells[b]]); for (let i = 1; i < n; i++) if (m.tread![cell(ax + (bx - ax) * i / n, az + (bz - az) * i / n)] > Math.min(5, most)) return false; return true; };
    for (let a = first; a < cells.length - 1;) { let b = cells.length - 1; while (b > a + 1 && !clear(a, b)) b--; keep.push(b); a = b; }
    const line = keep.map((n): Step => [...pts[n]]); line.at(-1)![1] = back ? -half : half;
    if (type === 'door') line.unshift([place.x, place.z]); else if (first) { line[0].push(0, true); line.unshift([place.x, place.z, place.y]); } else { line[0] = [place.x, place.z, place.y]; }
    if (line.length === 1) line.push([line[0][0], half]);
    way = { ...place, path: line, back };
  }
  m.ways.set(key, way);
  return way;
}
const wayOut = (name: ModelName) => way(name, 'door');
