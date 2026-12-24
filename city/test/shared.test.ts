// The city run by the server and seen through the wire: does everybody see the same one, and in the right place?
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { World } from '../server/world.ts';
import { serve } from '../server/server.ts';
import { SharedTown } from '../src/net/shared.ts';
import { packMoves, readMoves } from '../src/net/wire.ts';
import { cityWithSites } from '../src/city/city.ts';
import { layout } from '../src/city/layout.ts';
import type { AddressInfo } from 'node:net';
import type { ServerSays } from '../src/net/wire.ts';

// Packing loses next to nothing, anywhere in the biggest city there will be for years.
const reach = Math.max(...layout(cityWithSites(3650), { trees: false }).tiles.flatMap((t) => [Math.abs(t.x), Math.abs(t.z)])); assert.ok(reach + 40 < 2047, 'fits in the numbers sent');
const [back] = readMoves(packMoves(5, [{ id: 3650, mode: 2, x: -reach, y: 130.4, z: reach, r: -1, grow: 0.5 }])).list;
assert.ok(Math.abs(back.x + reach) < 0.05 && Math.abs(back.y - 130.4) < 0.05 && Math.abs(back.r - (Math.PI * 2 - 1)) < 0.001 && back.id === 3650);

// Somebody watching from the start and somebody who comes in half way see the same, just after it happens.
for (const day of [157, 1000]) {
  let hour = 12, now = 0; const world = new World({ day: () => day, hour: () => hour }), c = cityWithSites(day), towns: SharedTown[] = [], past: [x: number, y: number, z: number, inside: boolean, driving: boolean][][] = []; let bytes = 0, frames = 0, worst = 0, off = 0, seen = 0, jumps = 0;
  const join = () => { const t = new SharedTown(() => now + 40); t.open(c); const all = world.whole(); t.moves(all.moves); t.news(all.news); towns.push(t); };
  join();
  for (let n = 0; n < 20 * 90; n++) {
    hour = (12 + n / 20 / 60) % 24; now += 50; world.step(0.05); if (n === 700) join();
    past.push(world.town.cats.map((k) => [k.x, k.y, k.z, !!k.inside, !!k.car?.edge])); if (past.length > 12) past.shift();
    if (n % 2 === 1) { const m = world.moves(), news = world.news(); bytes += m.byteLength + (news ? JSON.stringify(news).length : 0); frames++; for (const t of towns) { t.moves(m); if (news) t.news(news); } }
    for (const t of towns) { const was = t.cats.map((k) => [k.x, k.z, k.inside, k.mode] as const); t.tick(0.05); t.cats.forEach((k, i) => { if (!k.inside && !was[i][2] && was[i][3] === k.mode && Math.hypot(k.x - was[i][0], k.z - was[i][1]) > 3) jumps++; }); }
    if (n > 100) for (const t of towns) t.cats.forEach((k, i) => {
      // Where they really were a moment ago: near enough to one of the last few steps.
      if (k.inside) return; seen++; const near = Math.min(...past.map((p) => (p[i][3] ? 9 : Math.hypot(k.x - p[i][0], k.y - p[i][1], k.z - p[i][2])))); if (near > 0.8) off++; worst = Math.max(worst, near);
    });
    if (towns[1] && n > 720) towns[0].cats.forEach((k, i) => assert.ok(Math.hypot(k.x - towns[1].cats[i].x, k.z - towns[1].cats[i].z) < 0.2 && k.inside === towns[1].cats[i].inside, 'both see the same'));
  }
  const live: Record<string, number> = world.town.count(), shown: Record<string, number> = towns[0].count();
  console.log(`day ${day}: ${(bytes / frames * 10 / 1024).toFixed(1)} KB a second, ${(off / seen * 100).toFixed(2)}% shown more than 0.8 out, ${jumps} jumps, really ${JSON.stringify(live)}, shown ${JSON.stringify(shown)}`);
  assert.ok(off / seen < 0.005); assert.equal(jumps, 0); for (const k in live) assert.ok(Math.abs(live[k] - shown[k]) <= Math.max(4, day * 0.02), k);
}
// A real server, a real line: strangers are turned away, and the city arrives and keeps moving.
const { http, sockets, stop } = serve({ port: 0, origins: ['http://here'], world: new World({ day: () => 60, hour: () => 12 }), log: () => {} }); await new Promise((r) => http.once('listening', r));
const at = `ws://127.0.0.1:${(http.address() as AddressInfo).port}`, call = (origin: string) => new Promise<{ w: WebSocket; got: (ServerSays | number)[] } | null>((r) => { const w = new WebSocket(at, { origin }), got: (ServerSays | number)[] = []; w.binaryType = 'arraybuffer'; w.on('message', (d, b) => got.push(b ? readMoves(d as ArrayBuffer).list.length : JSON.parse(String(d)))); w.on('error', () => r(null)); w.on('open', () => setTimeout(() => r({ w, got }), 1200)); });
assert.equal(await call('http://elsewhere'), null);
const { w, got } = (await call('http://here'))!, first = got[0] as ServerSays; assert.equal(first.hello!.day, 60); assert.equal(first.news!.length, 60); assert.equal(got[1], 60); assert.ok(got.length > 9 && got.length < 25, `${got.length} messages`);
const health = await (await fetch(at.replace('ws', 'http') + '/healthz')).json() as { watching: number }; assert.equal(health.watching, 1);
const shut = new Promise((r) => w.on('close', r)); w.send('hello?'); assert.equal(await shut, 1008); await new Promise((r) => setTimeout(r, 100)); assert.equal(sockets.clients.size, 0);
stop(); console.log('ok');
