import assert from 'node:assert/strict';
import { TILE, at, city, cityWithSites, roads } from '../src/city/city.ts';

const LAST = 3651;
const strip = (l: object) => JSON.stringify({ ...l, people: undefined });
const full = city(LAST);

// Each day only adds: every earlier city is the start of the last one.
for (const n of [1, 2, 3, 5, 20, 99, 100, 101, 157, 250, 364, 365, 366, 900, 999, 1000, 2000]) {
  const c = city(n);
  c.lots.forEach((l, i) => {
    assert.equal(strip(l), strip(full.lots[i]), `lot ${i} moved after day ${n}`);
    if (l.people) assert.deepEqual(l.people, full.lots[i].people!.filter((p) => p <= n));
  });
  assert.equal(c.residents.length, n);
  assert.equal(c.lots.reduce((s, l) => s + (l.people?.length ?? 0), 0), n, `everyone housed once on day ${n}`);
}

// Nobody shares a bed, no two buildings share a lot, and nothing stands on a road.
const road = roads(full.blocks), used = new Set();
for (const l of full.lots) {
  if (l.beds) assert.ok(l.people.length >= 1 && l.people.length <= l.beds);
  for (let x = 0; x < l.size; x++) for (let z = 0; z < l.size; z++) {
    const key = `${l.tx + x},${l.tz + z}`;
    assert.ok(!used.has(key), `two buildings on ${key}`);
    assert.ok(!road.has(key), `building on the road at ${key}`);
    used.add(key);
  }
}
// The roads are one network.
const todo = [road.keys().next().value], got = new Set(todo);
while (todo.length) {
  const [x, z] = todo.pop()!.split(',').map(Number);
  for (const k of [`${x + 1},${z}`, `${x - 1},${z}`, `${x},${z + 1}`, `${x},${z - 1}`]) if (road.has(k) && !got.has(k)) { got.add(k); todo.push(k); }
}
assert.equal(got.size, road.size);

// The camera's tile lookup (cityview.ts roofAt) is the inverse of at().
for (const t of [-7, 0, 1, 12]) for (const d of [-TILE / 2, 0, TILE / 2 - 1]) assert.equal(Math.floor((at(t) + d) / TILE) + 1, t);

for (const n of [1, 157, 365]) assert.equal(cityWithSites(n).lots.filter((l) => !l.site).length, city(n).lots.length);
const t = performance.now(); city(LAST);
const by = (n: number) => { const c: Record<string, number> = {}; for (const l of city(n).lots) c[l.type ?? l.kind] = (c[l.type ?? l.kind] ?? 0) + 1; return JSON.stringify(c); };
for (const n of [1, 30, 157, 365, 1000, 3650]) console.log(n, by(n), city(n).blocks.length, 'blocks');
console.log('ok, day', LAST, 'worked out in', (performance.now() - t).toFixed(0), 'ms');
