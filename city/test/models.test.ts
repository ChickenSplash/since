// Proportions: every door, lane and pavement has to fit the cats and cars that use it.
import assert from 'node:assert/strict';
import { MODELS, SIZE, model, way, places } from '../src/models/models.ts';
import { HOMES, SHOPS, PARKS, LANDMARKS } from '../src/city/city.ts';
import type { ModelName } from '../src/models/models.ts';

const NAMES = Object.keys(MODELS) as ModelName[], SIGHTS = Object.values(LANDMARKS) as ModelName[];

const box = (n: ModelName) => { const b = model(n).geometry.boundingBox!; return { w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z }; };
const t = performance.now(), cat = box('cat-ginger-plain'), car = box('car'), sizes: [ModelName, number][] = [], rough: string[] = [];
for (const n of NAMES) sizes.push([n, model(n).geometry.index!.count / 3]);
console.log('all built in', Math.round(performance.now() - t), 'ms; cat', cat, 'car', car, 'bus', box('bus'));

assert.ok(cat.h <= SIZE.door && cat.h >= SIZE.door * 0.7, 'a cat fits its door without rattling in it');
assert.ok(cat.w < SIZE.doorWidth);
assert.ok(SIZE.lane / car.w > 1.4 && SIZE.lane / car.w < 1.9, 'a car leaves over a third of its lane free');
assert.ok(box('bus').w < SIZE.lane * 0.85);
assert.ok(car.w > cat.w * 1.4 && car.d > cat.h * 1.8, 'a cat fits in a car');
assert.ok(SIZE.pavement > cat.w * 1.6);
for (const n of Object.values(HOMES).flat()) {
  assert.ok(model(n).height > SIZE.storey * 1.5, `${n} is a storey and a roof at least`);
  assert.ok(model(n).entry, `${n} has a door`);
}
// Nobody has to walk through a wall or a pond to reach a door or a spot.
for (const n of [...Object.values(HOMES).flat(), ...SHOPS, ...PARKS, ...SIGHTS]) for (const type of ['door', 'spot', 'nap'] as const) {
  for (let k = 0; k < (type === 'door' ? (model(n).entry && !SIGHTS.includes(n) ? 1 : 0) : places(n, type)); k++) {
    const w = way(n, type, k), S = model(n).size;
    assert.ok(w.path.length > 1);
    for (let i = type === 'spot' ? 1 : 2; i < w.path.length; i++) {
      const [ax, az] = w.path[i - 1], [bx, bz] = w.path[i];
      for (let q = 0; q <= 8; q++) { const x = Math.min(S - 1, Math.floor(ax + (bx - ax) * q / 8 + S / 2)), z = Math.min(S - 1, Math.floor(az + (bz - az) * q / 8 + S / 2)); if (model(n).tread![z * S + x] >= 60) { rough.push(`${n} ${type}${k}`); q = 9; i = 99; } }
    }
  }
}
assert.deepEqual(rough, [], 'ways through walls');
for (const n of [...SHOPS, ...PARKS, ...Object.values(LANDMARKS)]) assert.ok(MODELS[n]);
console.log(sizes.filter(([n]) => !/^(cat-|loaf|road)/.test(n) || /ginger|road15/.test(n)).map((s) => s.join(' ')).join(', '));

// The coarser levels, for far away, are lighter and still fill the same space.
for (const n of NAMES) { const m = model(n); if (m.plain) continue; const a = m.lod(0);
  for (const k of [1, 2]) { const b = m.lod(k), near = m.scale * 2 ** k * 1.01; assert.ok(b.index!.count > 0 && b.index!.count < a.index!.count, `${n} is lighter at level ${k}`);
    for (const e of ['min', 'max'] as const) for (const c of ['x', 'y', 'z'] as const) assert.ok(Math.abs(a.boundingBox![e][c] - b.boundingBox![e][c]) <= near, `${n} keeps its size at level ${k}`); } }
console.log('ok, levels');
