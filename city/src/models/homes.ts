// Where everyone lives. SIZE in models.ts says what fits a cat.
import { WHITE, STONE, DARK, WOOD, WOOD2, GLASS, LEAF, BLOSSOM, DOORS, PAW, HEART, lot, on, decal, stamp, paint, walls, tiles, gableX, gableZ, hip, ear, tail, win, door, whiskers, nose, path, fence, flowers, ball, tree, bush, cushion, mailbox, yarn, FISH, sisal, sittingCat, portholes, tube, porch } from './pieces.ts';
import { hash } from '../city/city.ts';
import type { HomeName } from '../city/city.ts';
import type { Side } from './pieces.ts';
import type { Colour, Vox } from './vox.ts';

// ---- homes for one --------------------------------------------------------------------------
function cottage() {
  const v = lot(48);
  walls(v, 7, 32, 5, 22, 2, 15);
  gableX(v, 7, 32, 5, 22, 16);
  ear(v, 12, 21, 18, 5); ear(v, 27, 21, 18, 5);
  tail(v, 26, 21, 8, 'B1', WHITE, 1, 5);
  door(v, 17, 22, DOORS[0]);
  win(v, 'f', 9, 6, 22, { box: true, cat: true }); win(v, 'f', 26, 6, 22, { box: true });
  win(v, 'r', 11, 6, 32, { w: 6 }); win(v, 'l', 11, 6, 7, { w: 6 }); win(v, 'b', 10, 6, 5); win(v, 'b', 25, 6, 5);
  path(v, 17, 25); fence(v, 16, 23); mailbox(v, 26, 37);
  tree(v, 33, 30, { c: BLOSSOM, r: 4.5 }); flowers(v, 3, 13, 26, 28); bush(v, 5, 34); flowers(v, 26, 29, 25, 26, 4);
  v.naps = [[-9, 0, 13, 0.8]];
  return v;
}
function catHouse() {                          // the whole front is a face
  const v = lot(44);
  walls(v, 8, 31, 6, 23, 2, 18);
  hip(v, 8, 31, 6, 23, 19, 3); v.box(10, 21, 8, 29, 21, 21, 'B1');
  ear(v, 12, 20, 24, 5); ear(v, 27, 20, 24, 5);
  door(v, 17, 23, '#ff9fb8');
  win(v, 'f', 10, 9, 23, { w: 5, h: 6, round: true }); win(v, 'f', 25, 9, 23, { w: 5, h: 6, round: true });
  for (const x of [12, 27]) v.box(x, 10, 23, x, 13, 23, DARK);
  nose(v, 18, 13, 24); whiskers(v, 24, 9, 30, 5);
  for (const x of [9, 29]) v.box(x, 6, 23, x + 1, 7, 23, '#ffb9c8');
  win(v, 'r', 11, 7, 31, { w: 6 }); win(v, 'l', 11, 7, 8, { w: 6 }); win(v, 'b', 17, 7, 6, { w: 6 });
  tail(v, 33, 2, 12, 'B1', WHITE, 1, 12);
  path(v, 17, 26); bush(v, 8, 29, 3); bush(v, 31, 29, 3); flowers(v, 2, 13, 34, 37, 2); flowers(v, 26, 37, 34, 37, 3);
  v.naps = [[0, 20, -6, 0.5]];
  return v;
}
function boxHouse() {                          // if it fits, it sits
  const v = lot(40), C = '#e6bd8c', D = '#d8a974', IN = '#c4935f';
  v.box(7, 2, 6, 32, 18, 25, C).box(8, 16, 7, 31, 18, 24, null).box(8, 15, 7, 31, 15, 24, IN);
  for (let i = 0; i < 7; i++) {
    const y = 18 - (i >> 1);
    v.box(7, y, 26 + i, 32, y, 26 + i, i % 2 ? C : D);
    v.box(33 + Math.min(i, 5), 18 + (i >> 1), 6, 33 + Math.min(i, 5), 18 + (i >> 1), 25, D); v.box(6 - Math.min(i, 5), 18 + (i >> 1), 6, 6 - Math.min(i, 5), 18 + (i >> 1), 25, D);
    v.box(7, 19 + i, 5 - (i >> 1), 32, 19 + i, 5 - (i >> 1), D);
  }
  v.box(32, 2, 14, 32, 18, 17, '#f8e6c4').box(7, 2, 14, 7, 18, 17, '#f8e6c4');
  door(v, 13, 25, '#8a8fdc');
  win(v, 'f', 24, 7, 25, { cat: true, w: 5, h: 5 }); paint(v, 'r', 32, 7, 6, HEART, '#ef6f8f'); paint(v, 'r', 32, 19, 5, PAW.map((r) => r.slice(0, 5)), D); win(v, 'l', 8, 7, 7); win(v, 'b', 12, 7, 6); win(v, 'b', 23, 7, 6);
  cushion(v, 16, 11, '#ff9fb8', 16, 9);
  path(v, 13, 28); fence(v, 12, 19, '#e9c79a'); tree(v, 34, 32, { r: 4.5, ears: true }); flowers(v, 2, 9, 30, 36); flowers(v, 22, 29, 33, 36, 3);
  v.box(3, 2, 28, 8, 6, 32, C).box(3, 7, 28, 8, 7, 32, D);
  v.naps = [[0.5, 16, -4.5, 0.7], [11, 0, 14, 0.4]];
  return v;
}
function milkHouse() {
  const v = lot(52);
  v.box(10, 2, 6, 29, 27, 25, WHITE).box(10, 2, 6, 29, 3, 25, STONE);
  for (let a = 0; a < 20; a++) { const y = 12 + Math.round(Math.sin(a / 19 * Math.PI * 4) * 1.4); for (let j = 4; j <= y; j++) { v.set(10 + a, j, 25, 'B1'); v.set(29, j, 25 - a, 'B1'); v.set(29 - a, j, 6, 'B1'); v.set(10, j, 6 + a, 'B1'); } }
  for (let i = 0; i < 10; i++) v.box(10, 28 + i, 6 + i, 29, 28 + i, 25 - i, i < 2 ? 'B.92' : 'B1');
  v.box(10, 38, 15, 29, 41, 16, WHITE).box(10, 41, 15, 29, 41, 16, 'B.9');
  ear(v, 13, 33, 21, 4, 'B.9'); ear(v, 26, 33, 21, 4, 'B.9');
  door(v, 12, 25, '#6fb6d6'); win(v, 'f', 22, 7, 25, { w: 5, h: 5, box: true });
  paint(v, 'f', 25, 16, 17, PAW, '#f59dbb');
  for (const y of [6, 18]) { win(v, 'r', 13, y, 29, { w: 6, cat: y > 9 }); win(v, 'l', 13, y, 10, { w: 6 }); win(v, 'b', 17, y, 6, { w: 6 }); }
  path(v, 12, 28); fence(v, 11, 18); tree(v, 33, 29, { r: 5, c: BLOSSOM }); bush(v, 24, 32); flowers(v, 2, 8, 28, 36, 5);
  v.box(22, 2, 30, 24, 6, 32, WHITE).box(22, 7, 30, 24, 7, 32, '#6fb6d6').box(26, 2, 29, 28, 6, 31, null);       // the milk's here
  return v;
}

// ---- homes for five -------------------------------------------------------------------------
function familyHouse() {
  const v = lot(66);
  walls(v, 4, 35, 4, 22, 2, 28); v.box(3, 15, 3, 36, 16, 23, WHITE);
  gableX(v, 4, 35, 4, 22, 29);
  ear(v, 10, 34, 19, 6); ear(v, 29, 34, 19, 6);
  tail(v, 27, 34, 7, 'B1', WHITE, 1, 6);
  door(v, 17, 22, DOORS[2]);
  for (const x of [13, 25]) v.box(x, 2, 27, x + 1, 13, 28, WHITE); v.box(12, 14, 23, 27, 15, 29, 'B1');              // porch
  ear(v, 15, 16, 28, 2); ear(v, 24, 16, 28, 2);
  win(v, 'f', 6, 6, 22, { box: true }); win(v, 'f', 29, 6, 22, { box: true, cat: true });
  for (const x of [7, 17, 28]) win(v, 'f', x, 20, 22, { w: x === 17 ? 6 : 5, cat: x === 7 });
  for (const y of [6, 20]) { for (const x of [7, 17, 27]) win(v, 'b', x, y, 4); for (const z of [6, 15]) { win(v, 'r', z, y, 35); win(v, 'l', z, y, 4); } }
  win(v, 'r', 11, 31, 35, { round: true, w: 5, h: 5 }); win(v, 'l', 11, 31, 4, { round: true, w: 5, h: 5 });
  path(v, 17, 25); fence(v, 16, 23); mailbox(v, 14, 37); tree(v, 5, 31, { r: 5, ears: true }); flowers(v, 27, 37, 26, 29); bush(v, 34, 34, 3); yarn(v, 29, 4, 34, 2.6, '#ff9fb8', '#ef6f8f');
  v.naps = [[0, 14.2, 6.5, 0.6], [-6, 0, 14, 1]];
  return v;
}
function villa() {
  const v = lot(60);
  walls(v, 5, 34, 5, 22, 2, 29); v.box(4, 15, 4, 35, 16, 23, WHITE);
  const y = hip(v, 5, 34, 5, 22, 30, 5); v.box(9, y, 9, 30, y, 18, 'B.9');
  ear(v, 10, 31, 23, 6); ear(v, 29, 31, 23, 6);
  win(v, 'f', 7, 20, 22, { w: 6, h: 7, round: true }); win(v, 'f', 27, 20, 22, { w: 6, h: 7, round: true });
  for (const x of [9, 29]) v.box(x, 21, 22, x + 1, 25, 22, DARK);
  nose(v, 18, 27, 23); whiskers(v, 23, 6, 33, 18);
  door(v, 17, 22, DOORS[3]);
  v.box(12, 15, 23, 27, 16, 29, WHITE); for (let x = 12; x <= 27; x += 3) v.box(x, 17, 29, x, 19, 29, WHITE); v.box(12, 20, 29, 27, 20, 29, WHITE);
  for (const x of [12, 27]) v.box(x, 2, 29, x, 14, 29, WHITE).box(x, 20, 23, x, 20, 29, WHITE);
  v.box(17, 17, 22, 22, 25, 22, v.pane(GLASS)).box(17, 17, 22, 17, 25, 22, WHITE).box(22, 17, 22, 22, 25, 22, WHITE);
  win(v, 'f', 6, 6, 22, { box: true }); win(v, 'f', 28, 6, 22, { box: true });
  for (const h of [6, 20]) { for (const x of [8, 17, 26]) win(v, 'b', x, h, 5); for (const z of [7, 15]) { win(v, 'r', z, h, 34, { cat: h > 9 && z > 9 }); win(v, 'l', z, h, 5); } }
  path(v, 17, 25); for (const x of [5, 34]) { bush(v, x, 28, 3); bush(v, x, 35, 3); } flowers(v, 9, 14, 32, 37); flowers(v, 25, 30, 32, 37, 4);
  v.naps = [[4, 15, 6.5, 0.4], [0, 34, -6, 0.9]];
  return v;
}
function townhouse() {
  const v = lot(74);
  walls(v, 8, 31, 5, 22, 2, 41); for (const y of [15, 28]) v.box(7, y, 4, 32, y, 23, WHITE);
  const r = gableZ(v, 8, 31, 5, 22, 42);
  ear(v, 12, 46, 23, 5); ear(v, 27, 46, 23, 5);
  win(v, 'f', 14, 44, 22, { w: 3, h: 4, round: true }); win(v, 'f', 22, 44, 22, { w: 3, h: 4, round: true }); nose(v, 18, 42, 23);
  door(v, 10, 22, DOORS[1]); v.box(8, 13, 23, 17, 13, 26, 'B1');
  v.box(20, 2, 23, 30, 26, 25, 'A1').box(19, 27, 23, 31, 28, 26, 'B1'); win(v, 'f', 22, 6, 25, { w: 7, box: true }); win(v, 'f', 22, 18, 25, { w: 7, cat: true });
  win(v, 'f', 10, 19, 22); win(v, 'f', 10, 32, 22, { box: true }); win(v, 'f', 24, 32, 22, { box: true });
  for (const y of [6, 19, 32]) { for (const z of [7, 15]) { win(v, 'r', z, y, 31); win(v, 'l', z, y, 8); } for (const x of [11, 23]) win(v, 'b', x, y, 5); }
  tail(v, 33, 2, 10, 'B1', WHITE, 1, 26);
  path(v, 10, 25); fence(v, 9, 16, '#b7a4c9'); flowers(v, 20, 36, 29, 31); bush(v, 34, 35, 3); tree(v, 4, 30, { r: 3.6, c: BLOSSOM });
  v.naps = [[5, 27, 4.5, 0.5]];
  return v;
}
function yarnHouse() {
  const v = lot(60), cx = 19.5, cy = 17, cz = 17, R = 15;
  ball(v, cx, cy, cz, R, R, R, (x, y, z) => {
    const a = x - cx, b = y - cy, c = z - cz;
    const k = b > Math.abs(a) * 0.7 ? a * 0.75 + c * 0.6 : a > 0 ? b + c * 0.45 : b * 0.8 - c * 0.55 + a * 0.3;
    return ((k % 4) + 4) % 4 < 1.1 ? 'B.84' : 'B1';
  });
  for (const s of [-1, 1]) for (let i = 0; i < 18; i++) { const x = Math.round(cx + s * (3 - i * 0.62)), y = 29 + i; v.box(x, y, 15 + (s > 0 ? 2 : 0), x + 1, y, 16 + (s > 0 ? 2 : 0), i > 15 ? '#ffd866' : WOOD); }
  walls(v, 13, 26, 18, 31, 2, 12); gableZ(v, 13, 26, 18, 31, 13); ear(v, 15, 15, 32, 3); ear(v, 24, 15, 32, 3);
  door(v, 17, 31, DOORS[0]);
  portholes(v, [['f', 9, 20], ['f', 26, 20], ['r', 14, 11], ['r', 14, 21], ['l', 14, 11], ['l', 14, 21], ['b', 12, 15], ['b', 23, 15]]);
  for (let i = 0; i < 26; i++) { const x = 34 - Math.round(3 * Math.sin(i / 3)), z = 12 + i; v.box(x, 2, z, x + 1, 2, z, 'B.9'); }   // the loose end
  path(v, 17, 34); bush(v, 6, 32, 3); flowers(v, 2, 12, 35, 37); yarn(v, 29, 5, 34, 3.4, '#8fd0ee', '#6fb6d6');
  return v;
}

// ---- bigger homes ---------------------------------------------------------------------------
function catTree() {                           // ten flats, stacked like a scratching post
  const v = lot(96, 'paved');
  const cubby = (x0: number, x1: number, z0: number, z1: number, y: number, tint: string) => {
    v.box(x0, y, z0, x1, y + 12, z1, `${tint}1`).box(x0 - 1, y + 13, z0 - 1, x1 + 1, y + 14, z1 + 1, WHITE);
    for (let x = x0 + 3; x + 5 < x1; x += 9) { win(v, 'f', x, y + 4, z1, { round: true, h: 5, cat: hash(x, y) < 0.35 }); win(v, 'b', x, y + 4, z0, { round: true, h: 5 }); }
    for (let z = z0 + 3; z + 5 < z1; z += 9) { win(v, 'r', z, y + 4, x1, { round: true, h: 5 }); win(v, 'l', z, y + 4, x0, { round: true, h: 5 }); }
  };
  cubby(4, 35, 5, 27, 2, 'A'); v.box(4, 2, 27, 35, 14, 27, 'A1'); door(v, 17, 27, DOORS[0]); win(v, 'f', 7, 6, 27, { box: true }); win(v, 'f', 28, 6, 27, { box: true });
  cubby(4, 25, 5, 24, 17, 'B'); sisal(v, 29, 14, 17, 31); v.box(26, 32, 6, 36, 33, 26, WHITE);
  cubby(13, 35, 5, 24, 34, 'A'); v.box(4, 32, 5, 12, 33, 24, WHITE); sisal(v, 6, 12, 34, 47);
  cubby(4, 24, 5, 24, 49, 'B'); v.box(25, 47, 5, 35, 48, 24, WHITE); sisal(v, 29, 12, 49, 62);
  v.box(24, 63, 6, 38, 64, 22, 'A1').box(26, 65, 8, 36, 65, 20, WHITE);                                            // the best perch
  sisal(v, 12, 12, 64, 74); v.box(6, 75, 6, 24, 76, 24, 'A1').box(8, 77, 8, 22, 77, 22, WHITE); ear(v, 9, 76, 7, 4, 'B1'); ear(v, 21, 76, 7, 4, 'B1');
  v.box(36, 52, 18, 36, 62, 18, '#f3e2c8'); yarn(v, 36, 49, 18, 2.6, '#ff9fb8', '#ef6f8f');                          // and a toy on a string
  for (const x of [3, 36]) bush(v, x, 34, 3); flowers(v, 6, 14, 31, 33); flowers(v, 25, 33, 31, 33, 3); path(v, 17, 30);
  v.naps = [[11, 64, -6, 0.7], [-5, 76, -5, 0.5], [11, 32, 2, 0.6], [-12, 32, -3, 0.9], [10, 47, 3, 0.4]];
  return v;
}
function catTower() {                          // twenty flats in one very tall cat
  const v = lot(150, 'paved');
  walls(v, 7, 32, 6, 27, 2, 95);
  for (let f = 0; f < 7; f++) {
    const y = 2 + f * 13;
    if (f) { v.box(6, y, 5, 33, y, 28, f % 2 ? 'B1' : 'B.92').box(7, y + 1, 6, 10, y + 2, 27, 'B1').box(29, y + 1, 6, 32, y + 2, 27, 'B1'); }
    if (f) for (const x of [9, 17, 26]) win(v, 'f', x, y + 5, 27, { w: x === 17 ? 6 : 5, cat: hash(x, f) < 0.3 });
    for (const x of [9, 17, 26]) win(v, 'b', x, y + 5, 6, { w: x === 17 ? 6 : 5 });
    for (const z of [9, 19]) { win(v, 'r', z, y + 5, 32, { cat: hash(z, f, 2) < 0.25 }); win(v, 'l', z, y + 5, 7); }
  }
  door(v, 17, 27, DOORS[1]); win(v, 'f', 9, 6, 27, { box: true }); win(v, 'f', 26, 6, 27, { box: true });
  v.box(12, 60, 28, 27, 92, 28, WHITE); for (const x of [14, 21]) for (const y of [63, 75]) win(v, 'f', x, y, 28);     // a white bib
  v.box(8, 93, 7, 31, 95, 29, '#ef6f8f').box(18, 89, 29, 21, 92, 31, '*#ffe08a');                                      // collar and bell
  v.box(3, 96, 3, 36, 122, 29, 'A1').box(4, 95, 4, 35, 123, 28, 'A1');
  for (const x of [8, 26]) { v.box(x, 106, 30, x + 5, 114, 30, v.pane('#ffe9a8')).box(x + 2, 106, 30, x + 3, 113, 30, DARK); v.set(x + 3, 113, 30, WHITE); }
  v.box(13, 99, 30, 26, 105, 31, WHITE); nose(v, 18, 104, 32); v.box(19, 101, 32, 20, 103, 32, DARK).box(17, 100, 32, 18, 100, 32, DARK).box(21, 100, 32, 22, 100, 32, DARK);
  for (const y of [101, 104]) v.box(-0, y, 31, 8, y, 31, DARK).box(31, y, 31, 39, y, 31, DARK);
  for (const x of [5, 32]) v.box(x, 102, 30, x + 2, 103, 30, '#ffb9c8');
  for (const x of [15, 19, 23]) v.box(x, 116, 30, x + 1, 122, 30, 'B1'); for (const z of [8, 14, 20]) for (const x of [3, 36]) v.box(x, 108, z, x, 110, z + 7, 'B1');
  ear(v, 9, 123, 22, 7, 'A1'); ear(v, 30, 123, 22, 7, 'A1');
  tail(v, 34, 2, 14, 'B1', WHITE, 1, 40);
  path(v, 17, 30); for (const x of [4, 35]) tree(v, x, 34, { r: 3.6, trunk: 4 }); flowers(v, 8, 14, 31, 34); flowers(v, 25, 31, 31, 34, 2);
  v.naps = [[0, 122, 0, 0.6]];
  return v;
}


// ---- more homes for one ---------------------------------------------------------------------
function mushroomHouse() {
  const v = lot(44), cx = 19.5, cz = 16, R = (y: number) => 15.5 * Math.sqrt(Math.max(0, 1 - ((y - 14) / 17) ** 2)), dots: number[][] = [];
  for (const [y, n, o] of [[17, 7, 0.9], [23, 5, 0.4], [29, 1, 0]]) for (let k = 0; k < n; k++) { const a = o + k / n * Math.PI * 2; dots.push([cx + Math.cos(a) * R(y), y, cz + Math.sin(a) * R(y)]); }
  tube(v, cx, cz, 2, 15, (y) => 10.5 - (y - 2) * 0.12, (x, y) => (y < 4 ? STONE : y % 4 === 1 ? '#f8e8d2' : '#fff3e0'));
  tube(v, cx, cz, 14, 30, R, (x, y, z) => (y === 14 ? '#ffe2cf' : dots.some(([a, b, c]) => Math.hypot(x - a, y - b, z - c) < 2.7) ? WHITE : tiles(y)));
  ear(v, 11, 25, 20, 4); ear(v, 28, 25, 20, 4); porch(v, 20, 28, DOORS[0], true);
  portholes(v, [['r', 13, 6], ['l', 13, 6], ['b', 17, 6]]);
  path(v, 17, 31); fence(v, 16, 23, '#ffe1cf'); flowers(v, 3, 11, 32, 36); bush(v, 32, 34, 3); for (const [x, z] of [[4, 28], [34, 28], [36, 10]]) { v.box(x, 2, z, x, 4, z, WHITE).box(x - 1, 5, z - 1, x + 1, 5, z + 1, '#ff8a80'); v.set(x, 6, z, '#ff8a80'); }
  v.naps = [[0, 29.4, -4, 0.5]];
  return v;
}
function teapotHouse() {
  const v = lot(48);
  ball(v, 18.5, 13, 15, 13, 12.5, 12, (x, y) => (y >= 15 && y <= 18 ? 'B1' : y % 4 === 1 ? 'A.96' : 'A1')); tube(v, 18.5, 15, 25, 26, 8, 'B.9'); ball(v, 18.5, 27, 15, 7.5, 5, 7.5, 'B1'); ball(v, 18.5, 33, 15, 2.2, 2.2, 2.2, '#ffd866');
  ear(v, 13, 29, 18, 3); ear(v, 24, 29, 18, 3);
  for (let i = 0; i < 11; i++) v.box(7 - Math.round(i * 0.55), 11 + i, 13, 10 - Math.round(i * 0.5), 12 + i, 17, 'A.95'); v.box(0, 22, 12, 5, 23, 18, 'B1').box(2, 23, 14, 3, 23, 16, DARK);
  for (let x = 28; x < 40; x++) for (let y = 5; y < 24; y++) { const r = Math.hypot(x - 30, y - 14.5); if (r > 5.5 && r < 8.6) v.box(x, y, 13, x, y, 16, 'A.95'); }
  porch(v, 20, 30, DOORS[1], true); portholes(v, [['f', 7, 18], ['f', 25, 18], ['b', 10, 11], ['b', 22, 11]]);
  path(v, 17, 33); flowers(v, 2, 10, 32, 36, 2); flowers(v, 27, 36, 33, 36, 3); v.box(31, 2, 27, 36, 2, 31, WHITE).box(32, 3, 28, 35, 5, 30, 'B1').box(33, 5, 29, 34, 5, 29, '#b9855c');   // and a cup
  return v;
}
function strawberryHouse() {
  const v = lot(46), R = (y: number) => { const t = (y - 2) / 26; return 6.5 + 7.6 * Math.sin(Math.min(1, t * 1.3) * Math.PI / 2) - Math.max(0, t - 0.82) * 24; };
  tube(v, 19.5, 15, 2, 28, R, (x, y, z) => (y % 5 === 2 && (x + z + (y % 2) * 2 + 40) % 5 === 0 ? '#ffe9a8' : y % 4 === 1 ? '#fb7384' : '#ff7f8e'));
  for (let k = 0; k < 9; k++) for (let r = 0; r < 15; r++) for (const w of r < 9 ? [-0.14, 0, 0.14] : [0]) { const a = k / 9 * Math.PI * 2 + w; v.box(Math.round(19.5 + Math.cos(a) * r), 29 - Math.round(r * r * 0.028), Math.round(15 + Math.sin(a) * r), Math.round(19.5 + Math.cos(a) * r), 29 - Math.round(r * r * 0.028), Math.round(15 + Math.sin(a) * r), LEAF[k % 3]); }
  v.box(19, 29, 14, 20, 34, 15, '#74bd7a').box(20, 34, 14, 22, 35, 15, '#74bd7a'); ear(v, 12, 28, 19, 4, LEAF[0], '#d6f3c4'); ear(v, 27, 28, 19, 4, LEAF[0], '#d6f3c4');
  porch(v, 18, 30, '#74c2a4', true); portholes(v, [['f', 7, 17], ['f', 28, 17], ['r', 13, 14], ['l', 13, 14], ['b', 17, 14]]);
  path(v, 17, 33); fence(v, 16, 23, '#d6f3c4'); bush(v, 6, 33, 3); flowers(v, 27, 36, 32, 36, 4);
  return v;
}
function tinHouse() {
  const v = lot(48), cz = 17;
  tube(v, 19.5, cz, 2, 17, 14, (x, y) => (y < 4 || y > 15 ? '#c9ccd8' : y === 4 || y === 15 ? '#e6e8f0' : y === 6 || y === 13 ? 'B.86' : 'B1')); tube(v, 19.5, cz, 16, 17, 12.4, null); tube(v, 19.5, cz, 15, 15, 12.4, (x, y, z) => ((x >> 1) + (z >> 1)) % 3 ? '#ffc4ae' : '#ffb39a');
  for (let y = 17; y < 44; y++) for (let x = 5; x < 35; x++) { const r = Math.hypot(x - 19.5, y - 29.5); if (r <= 12.6) v.box(x, y, 2, x, y, 3, r > 10.8 || (r > 7 && r < 8) ? '#c9ccd8' : '#e6e8f0'); if (Math.hypot(x - 19.5, y - 25) < 4 && Math.hypot(x - 19.5, y - 25) > 2.2) v.set(x, y, 4, '#a9adbf'); }
  ear(v, 12, 38, 3, 4, '#c9ccd8'); ear(v, 27, 38, 3, 4, '#c9ccd8');
  for (const s of ['r', 'l'] as const) stamp(FISH, (i, j) => decal(v, s, 13 + i, 7 + j, WHITE)); portholes(v, [['b', 8, 7], ['b', 26, 7]], 4);
  porch(v, 24, 33, DOORS[1], true); path(v, 17, 36); flowers(v, 2, 11, 34, 37); bush(v, 33, 34, 3); cushion(v, 21, 12, '#a98bd6', 16, 8);
  v.naps = [[5, 16, -4, 0.6]];
  return v;
}
function basketHouse() {
  const v = lot(36);
  tube(v, 19.5, 15, 2, 23, (y) => 14.2 * Math.sqrt(Math.max(0, 1 - ((y - 3) / 21) ** 2)), (x, y, z) => (y === 8 || y === 9 ? 'B1' : ((x >> 1) + (z >> 1) + (y >> 1)) % 2 ? '#edcf9c' : '#dcb27a'));
  ear(v, 11, 19, 19, 5, '#dcb27a'); ear(v, 28, 19, 19, 5, '#dcb27a'); ball(v, 19.5, 26, 15, 2.6, 2.6, 2.6, 'B1'); porch(v, 20, 30, DOORS[2]); portholes(v, [['r', 13, 7], ['l', 13, 7], ['b', 17, 7]]);
  path(v, 17, 33); cushion(v, 4, 29, '#ff9fb8'); yarn(v, 31, 4, 32, 2.8, '#8fd0ee', '#6fb6d6'); flowers(v, 28, 37, 35, 37);
  v.naps = [[-12, 2, 13, 0.4]];
  return v;
}
function birdHouse() {                         // the tenant swears nobody was evicted
  const v = lot(60);
  walls(v, 8, 31, 7, 23, 2, 27); gableZ(v, 8, 31, 7, 23, 28); ear(v, 12, 32, 24, 5); ear(v, 27, 32, 24, 5);
  for (let x = 12; x < 28; x++) for (let y = 15; y < 31; y++) { const r = Math.hypot(x - 19.5, y - 22.5); if (r < 6.4) v.set(x, y, 23, r > 5 ? WHITE : '#5a4a58'); }
  for (let x = 16; x < 24; x++) for (let y = 17; y < 27; y++) if (Math.hypot(x - 19.5, (y - 21.5) * 0.85) < 4) v.set(x, y, 24, y < 19 ? '#fff1c0' : '#ffd866'); v.box(19, 21, 25, 20, 21, 25, '#f0944a').box(17, 23, 24, 17, 24, 24, DARK).box(22, 23, 24, 22, 24, 24, DARK); v.box(19, 14, 24, 20, 15, 29, WOOD);
  door(v, 17, 23, DOORS[3], 2); win(v, 'f', 10, 6, 23, { w: 4, box: true }); win(v, 'f', 26, 6, 23, { w: 4, box: true }); for (const y of [7, 19]) { win(v, 'r', 12, y, 31, { w: 6 }); win(v, 'l', 12, y, 8, { w: 6, cat: y > 9 }); } win(v, 'b', 17, 7, 7, { w: 6 });
  ball(v, 19.5, 43, 12, 2.6, 2.6, 3.4, '#8fd0ee'); v.box(19, 43, 16, 20, 43, 17, '#f0944a').box(19, 43, 6, 20, 44, 8, '#6fb6d6');
  path(v, 17, 26); fence(v, 16, 23); tree(v, 3, 31, { r: 4.4, ears: true }); flowers(v, 26, 36, 29, 33);
  return v;
}

// ---- more homes for five --------------------------------------------------------------------
function treeHouse() {
  const v = lot(80);
  ball(v, 7, 48, 8, 9, 8, 7, LEAF); ball(v, 32, 50, 8, 8, 8, 7, LEAF); ball(v, 19.5, 58, 9, 11, 7, 8, LEAF); ball(v, 4, 33, 9, 5, 5, 6, LEAF); ball(v, 35, 33, 9, 5, 5, 6, LEAF);
  tube(v, 19.5, 15, 2, 27, (y) => 8.4 - y * 0.06 + Math.max(0, 5 - y) * 0.8, (x, y, z) => ((x * 3 + z * 5 + (y >> 3)) % 7 < 2 ? '#94633f' : WOOD2));
  v.box(3, 25, 3, 36, 26, 30, WOOD).box(3, 27, 30, 36, 27, 30, null); for (let x = 3; x <= 36; x += 3) v.box(x, 27, 30, x, 30, 30, WHITE); v.box(3, 31, 30, 36, 31, 30, WHITE);
  walls(v, 7, 32, 5, 22, 27, 40); gableX(v, 7, 32, 5, 22, 41); ear(v, 12, 46, 18, 5); ear(v, 27, 46, 18, 5);
  v.box(17, 27, 22, 22, 36, 22, '#8a8fdc').box(16, 27, 22, 16, 37, 22, WHITE).box(23, 27, 22, 23, 37, 22, WHITE).box(16, 37, 22, 23, 37, 22, WHITE); win(v, 'f', 9, 31, 22, { cat: true }); win(v, 'f', 26, 31, 22, { box: true }); win(v, 'r', 10, 31, 32, { w: 6 }); win(v, 'l', 10, 31, 7, { w: 6 }); win(v, 'b', 10, 31, 5); win(v, 'b', 24, 31, 5);
  porch(v, 18, 28, DOORS[2], true); for (let y = 2; y < 32; y++) { v.set(30, y, 32, WOOD); v.set(35, y, 32, WOOD); if (y % 3 === 0) v.box(31, y, 32, 34, y, 32, '#e9c79a'); }
  v.box(6, 9, 28, 6, 24, 28, '#f3e2c8'); ball(v, 6, 7, 28, 3.4, 3.4, 1.4, '#5a5068'); v.box(5, 6, 27, 7, 8, 29, null);                                       // a tyre to swing on
  path(v, 17, 31); fence(v, 16, 23, '#e9c79a'); flowers(v, 2, 11, 33, 37); bush(v, 34, 36, 2.6);
  v.naps = [[-9, 25, 7, 0.5]];
  return v;
}
function loafHouse() {                         // five live inside a sixth
  const v = lot(48), S = (x: number, y: number) => (x % 7 < 2 && y > 17 ? 'A.84' : y % 4 === 1 ? 'A.97' : 'A1');
  ball(v, 19.5, 11, 14, 17.5, 14, 11.5, S); v.box(0, 0, 0, 39, 0, 39, '#a7d98e'); ball(v, 19.5, 25, 20, 12.5, 9.5, 9, (x, y) => (y > 29 && Math.abs(x - 19.5) < 7 && x % 4 < 2 ? 'A.84' : 'A1')); ear(v, 11, 31, 22, 5, 'A1'); ear(v, 28, 31, 22, 5, 'A1');
  ball(v, 19.5, 21.5, 27, 4.6, 2.8, 3, WHITE); for (const a of [18, 19, 20, 21]) decal(v, 'f', a, 24, '#f77f9c'); for (const a of [19, 20]) decal(v, 'f', a, 23, '#f77f9c');
  for (const m of [0, 1]) for (const [i, j] of [[0, 1], [1, 0], [2, 0], [3, 0], [4, 1]]) decal(v, 'f', m ? 29 - i : 10 + i, 26 + j, DARK); for (const x of [9, 28]) for (const i of [0, 1, 2]) decal(v, 'f', x + i, 22, '#ffb0c0');
  porch(v, 20, 31, DOORS[0], true); for (const x of [8, 31]) { ball(v, x, 4, 29, 4, 3, 4.5, WHITE); }
  for (let k = 0; k < 14; k++) ball(v, 36 - Math.max(0, k - 8) * 1.1, 4, 10 + k * 1.7, 2.4, 2.4, 2.4, k > 10 ? WHITE : k % 3 ? 'A1' : 'A.84');
  portholes(v, [['r', 9, 9], ['l', 9, 9], ['b', 9, 9], ['b', 18, 9], ['b', 26, 9]]); path(v, 17, 34); flowers(v, 2, 13, 36, 38);
  v.naps = [[-9, 24.2, -6, 0.8]];
  return v;
}
function cakeHouse() {
  const v = lot(66), cz = 16, tier = (y0: number, y1: number, r: number, c: Colour) => { tube(v, 19.5, cz, y0, y1, r, (x, y, z) => (y > y1 - 4 - 2.4 * Math.sin(Math.atan2(z - cz, x - 19.5) * Math.round(r * 0.7)) ? WHITE : y === y0 + 1 ? '#ffd3de' : c)); };
  tier(2, 17, 15.4, 'A1'); tier(18, 31, 11.2, 'B1'); tier(32, 44, 7.2, 'A1');
  for (const [y, r, n] of [[18.5, 13.4, 14], [32.5, 9.2, 10]]) for (let k = 0; k < n; k++) ball(v, 19.5 + Math.cos(k / n * 6.283) * r, y, cz + Math.sin(k / n * 6.283) * r, 1.3, 1.3, 1.3, k % 2 ? '#ff7f8e' : WHITE);
  ear(v, 15, 44, 19, 3, WHITE); ear(v, 24, 44, 19, 3, WHITE); ball(v, 19.5, 47, 15, 3.4, 3.6, 3.4, (x, y, z) => ((x + y + z) % 4 ? '#ff7f8e' : '#ffe9a8')); v.box(18, 50, 14, 21, 50, 17, LEAF[0]);
  porch(v, 24, 32, DOORS[3], true); portholes(v, [['r', 8, 6], ['r', 19, 6], ['l', 8, 6], ['l', 19, 6], ['b', 10, 6], ['b', 23, 6], ['f', 12, 21], ['f', 22, 21], ['r', 13, 21], ['l', 13, 21], ['b', 17, 21], ['f', 17, 35], ['r', 13, 35], ['l', 13, 35]]);
  path(v, 17, 35); flowers(v, 2, 11, 33, 37); flowers(v, 27, 37, 33, 37, 5); for (const x of [3, 35]) { v.box(x, 2, 30, x + 1, 9, 31, x < 9 ? '#ffb4cb' : '#8fd0ee').set(x, 10, 30, '*#ffe08a'); v.set(x + 1, 10, 31, '*#ffe08a'); }
  return v;
}
function castle() {
  const v = lot(72);
  walls(v, 7, 32, 6, 21, 2, 25); for (let x = 7; x <= 32; x++) if (x % 4 < 2) for (const z of [6, 21]) v.box(x, 26, z, x, 28, z, 'A1'); for (let z = 6; z <= 21; z++) if (z % 4 < 2) for (const x of [7, 32]) v.box(x, 26, z, x, 28, z, 'A1');
  walls(v, 13, 26, 7, 16, 26, 38); hip(v, 13, 26, 7, 16, 39, 6); ear(v, 16, 41, 16, 3); ear(v, 23, 41, 16, 3); win(v, 'f', 17, 30, 16, { round: true, w: 6 });
  for (const [x, z] of [[7, 7], [32, 7], [7, 21], [32, 21]]) {
    tube(v, x, z, 2, 35, 5, (a, y) => (y < 4 ? STONE : y % 4 === 1 ? 'A.94' : 'A1')); tube(v, x, z, 34, 36, 5.9, WHITE); tube(v, x, z, 37, 50, (y) => 6.4 * (1 - (y - 37) / 14), (a, y) => tiles(y));
    v.box(x, 50, z, x, 57, z, WHITE).box(x + 1, 54, z, x + 5, 57, z, '#ff9fb8').set(x + 5, 55, z, null);
  }
  door(v, 17, 21, DOORS[0]); v.box(14, 2, 22, 15, 14, 23, WHITE).box(24, 2, 22, 25, 14, 23, WHITE).box(14, 14, 22, 25, 15, 24, 'B1'); paint(v, 'f', 21, 17, 18, HEART, '#ef6f8f', 1);
  portholes(v, [['f', 6, 23], ['f', 31, 23], ['f', 6, 11], ['f', 31, 11], ['r', 20, 23], ['l', 20, 23], ['r', 6, 23], ['l', 6, 23]], 3); for (const y of [7, 18]) { win(v, 'r', 12, y, 32, { w: 4 }); win(v, 'l', 12, y, 7, { w: 4 }); win(v, 'b', 13, y, 6); win(v, 'b', 22, y, 6); }
  path(v, 17, 25); for (const x of [13, 26]) bush(v, x, 32, 2.6); flowers(v, 2, 9, 31, 37); flowers(v, 30, 37, 31, 37, 6);
  v.naps = [[-7, 24, -1, 0.5]];
  return v;
}
function lighthouse() {
  const v = lot(96), cx = 28, cz = 13;
  tube(v, cx, cz, 2, 58, (y) => 9 - y * 0.05, (x, y) => (y < 4 ? STONE : Math.floor((y - 4) / 9) % 2 ? 'B1' : WHITE)); tube(v, cx, cz, 59, 60, 9, WHITE); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; v.box(Math.round(cx + Math.cos(a) * 8.4), 61, Math.round(cz + Math.sin(a) * 8.4), Math.round(cx + Math.cos(a) * 8.4), 63, Math.round(cz + Math.sin(a) * 8.4), WHITE); }
  tube(v, cx, cz, 61, 69, 5, (x) => (x === 28 ? WHITE : '*#fff0c0')); tube(v, cx, cz, 70, 71, 6.6, 'B1'); tube(v, cx, cz, 72, 79, (y) => 6 - (y - 72) * 0.75, (x, y) => tiles(y)); ear(v, 24, 72, 17, 2); ear(v, 32, 72, 17, 2);
  walls(v, 4, 22, 8, 23, 2, 15); gableX(v, 4, 22, 8, 23, 16); ear(v, 8, 20, 21, 4); ear(v, 18, 20, 21, 4); door(v, 7, 23, DOORS[1]); win(v, 'f', 16, 6, 23, { w: 4, cat: true }); win(v, 'l', 12, 6, 4, { w: 6 }); win(v, 'b', 9, 6, 8);
  portholes(v, [['f', 26, 26], ['f', 26, 44], ['r', 11, 17], ['r', 11, 35], ['l', 11, 35], ['b', 26, 26], ['b', 26, 44], ['f', 26, 8]]);
  path(v, 7, 26); fence(v, 6, 13); for (const [x, z, r] of [[33, 29, 3.4], [28, 32, 2.4], [36, 34, 2.4]]) ball(v, x, 2, z, r, r, r, ['#c4b9c8', '#d3c9d6', '#e2dae4']); flowers(v, 16, 24, 30, 35);
  v.box(21, 5, 26, 22, 6, 27, '#ff8a80').box(20, 2, 26, 23, 4, 27, WHITE);
  return v;
}

// ---- more flats -----------------------------------------------------------------------------
function row(v: Vox, x0: number, x1: number, z0: number, z1: number, y: number, { step = 9, h = 5, round = false, front = true } = {}) {      // one floor's windows, all the way round
  for (let x = x0 + 3; x + 5 < x1; x += step) { if (front) win(v, 'f', x, y, z1, { round, h, cat: hash(x, y, 3) < 0.3 }); win(v, 'b', x, y, z0, { round, h }); }
  for (let z = z0 + 3; z + 5 < z1; z += step) { win(v, 'r', z, y, x1, { round, h, cat: hash(z, y, 4) < 0.2 }); win(v, 'l', z, y, x0, { round, h }); }
}
function boxStack() {                          // ten flats, this way up
  const v = lot(112, 'paved'), C = ['#e6bd8c', '#dcae7a', '#efcb9e', '#e0b484'];
  [[4, 35, 5, 27, 2, 25], [7, 37, 4, 25, 26, 45], [3, 31, 6, 26, 46, 66], [9, 33, 5, 24, 67, 85]].forEach(([x0, x1, z0, z1, y0, y1], k) => {
    v.box(x0, y0, z0, x1, y1, z1, C[k]).box(x0, y1, z0, x1, y1, z1, '#d0a06c').box(x0, y0, z1, x1, y0, z1, '#d0a06c'); const m = (x0 + x1) >> 1; v.box(x0, y1, (z0 + z1 >> 1) - 1, x1, y1, (z0 + z1 >> 1) + 2, '#f8e6c4').box(x0, y1 - 6, (z0 + z1 >> 1) - 1, x0, y1, (z0 + z1 >> 1) + 2, '#f8e6c4').box(x1, y1 - 6, (z0 + z1 >> 1) - 1, x1, y1, (z0 + z1 >> 1) + 2, '#f8e6c4');
    row(v, x0, x1, z0, z1, y0 + (k ? 5 : 15)); if (k) paint(v, 'f', z1, m - 3, y1 - 6, k === 2 ? HEART : PAW, k === 2 ? '#ef6f8f' : '#b98452');
  });
  v.box(10, 82, 6, 32, 85, 23, null).box(10, 81, 6, 32, 81, 23, '#c4935f'); for (let i = 0; i < 7; i++) { v.box(9, 85 - (i >> 1), 25 + i, 33, 85 - (i >> 1), 25 + i, '#d8a974'); v.box(34 + Math.min(i, 5), 85 + (i >> 1), 5, 34 + Math.min(i, 5), 85 + (i >> 1), 24, '#d8a974'); v.box(9, 86 + i, 4, 33, 86 + i, 4, '#d8a974'); }
  ear(v, 13, 93, 5, 4, '#d8a974'); ear(v, 29, 93, 5, 4, '#d8a974'); cushion(v, 16, 10, '#ff9fb8', 82, 9); door(v, 17, 27, DOORS[1]); win(v, 'f', 7, 6, 27, { box: true }); win(v, 'f', 28, 6, 27, { box: true });
  path(v, 17, 30); for (const x of [4, 35]) bush(v, x, 34, 3); flowers(v, 8, 14, 32, 35); v.box(26, 2, 31, 31, 6, 35, '#e6bd8c').box(26, 6, 33, 31, 6, 33, '#f8e6c4');
  v.naps = [[1, 82, -5, 0.6], [14, 44, 2, 0.8]];
  return v;
}
function tinStack() {
  const v = lot(118, 'paved'), cz = 17;
  for (let k = 0; k < 4; k++) { const y0 = 2 + k * 22, c = ['A', 'B'][k % 2]; tube(v, 19.5, cz, y0, y0 + 21, 14.6, (x, y) => { const q = y - y0; return q < 2 || q > 19 ? '#c9ccd8' : q === 2 || q === 19 ? '#e6e8f0' : q === 5 || q === 16 ? WHITE : `${c}1`; }); tube(v, 19.5, cz, y0 + 21, y0 + 21, 13, '#e6e8f0'); }
  for (let k = 0; k < 4; k++) { const y = 10 + k * 22; portholes(v, [...(k ? [['f', 8, y], ['f', 26, y]] as [Side, number, number][] : []), ['r', 9, y], ['r', 20, y], ['l', 9, y], ['l', 20, y], ['b', 9, y], ['b', 25, y]]); if (k) stamp(FISH, (i, j) => decal(v, 'f', 15 + i, y + j, WHITE)); }
  ear(v, 10, 90, 22, 5, '#c9ccd8'); ear(v, 29, 90, 22, 5, '#c9ccd8'); for (let y = 90; y < 104; y++) for (let x = 12; x < 28; x++) { const r = Math.hypot(x - 19.5, y - 96); if (r > 4 && r < 6.6) v.box(x, y, 14, x, y, 15, '#a9adbf'); }
  porch(v, 24, 33, DOORS[2], true); path(v, 17, 36); for (const x of [4, 35]) tree(v, x, 35, { r: 3.4, trunk: 4 });
  v.naps = [[-6, 89, 4, 0.5]];
  return v;
}
function pagoda() {
  const v = lot(112, 'paved');
  for (let f = 0; f < 5; f++) {
    const i = f * 2, y = 2 + f * 16; walls(v, 6 + i, 33 - i, 6 + i, 27 - i, y, y + 11, f % 2 ? 'A' : 'A');
    v.box(2 + i, y + 12, 2 + i, 37 - i, y + 12, 31 - i, 'B1').box(4 + i, y + 13, 4 + i, 35 - i, y + 13, 29 - i, 'B.9').box(6 + i, y + 14, 6 + i, 33 - i, y + 14, 27 - i, 'B1'); for (const x of [2 + i, 36 - i]) for (const z of [2 + i, 30 - i]) v.box(x, y + 13, z, x + 1, y + 14, z + 1, '#ffd866');
    ear(v, 8 + i, y + 13, 30 - i, 3); ear(v, 31 - i, y + 13, 30 - i, 3); for (const x of [6 + i, 33 - i]) v.box(x, y, 27 - i, x, y + 11, 27 - i, '#ef6f8f'); v.box(19, y + 9, 31 - i, 20, y + 11, 31 - i, '*#ffb870');
    if (f) row(v, 6 + i, 33 - i, 6 + i, 27 - i, y + 4, { round: true }); else for (const z of [9, 18]) { win(v, 'r', z, 6, 33, { round: true, h: 5 }); win(v, 'l', z, 6, 6, { round: true, h: 5 }); }
  }
  v.box(16, 81, 14, 23, 82, 19, '#ffd866').box(18, 83, 15, 21, 85, 18, '#ffd866').box(19, 86, 16, 20, 94, 17, '#ffd866'); ball(v, 19.5, 90, 16.5, 2.4, 2, 2.4, '#ffd866'); door(v, 17, 27, DOORS[0]); win(v, 'f', 8, 6, 27, { box: true }); win(v, 'f', 27, 6, 27, { box: true });
  path(v, 17, 30); tree(v, 4, 34, { r: 4, c: BLOSSOM }); tree(v, 34, 34, { r: 4, c: BLOSSOM }); flowers(v, 9, 14, 35, 37);
  return v;
}
function mansion() {
  const v = lot(104, 'paved');
  walls(v, 3, 36, 5, 26, 2, 70); for (const y of [15, 28, 41, 54]) v.box(2, y, 4, 37, y + 1, 27, WHITE);
  for (const y of [19, 32, 45]) { row(v, 3, 36, 5, 26, y, { step: 11, h: 6 }); for (const x of [6, 28]) { v.box(x - 2, y - 3, 27, x + 6, y - 3, 30, WHITE).box(x - 2, y - 2, 30, x + 6, y, 30, '#b7a4c9'); for (const a of [x - 1, x + 1, x + 3, x + 5]) v.box(a, y - 2, 30, a, y, 30, WHITE); } }
  for (const x of [7, 27]) { win(v, 'f', x, 58, 26, { w: 6, h: 8, round: true }); v.box(x + 2, 59, 26, x + 3, 64, 26, DARK); } nose(v, 18, 59, 27, '#f77f9c'); whiskers(v, 27, 6, 33, 56); row(v, 3, 36, 5, 26, 60, { step: 11, front: false });
  hip(v, 3, 36, 5, 26, 71, 9); v.box(12, 80, 13, 27, 81, 18, 'B.9'); ear(v, 10, 72, 27, 7); ear(v, 29, 72, 27, 7); door(v, 17, 26, DOORS[3]); v.box(14, 13, 27, 25, 14, 31, 'B1'); win(v, 'f', 6, 6, 26, { box: true }); win(v, 'f', 28, 6, 26, { box: true });
  path(v, 17, 29); for (const x of [4, 34]) { v.box(x - 1, 2, 33, x + 2, 4, 36, WHITE); bush(v, x, 34, 2.4); ball(v, x + 0.5, 8, 34.5, 2.6, 3.4, 2.6, LEAF); } flowers(v, 8, 14, 34, 36);
  v.naps = [[0, 80, -4, 0.3]];
  return v;
}

// ---- more towers ----------------------------------------------------------------------------
function skyTower() {
  const v = lot(168, 'paved'), side = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) => {
    v.box(x0, y0, z0, x1, y1, z1, 'A1'); for (let y = y0 + 3; y + 6 < y1; y += 9) {
      for (let x = x0 + 2; x + 4 <= x1; x += 6) for (const z of [z0, z1]) v.box(x, y, z, x + 3, y + 5, z, v.pane(GLASS)); for (let z = z0 + 2; z + 4 <= z1; z += 6) for (const x of [x0, x1]) v.box(x, y, z, x, y + 5, z + 3, v.pane(GLASS));
      v.box(x0, y + 7, z0, x1, y + 7, z1, 'A.92');
    }
  };
  side(6, 33, 6, 27, 14, 72); side(9, 30, 8, 25, 73, 110); walls(v, 5, 34, 5, 28, 2, 13, 'B'); v.box(5, 72, 5, 34, 73, 28, WHITE).box(8, 110, 7, 31, 111, 26, WHITE);
  v.box(9, 112, 8, 30, 132, 25, 'B1'); for (const x of [12, 23]) v.box(x, 119, 25, x + 4, 127, 25, v.pane('#ffe9a8')).box(x + 1, 119, 25, x + 2, 125, 25, DARK); nose(v, 18, 116, 26); whiskers(v, 26, 11, 28, 115); for (const x of [10, 27]) v.box(x, 115, 25, x + 2, 116, 25, '#ffb9c8');
  ear(v, 13, 133, 24, 5); ear(v, 26, 133, 24, 5); v.box(19, 133, 15, 20, 146, 16, WHITE).box(18, 147, 14, 21, 149, 17, '*#ff9fb8'); door(v, 17, 28, DOORS[1]); v.box(14, 13, 29, 25, 14, 33, WHITE); win(v, 'f', 7, 6, 28); win(v, 'f', 28, 6, 28);
  path(v, 17, 31); for (const x of [5, 34]) tree(v, x, 34, { r: 3.6, trunk: 4, ears: true }); v.naps = [[-12, 73, 6, 0.7], [11, 73, 8, 0.2]];
  return v;
}
function bookTower() {
  const v = lot(164, 'paved'), C = ['#ef6f8f', '#6fb6d6', '#ffd866', '#74c2a4', '#a98bd6', '#f3a65e', '#8b9be0', '#ff9fb8', '#5fb0b8'];
  for (let k = 0; k < 9; k++) {
    const y = 2 + k * 14, dx = k ? Math.round(hash(k, 5) * 5 - 2) : 0, dz = k ? Math.round(hash(k, 6) * 3 - 2) : 0, x0 = 5 + dx, x1 = 34 + dx, z0 = 6 + dz, z1 = 27 + dz, c = C[k];
    v.box(x0, y, z0, x1, y + 13, z1, c).box(x0 + 2, y + 2, z0, x1, y + 11, z0 + 1, '#fff6e6').box(x1 - 1, y + 2, z0, x1, y + 11, z1 - 2, '#fff6e6'); for (const q of [4, 7, 10]) v.box(x1, y + q, z0, x1, y + q, z1 - 2, '#efe0cc').box(x0 + 2, y + q, z0, x1, y + q, z0, '#efe0cc');
    v.box(x0, y + 3, z1, x0 + 1, y + 10, z1, WHITE).box(x1 - 1, y + 3, z1, x1, y + 10, z1, WHITE); if (k) for (const x of [x0 + 4, x0 + 12, x0 + 21]) win(v, 'f', x, y + 4, z1, { h: 6, cat: hash(x, k) < 0.3 }); for (const z of [z0 + 4, z0 + 12]) { win(v, 'l', z, y + 4, x0, { h: 6 }); win(v, 'r', z, y + 4, x1, { h: 5 }); }
  }
  v.box(28, 100, 28, 31, 128, 28, '#ef6f8f').box(29, 98, 28, 30, 100, 28, '#ef6f8f'); sittingCat(v, 19.5, 128, 15, 1.15, '#f5b870', '#fff0dc'); for (const a of [17, 22]) for (const y of [145, 146]) decal(v, 'f', a, y, DARK); for (const a of [19, 20]) decal(v, 'f', a, 143, '#f77f9c');
  door(v, 17, 27, DOORS[3]); win(v, 'f', 7, 6, 27, { h: 5, box: true }); win(v, 'f', 27, 6, 27, { h: 5, box: true }); path(v, 17, 30); for (const x of [4, 35]) bush(v, x, 34, 3); flowers(v, 8, 14, 33, 36); flowers(v, 25, 31, 33, 36, 3);
  return v;
}
function rocketTower() {
  const v = lot(168, 'paved'), cz = 16, R = (y: number) => 11 + 2 * Math.sin((y - 8) / 96 * Math.PI);
  tube(v, 19.5, cz, 2, 9, (y) => 9 + (9 - y) * 0.35, '#8a7fa8'); tube(v, 19.5, cz, 8, 104, R, (x, y) => (y < 14 || (y > 58 && y < 64) || y > 99 ? 'B1' : y % 13 === 0 ? '#efe4ee' : WHITE)); tube(v, 19.5, cz, 105, 132, (y) => 11 * Math.sqrt(Math.max(0, 1 - ((y - 105) / 28) ** 1.6)), (x, y) => (y > 128 ? '#ffd866' : 'B1'));
  for (let i = 0; i < 26; i++) { const o = Math.round(18 - i * 0.6), y = 2 + i; v.box(19 - o, y, 15, 9, y, 17, 'B.92').box(30, y, 15, 20 + o, y, 17, 'B.92'); } ear(v, 11, 104, 21, 5); ear(v, 28, 104, 21, 5);
  for (let y = 18; y < 80; y += 13) if (y !== 57) portholes(v, [['f', 8, y], ['f', 17, y], ['f', 26, y], ['r', 8, y], ['r', 19, y], ['l', 8, y], ['l', 19, y], ['b', 9, y], ['b', 17, y], ['b', 25, y]]);
  portholes(v, [['f', 10, 86], ['f', 23, 86]], 6); for (const x of [12, 25]) for (let y = 86; y < 91; y++) for (const a of [0, 1]) decal(v, 'f', x + a, y, DARK); for (const a of [18, 19, 20, 21]) decal(v, 'f', a, 84, '#f77f9c'); for (const a of [19, 20]) decal(v, 'f', a, 83, '#f77f9c'); for (const a of [10, 11, 28, 29]) decal(v, 'f', a, 82, '#ffb0c0');
  porch(v, 22, 32, DOORS[0], true); path(v, 17, 35); for (const x of [4, 35]) bush(v, x, 34, 3);
  return v;
}

export const BUILD: Record<HomeName, () => Vox> = { cottage, catHouse, boxHouse, milkHouse, mushroomHouse, teapotHouse, strawberryHouse, tinHouse, basketHouse, birdHouse, familyHouse, villa, townhouse, yarnHouse, treeHouse, loafHouse, cakeHouse, castle, lighthouse, catTree, boxStack, tinStack, pagoda, mansion, catTower, skyTower, bookTower, rocketTower };
