// Gets in everybody's way, and checks that cats step or leap aside and that traffic waits, honks and goes on after.
import assert from 'node:assert/strict';
import { cityWithSites } from '../src/city/city.ts';
import { layout } from '../src/city/layout.ts';
import { Ground } from '../src/city/ground.ts';
import { Town, GROUND, KERB } from '../src/city/town.ts';
import { boxesOf, depth, sweep, within, CAT } from '../src/city/boxes.ts';
import type { Body, Box } from '../src/city/boxes.ts';
import type { Placed, Walker } from '../src/city/town.ts';

// Somebody on foot, and somebody in a car.
const afoot = (x: number, y: number, z: number): Body => ({ x, y, z, driving: false, car: null }), aboard = (x: number, y: number, z: number, r: number): Body => ({ x, y, z, driving: true, car: { x, y, z, r } });

const DT = 1 / 20, day = 157, c = cityWithSites(day), ground = new Ground(layout(c));
const start = (seed: number) => { const t = new Town(seed); t.ground = ground; t.open(c, 12); for (let k = 0; k < 200; k++) t.tick(DT, 12); t.calls = []; return t; };
const touching = (cat: Walker, b: Box, room = CAT) => { const q = within(b, cat.x, cat.z, 1, 0, room); return !!q && q[0] < 0 && q[1] > 0; };

// The sums: apart, touching, turned, and on the move.
const box = (x: number, z: number, r = 0) => ({ x, z, r, half: 7, wide: 4 });
assert.equal(depth(box(0, 0), box(9, 0)), 0); assert.ok(Math.abs(depth(box(0, 0), box(7, 0)) - 1) < 1e-9); assert.ok(depth(box(0, 0), box(10, 0, Math.PI / 2)) > 0.9); assert.ok(Math.abs(sweep({ ...box(0, 0), vx: 0, vz: 20 }, 1).half - 17) < 1e-9);

// Somebody stands in front of a car for two minutes. It stops short, honks, the rest queue, and off they go afterwards.
{
  let stops = 0, honks = 0, crashes = 0, longest = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const t = start(seed), car = t.cars.find((k) => k.s > 10 && k.grow === 1 && k.edge.L - k.s > 50 && !k.done && !(k.route.length === 1 && k.stop - k.s < 45)); if (!car) continue;
    const at = {} as Placed; t.pose(car, car.s + car.half + 16, at); t.inTheWay = boxesOf(afoot(at.x, GROUND, at.z), 'car');
    for (let k = 0; k < 20 * 120; k++) { t.tick(DT, 12); honks += t.calls.splice(0).filter((id) => id === car.cat.id).length; if (depth({ x: car.cat.x, z: car.cat.z, r: car.cat.r, half: car.half, wide: 3.5 }, t.inTheWay[0])) crashes++; }
    const s = car.s, e = car.edge; if (car.v === 0 && car.held! > 60) stops++; longest = Math.max(longest, t.cars.filter((k) => k.v === 0 && k.edge === e).length);
    t.inTheWay = []; for (let k = 0; k < 20 * 20; k++) t.tick(DT, 12); assert.ok(!t.cars.includes(car) || car.edge !== e || car.s > s + 5, 'goes on once the way is clear');
    for (const x of t.crossings.values()) assert.ok(x.cats >= 0 && x.cars >= 0);
  }
  console.log(`stood in front of 8 cars: ${stops} waited the whole two minutes, ${honks} honks, touched ${crashes} times, up to ${longest} queued`);
  assert.equal(crashes, 0); assert.ok(stops >= 6 && honks > stops * 8);
}
// Somebody parks across a junction: nobody drives into them, and the town recovers.
{
  const t = start(3), J = t.junction(1, 1), e = [...t.edges.values()].find((q) => q.J === J)!, x = e.x + e.dx * (e.L + 20) , z = e.z + e.dz * (e.L + 20); let hits = 0;
  // Not on top of whoever is already crossing.
  while (t.cars.some((k) => Math.hypot(k.cat.x - x, k.cat.z - z) < 45)) t.tick(DT, 12);
  t.inTheWay = boxesOf(aboard(x, GROUND, z, 0.6), 'car');
  for (let k = 0; k < 20 * 180; k++) { t.tick(DT, 12); for (const a of t.cars) if (depth({ x: a.cat.x, z: a.cat.z, r: a.cat.r, half: a.half, wide: 3 }, t.inTheWay[0])) hits++; }
  const held = t.cars.filter((k) => k.held! > 5).length; t.inTheWay = []; const where = new Map(t.cars.map((k) => [k, k.edge])); for (let k = 0; k < 20 * 90; k++) t.tick(DT, 12);
  const still = [...where].filter(([k, q]) => t.cars.includes(k) && k.edge === q).length; console.log(`parked across a junction: touched ${hits} times, ${held} cars held up, ${still} of ${where.size} still on the same street a minute and a half after`);
  assert.equal(hits, 0); assert.ok(held > 0 && still === 0);
}
// A parked car or somebody standing on the pavement: cats go round, and get where they were going.
{
  let met = 0, through = 0, steps = 0, stuck = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const t = start(seed), cat = t.cats.find((k) => k.path && !k.inside && k.path[k.leg].l > 40 && !k.path[k.leg].cross && k.path[k.leg].l - k.d > 25 && k.y === KERB); if (!cat) continue;
    const p = cat.path![cat.leg], dx = (p.x - p.ox) / p.l, dz = (p.z - p.oz) / p.l; t.inTheWay = boxesOf(afoot(cat.x + dx * 14, KERB, cat.z + dz * 14), 'car'); met++;
    const leg = cat.leg, path = cat.path; for (let k = 0; k < 20 * 14; k++) { t.tick(DT, 12); steps++; if (!cat.inside && touching(cat, t.inTheWay[0], 0.6)) through++; }
    if (cat.path === path && cat.leg === leg) stuck++;
  }
  console.log(`stood in the way of ${met} cats: ${stuck} never got past, inside them ${(through / steps * 100).toFixed(1)}% of the time`); assert.ok(met >= 6 && stuck <= 1 && through / steps < 0.01);
}
// Drives fast along pavements and through parks at cats.
{
  let ran = 0, hit = 0, calls = 0, back = 0;
  for (let seed = 1; seed <= 12; seed++) for (const at of ['walk', 'spot']) {
    const t = start(seed), cat = t.cats.find((k) => (at === 'walk' ? k.path && !k.inside && !k.path[k.leg].hop && k.path[k.leg].l - k.d > 20 && k.y === KERB : k.at?.type === 'spot' && k.until > t.now + 12 && Math.abs(k.y - KERB) < 0.5)); if (!cat) continue; ran++;
    const r = seed, v = 50, from = 70, sx = cat.x, sz = cat.z; let touched = false, yelled = false;
    for (let k = 0; k < 20 * 3; k++) { const d = k * DT * v - from; t.inTheWay = boxesOf(aboard(sx + Math.sin(r) * d, KERB, sz + Math.cos(r) * d, r), 'car', { vx: Math.sin(r) * v, vz: Math.cos(r) * v }); t.tick(DT, 12); if (t.calls.splice(0).includes(cat.id)) yelled = true; if (touching(cat, t.inTheWay[0], 0.5)) touched = true; }
    if (touched) hit++; if (yelled) calls++; t.inTheWay = []; for (let k = 0; k < 20 * 4; k++) t.tick(DT, 12); if (Math.hypot(cat.sx, cat.sz) < 0.01) back++;
  }
  console.log(`drove at ${ran} cats: ${hit} hit, ${calls} cried out, ${back} went back to what they were doing`); assert.ok(ran >= 15 && hit <= ran * 0.15 && calls >= ran * 0.7 && back === ran);
}
// What it costs with a crowd about.
for (const [day, n] of [[157, 40], [1000, 40]]) {
  const big = cityWithSites(day), t = new Town(2); t.ground = new Ground(layout(big)); t.open(big, 12); const boxes = Array.from({ length: n }, (_, k) => { const q = t.cats[k * 3]; return boxesOf({ x: q.x + 5, y: KERB, z: q.z, driving: k % 2 > 0, car: { x: q.x + 9, y: KERB, z: q.z + 9, r: k } }, 'car', { vx: 10, vz: 5 }); }).flat(); t.inTheWay = boxes;
  const began = performance.now(); for (let k = 0; k < 400; k++) t.tick(DT, 12); console.log(`day ${day} with ${n} people about: ${((performance.now() - began) / 400).toFixed(3)} ms a step`);
}
console.log('ok');
