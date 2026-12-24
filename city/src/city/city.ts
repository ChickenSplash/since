// The city as a function of the day, with nothing drawn here.
//
// city(n) replays days 1 to n from a fixed seed, so everyone gets the same city and day n + 1 only
// ever adds to day n: no building moves, and nobody changes home. test/city.test.ts holds it to that.

import type { ModelName } from '../models/models.ts';
import type { Item } from '../draw/batches.ts';

export const TILE = 40;                       // world units in one lot or one piece of road
const SEED = 20260719;

// One building or park. The picture adds where it drew it (`at`) and how high that is.
interface AnyLot {
  id: number; day: number; model: ModelName; turn: number; size: number; tx: number; tz: number; block: number;
  wall: string; roof: string; seed: number; site?: boolean; at?: Item; height?: number;
}
export type HomeType = 'small' | 'big' | 'flats' | 'tower';
export interface Home extends AnyLot { kind: 'home'; type: HomeType; people: number[]; beds: number }
export interface Place extends AnyLot { kind: 'shop' | 'park' | 'landmark'; type?: undefined; people?: undefined; beds?: undefined }
export type Lot = Home | Place;
// Lots tx, tz are tiles; i, j count blocks from the fountain's.
export interface Block { id: number; day: number; i: number; j: number; x: number; z: number; w: number; d: number }
export interface FreeLot { tx: number; tz: number; block: number; end: number; row: number }
export interface Resident { id: number; home: number; block: number }
export interface City { days: number; blocks: Block[]; lots: Lot[]; residents: Resident[]; free: FreeLot[] }

// How many each home sleeps.
export const BEDS = {
  boxHouse: 1, tinHouse: 1, basketHouse: 1, strawberryHouse: 1, cottage: 2, catHouse: 2, mushroomHouse: 2, teapotHouse: 2,
  birdHouse: 3, milkHouse: 3, lighthouse: 3, yarnHouse: 3, townhouse: 4, treeHouse: 4, cakeHouse: 4, villa: 4, familyHouse: 5, loafHouse: 5, castle: 5,
  catTree: 10, boxStack: 10, tinStack: 10, pagoda: 10, mansion: 10, catTower: 20, skyTower: 20, bookTower: 20, rocketTower: 20,
};
export type HomeName = keyof typeof BEDS;
const sleeping = (least: number, most: number) => (Object.keys(BEDS) as HomeName[]).filter((m) => BEDS[m] >= least && BEDS[m] <= most);
export const HOMES: Record<HomeType, HomeName[]> = { small: sleeping(1, 2), big: sleeping(3, 5), flats: sleeping(10, 10), tower: sleeping(20, 20) };
export const SHOPS = ['cafe', 'fishmonger', 'bakery', 'yarnShop', 'doughnuts', 'milkBar', 'toyShop', 'bookshop', 'sushiBar', 'florist', 'pizzeria', 'recordShop', 'iceCream', 'hatShop'] as const;
export const PARKS = ['pawPond', 'playground', 'napGarden', 'topiary', 'bandstand', 'vegPatch', 'picnic', 'beach'] as const;
// Whole-block landmarks and the day each one opens.
export type LandmarkName = 'fountain' | 'clockTower' | 'carousel' | 'ferrisWheel' | 'aquarium' | 'goldenCat';
export const LANDMARKS: Record<number, LandmarkName> = { 1: 'fountain', 100: 'clockTower', 200: 'carousel', 365: 'ferrisWheel', 500: 'aquarium', 1000: 'goldenCat' };

const WALLS = ['#fff3e2', '#ffdcd6', '#ffecb0', '#d3f0e0', '#d3e6fa', '#e9dbf8', '#ffd0b8', '#fdf8f3', '#ffd3e2', '#f3e2c8'];
const ROOFS = ['#f28ba8', '#e8736f', '#a98bd6', '#6fb6d6', '#f3a65e', '#74c2a4', '#d9789a', '#8b9be0', '#c98a68'];

export function hash(a: number, b = 0, c = 0) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 982451653) + SEED;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// Blocks are 2 lots deep and 2 to 4 wide, with a road all the way round each.
const colWidth = (i: number) => (i === 0 ? 2 : 2 + Math.floor(hash(i, 7) * 3));
const starts = new Map([[0, 0]]);
export function colStart(i: number): number {
  if (!starts.has(i)) starts.set(i, i > 0 ? colStart(i - 1) + colWidth(i - 1) + 1 : colStart(i + 1) - 1 - colWidth(i));
  return starts.get(i)!;
}
// World position of a tile's middle, with the fountain at 0, 0.
export const at = (t: number) => (t - 1) * TILE + TILE / 2;

function* blockOrder(): Generator<Omit<Block, 'id' | 'day'>, never> {
  const seen = new Set(['0,0']);
  const edge = [{ i: 0, j: 0, key: 0 }];
  while (true) {
    let best = 0;
    for (let k = 1; k < edge.length; k++) if (edge[k].key < edge[best].key) best = k;
    const [{ i, j }] = edge.splice(best, 1);
    yield { i, j, x: colStart(i), z: j * 3, w: colWidth(i), d: 2 };
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (seen.has(`${a},${b}`)) continue;
      seen.add(`${a},${b}`);
      const mx = colStart(a) + colWidth(a) / 2 - 1, mz = b * 3;
      edge.push({ i: a, j: b, key: Math.hypot(mx, mz) + hash(a, b, 3) * 4 });
    }
  }
}

export function city(days: number): City {
  const order = blockOrder();
  const blocks: Block[] = [], lots: Lot[] = [], homes: Home[] = [], residents: Resident[] = [];
  const where = new Map<ModelName, [number, number][]>();                    // every model used so far and where, so the same ones stand well apart
  const free: FreeLot[] = [];                            // empty lots in the blocks opened so far, oldest first
  let shops = 0, parks = 0;

  const openBlock = (day: number) => {
    const b = { ...order.next().value, id: blocks.length, day };
    blocks.push(b);
    return b;
  };
  const addLots = (b: Block, from: number) => {
    for (let x = from; x < b.w; x++) for (let z = 0; z < 2; z++) free.push({ tx: b.x + x, tz: b.z + z, block: b.id, end: x === 0 ? -1 : x === b.w - 1 ? 1 : 0, row: z });
  };
  // Of these models, the one whose nearest twin is furthest away, leaning towards the ones used least.
  const freshest = <M extends ModelName>(models: readonly M[], spot: FreeLot) => {
    const least = Math.min(...models.map((m) => where.get(m)?.length ?? 0));
    let best!: M, most = -Infinity;
    models.forEach((m, k) => {
      const all = where.get(m) ?? [], near = all.reduce((d, [x, z]) => Math.min(d, Math.hypot(x - spot.tx, z - spot.tz)), 14);
      const score = near - (all.length - least) * 1.5 + hash(lots.length, k, 33) * 3;
      if (score > most) { most = score; best = m; }
    });
    if (!where.has(best)) where.set(best, []);
    where.get(best)!.push([spot.tx, spot.tz]);
    return best;
  };
  const build = <L extends Lot = Place>(day: number, kind: L['kind'], models: readonly ModelName[], extra: Partial<Home> = {}) => {
    if (free.length < 3) addLots(openBlock(day), 0);
    const spot = free.splice(Math.floor(hash(lots.length, day, 11) * Math.min(free.length, 5)), 1)[0];
    const model = freshest(models, spot);
    // The front faces the road behind or in front, or now and then the side road at a corner.
    const side = spot.end && hash(spot.tx, spot.tz, 5) < 0.3;
    const turn = side ? (spot.end > 0 ? 1 : 3) : spot.row ? 0 : 2;
    const lot = {
      id: lots.length, day, kind, model, turn, size: 1, tx: spot.tx, tz: spot.tz, block: spot.block,
      wall: WALLS[Math.floor(hash(lots.length, 21) * WALLS.length)],
      roof: ROOFS[Math.floor(hash(lots.length, 22) * ROOFS.length)],
      seed: hash(lots.length, 23), ...extra,
    } as L;
    lots.push(lot);
    return lot;
  };

  for (let day = 1; day <= days; day++) {
    if (LANDMARKS[day]) {
      const b = openBlock(day);
      lots.push({ id: lots.length, day, kind: 'landmark', model: LANDMARKS[day], turn: 0, size: 2, tx: b.x, tz: b.z, block: b.id, wall: '#ffffff', roof: '#c8553d', seed: 0.5 });
      addLots(b, 2);
    }
    if (shops < Math.floor((day + 9) / 14)) { build(day, 'shop', SHOPS); shops++; }
    if (parks < Math.floor((day + 35) / 55)) { build(day, 'park', PARKS); parks++; }

    let open = homes.filter((h) => h.people.length < h.beds);
    const spare = open.reduce((n, h) => n + h.beds - h.people.length, 0);
    if (!spare || (spare < 12 && hash(day, 31) < 0.3)) {
      const r = hash(day, 32);
      const type = day === 1 ? 'small' : day > 900 && r < 0.12 ? 'tower' : day > 250 && r < 0.3 ? 'flats' : r < 0.56 ? 'small' : 'big';
      const home = build<Home>(day, 'home', HOMES[type], { type, people: [] });
      home.beds = BEDS[home.model as HomeName];
      homes.push(home);
      open = [home];
    }
    const home = open[Math.floor(hash(day, 34) * open.length)];
    home.people.push(day);
    residents.push({ id: day, home: home.id, block: home.block });
  }
  return { days, blocks, lots, residents, free };
}

// What the page shows: day n, with anything due to open tomorrow as a building site.
export function cityWithSites(days: number) {
  const next = city(days + 1);
  next.days = days;
  next.residents.pop();
  for (const lot of next.lots) {
    if (lot.people) lot.people = lot.people.filter((p) => p <= days);
    lot.site = lot.day > days;
  }
  return next;
}

// Every road tile round the open blocks, as "x,z" -> which sides join on (1 north, 2 east, 4 south, 8 west).
export function roads(blocks: Block[]) {
  const tiles = new Map<string, number>();
  for (const b of blocks) {
    for (let x = -1; x <= b.w; x++) for (const z of [-1, b.d]) tiles.set(`${b.x + x},${b.z + z}`, 0);
    for (let z = 0; z < b.d; z++) for (const x of [-1, b.w]) tiles.set(`${b.x + x},${b.z + z}`, 0);
  }
  for (const key of tiles.keys()) {
    const [x, z] = key.split(',').map(Number);
    tiles.set(key, (tiles.has(`${x},${z - 1}`) ? 1 : 0) | (tiles.has(`${x + 1},${z}`) ? 2 : 0)
      | (tiles.has(`${x},${z + 1}`) ? 4 : 0) | (tiles.has(`${x - 1},${z}`) ? 8 : 0));
  }
  return tiles;
}
