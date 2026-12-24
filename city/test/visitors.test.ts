// People joining the shared city: honest ones are never refused, impossible moves are, and they are solid to each other.
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { World } from '../server/world.ts';
import { serve } from '../server/server.ts';
import { Player, IDLE, STEP } from '../src/play/player.ts';
import { chance, lookOf, catOf } from '../src/play/looks.ts';
import { boxesOf, depth, sweep } from '../src/city/boxes.ts';
import { SharedTown } from '../src/net/shared.ts';
import { packState, readState, packStates, readStates } from '../src/net/wire.ts';
import type { AddressInfo } from 'node:net';
import type { Claimed, Look } from '../src/play/looks.ts';
import type { Input } from '../src/play/player.ts';
import type { Box } from '../src/city/boxes.ts';
import type { ServerSays, State } from '../src/net/wire.ts';
import type { Ride } from '../src/city/town.ts';

let seed = 11; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <T>(l: T[]) => l[Math.floor(random() * l.length)];
const stateOf = (p: Player, time: number): State => ({ time, x: p.x, y: p.y, z: p.z, r: p.r, driving: p.driving, air: p.air, moving: true, car: p.car && { ...p.car, lean: 0 } }), sent = (s: State) => readState(packState(s))!;
const place = () => new World({ day: () => 157, hour: () => 12 });

// Packing, and looks: only what is on the lists gets in.
const s = sent({ time: 77, x: -812.3, y: 14.2, z: 1702.6, r: 3, driving: true, air: false, moving: true, car: { x: -812.3, y: 14.2, z: 1702.6, r: 3, grow: 0.5, lean: -0.06 } });
assert.ok(Math.abs(s.x + 812.3) < 0.04 && s.driving && !s.air && Math.abs(s.car!.lean + 0.06) < 0.002 && Math.abs(s.car!.z - 1702.6) < 0.04); assert.equal(readState(new ArrayBuffer(9)), null); assert.equal(readStates(packStates(1, [[9, s], [300, { ...s, car: null }]]))[1][0], 300);
const look = chance(); assert.deepEqual(lookOf(look), look); for (const bad of [null, 4, 'x', {}, { ...look, fur: '<b>' }, { ...look, who: 'Bob' }, { ...look, who: -1 }, { ...look, ride: 'constructor' }]) assert.equal(lookOf(bad as Claimed), null); assert.ok(!('extra' in lookOf({ ...look, extra: 1 } as Claimed)!) && catOf(look).name);

interface Wanderer { id: number; p: Player; look: Look; input: Omit<Input, 'use'>; late: State[]; refused: number; rides: number; hold: number }
// Eight people wander at random for three minutes, with a bad line now and then. Nobody is ever refused.
{
  const w = place(), all = Array.from({ length: 8 }, (): Wanderer => { const look = { ...chance(), ride: pick<Ride>(['car', 'bus', 'van']) }, p = new Player(w.visitors.ground!, look.ride); p.spawn((random() - 0.5) * 300, (random() - 0.5) * 300); return { id: w.visitors.join(0, look)!, p, look, input: IDLE, late: [], refused: 0, rides: 0, hold: 0 }; });
  assert.equal(new Set(all.map((a) => a.id)).size, 8); let worst = 0, inside = 0, time = 0, steps = 0; const began = performance.now();
  for (let n = 0; n < 60 * 180; n++) {
    time += STEP * 1000;
    for (const a of all) {
      if (n % 40 === 0) a.input = { ahead: pick([1, 1, 1, -1, 0]), across: pick([-1, 0, 0, 1]), way: random() * 6.28, run: random() < 0.6, jump: random() < 0.15 };
      const was = a.p.driving; a.p.others = all.filter((o) => o !== a).flatMap((o) => boxesOf(o.p, o.look.ride)); a.p.step({ ...IDLE, ...a.input, use: random() < 0.004 }); if (was !== a.p.driving) a.rides++;
      if (n % 3 === 0) a.late.push(stateOf(a.p, time)); if (random() < 0.002) a.hold = n + 30;
      if (!(a.hold > n)) for (const s of a.late.splice(0)) if (!w.visitors.move(a.id, sent(s), w.seconds)) a.refused++;
    }
    if (n % 3 === 0) { w.step(STEP * 3); w.town.calls.length = 0; }
    if (n % 30 === 0) for (const a of all) for (const b of all) if (a.id < b.id) for (const i of boxesOf(a.p, a.look.ride)) for (const j of boxesOf(b.p, b.look.ride)) if (Math.abs(i.y - j.y) < 5) { const d = depth(i, j); steps++; if (d > 0.05) inside++; worst = Math.max(worst, d); }
  }
  console.log(`8 people for 3 minutes: refused ${all.reduce((n, a) => n + a.refused, 0)} times, in or out of cars ${all.reduce((n, a) => n + a.rides, 0)} times, ${inside} of ${steps} looks found two in each other, by ${worst.toFixed(2)} at worst, ${((performance.now() - began) / 10800).toFixed(2)} ms a step for all of it`);
  assert.equal(all.reduce((n, a) => n + a.refused, 0), 0); assert.ok(inside / steps < 0.002);
}
// Two drive straight at each other, each seeing the other a quarter of a second late, and both can back out again.
{
  const w = place(), g = w.visitors.ground!, line = [...Array(200).keys()].map((k) => k * 4 - 400).find((z) => [...Array(31).keys()].every((k) => { const p = new Player(g); return p.parks(-60 + k * 4, z, Math.PI / 2, 0.05) !== null; })); assert.ok(line !== undefined, 'a straight road');
  const make = (x: number, r: number) => { const p = new Player(g); return p.put({ x, y: 0.05, z: line!, r, driving: true, car: { x, y: 0.05, z: line!, r } }); }, a = make(-55, Math.PI / 2), b = make(55, -Math.PI / 2), past: Box[][][] = []; let worst = 0;
  const run = (seconds: number, ahead: number) => { for (let n = 0; n < seconds * 60; n++) { past.push([a, b].map((p) => boxesOf(p, 'car', { vx: Math.sin(p.r) * p.car!.v, vz: Math.cos(p.r) * p.car!.v }).map((q) => sweep(q, 0.25)))); const [ga, gb] = past.at(-15) ?? past[0]; a.others = gb; b.others = ga; a.step({ ...IDLE, ahead }); b.step({ ...IDLE, ahead }); worst = Math.max(worst, depth(boxesOf(a, 'car')[0], boxesOf(b, 'car')[0])); } };
  run(4, 1); const met = Math.abs(a.x - b.x); assert.ok(a.x < b.x, 'never through each other'); run(2, -1); console.log(`head on: overlapped by ${worst.toFixed(1)} at worst, ${met.toFixed(0)} apart after, ${Math.abs(a.x - b.x).toFixed(0)} apart once both backed off`); assert.ok(Math.abs(a.x - b.x) > met + 15);
}
// What can't be done is refused, and leaves them where they were.
{
  const w = place(), v = w.visitors, id = v.join(0, look)!, p = new Player(v.ground!).spawn(0, 0), at = stateOf(p, 0); assert.ok(v.move(id, at, 1)); const lot = w.town.city.lots.find((l) => l.kind === 'home')!.id, home = w.town.cats.find((c) => c.at?.lot.id === lot) ?? w.town.cats[0];
  assert.equal(v.move(id, { ...at, x: at.x + 200, time: 50 }, 1.05), false, 'too far'); assert.equal(v.move(id, { ...at, x: 1e4, time: 60 }, 60), false, 'out of the woods'); assert.equal(v.move(id, { ...at, driving: true, time: 70 }, 1.3), false, 'driving nothing');
  const inWall = [...Array(4000).keys()].map((k) => ({ x: (k % 63) * 5 - 150, z: Math.floor(k / 63) * 5 - 150 })).find(({ x, z }) => [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => v.ground!.wall(x + a, z + b, 3, 4.5))); assert.equal(v.move(id, { ...at, ...inWall, y: 1.05, time: 99999 }, 99), false, 'in a wall'); assert.equal(v.all.get(id)!.state, at); assert.ok(home);
  assert.deepEqual(v.away(100), []); assert.deepEqual(v.away(700), [id]); v.leave(id); assert.deepEqual(v.boxes(700), []);
  const ids = Array.from({ length: 40 }, () => v.join(0, look)); assert.ok(ids.every(Boolean)); assert.equal(v.join(0, look), 0, 'full'); assert.equal(v.join(0, { ...look, hat: 'crown' } as Claimed), null);
}
// Over a real line: one joins and walks, and the other sees it, late but right.
const { http, world, stop } = serve({ port: 0, origins: ['http://here'], world: place(), log: () => {} }); await new Promise((r) => http.once('listening', r));
const call = () => new Promise<{ w: WebSocket; said: ServerSays[]; town: SharedTown }>((r) => { const w = new WebSocket(`ws://127.0.0.1:${(http.address() as AddressInfo).port}`, { origin: 'http://here' }), said: ServerSays[] = [], town = new SharedTown(); town.open(world.town.city); w.binaryType = 'arraybuffer'; w.on('message', (d, bin) => { if (!bin) { const m: ServerSays = JSON.parse(String(d)); said.push(m); if (m.visitors) town.company.looks(m.visitors); if (m.gone) town.company.gone(m.gone); if (m.you) town.company.me = m.you; } else if (new DataView(d as ArrayBuffer).getUint8(0) === 2) town.company.states(readStates(d as ArrayBuffer)); else town.moves(d as ArrayBuffer); }); w.on('open', () => r({ w, said, town })); });
const [a, b] = await Promise.all([call(), call()]); a.w.send(JSON.stringify({ look })); const p = new Player(world.visitors.ground!).spawn(0, 0); let off = 0, n = 0;
for (let k = 0; k < 100; k++) { for (let q = 0; q < 1.2; q++) p.step({ ...IDLE, ahead: 1, way: 0.4 + k / 20 }); a.w.send(packState(stateOf(p, performance.now()))); await new Promise((r) => setTimeout(r, 25)); b.town.tick(0.025); a.town.tick(0.025); const g = b.town.company.list[0]; if (g && k > 30) { n++; off = Math.max(off, Math.hypot(g.x - p.x, g.z - p.z)); } }
assert.ok(n > 60 && off < 9, `seen ${n} times, ${off.toFixed(1)} away at most`); assert.equal(a.town.company.list.length, 0, 'not seen by themselves'); assert.equal(b.town.company.list[0].name, catOf(look).name);
a.w.send(packState({ ...stateOf(p, performance.now()), x: p.x + 300 })); await new Promise((r) => setTimeout(r, 120)); assert.ok(a.said.some((m) => m.back && Math.hypot(m.back.x - p.x, m.back.z - p.z) < 3), 'put back');
a.w.close(); await new Promise((r) => setTimeout(r, 200)); b.town.tick(0.02); assert.equal(b.town.company.list.length, 0, 'gone when they leave');
const shut = new Promise((r) => b.w.on('close', r)); b.w.send(JSON.stringify({ look: { ...look, jumper: 'red' } })); assert.equal(await shut, 1008); stop();
console.log(`over a real line: seen up to ${off.toFixed(1)} behind where they really were`); console.log('ok');
