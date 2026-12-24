// Runs whole days of cat life and watches for anything that would look wrong.
import assert from 'node:assert/strict';
import { TILE, city, cityWithSites, roads } from '../src/city/city.ts';
import { Town, GROUND } from '../src/city/town.ts';
import type { Driven } from '../src/city/town.ts';

const DT = 1 / 30;
for (const [day, seconds] of [[1, 240], [12, 240], [157, 480], [1000, 240]]) {
  const town = new Town(7), c = cityWithSites(day), road = roads(c.blocks), RATE = 24 / seconds;
  let hour = 9; town.open(c, hour);
  let began = performance.now(), crashes = 0, onRoad = 0, jumps = 0, stuck = 0, least = 1, most = 0, asleep: number | null = null; const held = new Map<Driven, { s: string; t: number }>(), been = new Set<number>(), seen: Record<string, number> = { car: 0, nap: 0, spot: 0, shop: 0, friend: 0 };
  for (let t = 0; t < seconds; t += DT) {
    const was = town.cats.map((k) => [k.x, k.z, k.inside, k.at, k.car?.edge] as const);
    hour = (hour + DT * RATE) % 24; town.tick(DT, hour);
    town.cats.forEach((k, i) => {
      const [x, z, inside, at, edge] = was[i], step = Math.hypot(k.x - x, k.z - z);
      assert.ok(Number.isFinite(k.x + k.y + k.z + k.r), `resident ${k.id} is nowhere`);
      if (step > 3 && !inside && !k.inside && !k.at && !at && !!edge === !!k.car?.edge) jumps++;
      if (k.at) { been.add(k.at.lot.id); if (k.at.type !== 'door') seen[k.at.type]++; else if (k.at.lot.kind === 'shop') seen.shop++; else if (k.at.lot.id !== k.home) seen.friend++; }
      // On foot in the road only where there is a zebra crossing.
      if (!k.at && !k.car?.edge && !k.inside) { const tx = Math.floor(k.x / TILE) + 1, tz = Math.floor(k.z / TILE) + 1, lx = k.x - (tx - 1) * TILE, lz = k.z - (tz - 1) * TILE; if (road.has(`${tx},${tz}`) && lx > 8.5 && lx < 31.5 && lz > 8.5 && lz < 31.5) onRoad++; if (k.y === GROUND) assert.ok(k.path![k.leg].cross!.cats > 0); }
    });
    for (const a of town.cars) {
      seen.car++;
      // Sampled along each car, so a queue nose to tail counts as clear and a touch does not.
      if (Math.round(t / DT) % 5 === 0) for (const b of town.cars) if (a.cat.id < b.cat.id && Math.hypot(a.cat.x - b.cat.x, a.cat.z - b.cat.z) < a.half + b.half) {
        const dots = (o: Driven) => [-1, -0.5, 0, 0.5, 1].map((q) => [o.cat.x + Math.sin(o.cat.r) * q * (o.half - 2.5), o.cat.z + Math.cos(o.cat.r) * q * (o.half - 2.5)]);
        if (dots(a).some(([x, z]) => dots(b).some(([p, q]) => Math.hypot(x - p, z - q) < 5))) crashes++;
      }
      const s = `${a.edge.k}:${a.s.toFixed(1)}`, h = held.get(a); if (h?.s === s) { if (t - h!.t > 60) stuck++; } else held.set(a, { s, t });
    }
    const n = town.count(), home = n.home / day; if (hour > 2 && hour < 4) { const day = town.cats.filter((k) => !town.awake(k)); asleep = day.length ? day.filter((k) => k.at?.lot.id === k.home).length / day.length : 1; } if (hour > 10 && hour < 16) { least = Math.min(least, home); most = Math.max(most, n.walking + n.driving); }
  }
  console.log(`day ${day}: ${((performance.now() - began) / (seconds / DT)).toFixed(3)} ms a step, at 3am ${Math.round(asleep! * 100)}% of those who should be are home, by day as few as ${Math.round(least * 100)}%, up to ${most} on the move, ${been.size} buildings visited`, JSON.stringify(town.count()), { crashes, onRoad, jumps, stuck });
  assert.equal(crashes, 0); assert.equal(onRoad, 0); assert.equal(jumps, 0); assert.equal(stuck, 0);
  assert.ok(asleep! > 0.9, 'home at night');
  if (day > 100) for (const k in seen) assert.ok(seen[k] > 0, `nobody ever: ${k}`);
  for (const x of town.crossings.values()) assert.ok(x.cats >= 0 && x.cars >= 0);
}
// A new day leaves everyone where they were.
const town = new Town(3); town.open(city(50), 12); for (let k = 0; k < 600; k++) town.tick(DT, 12);
const before = town.cats.map((k) => [k.x, k.z]); town.open(city(51), 12); assert.deepEqual(town.cats.slice(0, 50).map((k) => [k.x, k.z]), before); assert.equal(town.cats.length, 51);
for (let k = 0; k < 600; k++) town.tick(DT, 12);
console.log('ok');
