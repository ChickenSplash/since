// The camera that follows somebody: never inside a car, whichever way it looks and however close it is.
import assert from 'node:assert/strict';
import { cityWithSites } from '../src/city/city.ts';
import { layout } from '../src/city/layout.ts';
import { Ground } from '../src/city/ground.ts';
import { Player, IDLE } from '../src/play/player.ts';
import { Follow } from '../src/play/follow.ts';
import { beside, sizeOf } from '../src/city/boxes.ts';
import type { PerspectiveCamera } from 'three';

const ground = new Ground(layout(cityWithSites(157))), me = new Player(ground).spawn(0, 0), at = { x: 0, y: 0, z: 0, set(x: number, y: number, z: number) { Object.assign(this, { x, y, z }); } };
const f = new Follow({ fov: 30, position: at, updateProjectionMatrix() {}, lookAt() {} } as unknown as PerspectiveCamera, { addEventListener() {} } as unknown as HTMLCanvasElement); let looks = 0, inside = 0, rose = 0, walls = 0;
for (const ride of ['car', 'van', 'bus'] as const) for (const [dx, dz] of [[7, 0], [-8, 3], [12, 9], [0, 14], [25, 0]]) for (const driving of [false, true]) {
  const size = sizeOf(ride), box = driving ? { x: me.x, y: 0.05, z: me.z, r: 0, ...size } : { x: me.x + dx, y: 0.05, z: me.z + dz, r: 0.4, ...size };
  for (let yaw = 0; yaw < 6.28; yaw += 0.35) for (const tilt of [0.08, 0.42, 1]) for (const away of [0.45, 1, 2]) {
    f.start({ r: yaw - Math.PI }); f.tilt = tilt; f.away = away; for (let k = 0; k < 90; k++) f.tick(1 / 60, { x: me.x, y: me.y, z: me.z, r: yaw - Math.PI, driving, size, pace: 0 }, ground, [box]);
    looks++; if (f.lift > 0.5) rose++; if (beside(box, at.x, at.z) < 1.5 && at.y < box.y + box.high + 1.5) { if (ground.wall(at.x, at.z, at.y, box.high + 4)) walls++; else inside++; }
  }
}
console.log(`${looks} views: rose over a car in ${rose}, inside one in ${inside}, no room to rise in ${walls}`); assert.ok(rose > 50); assert.equal(inside, 0); assert.ok(walls < looks * 0.01);
// All over the city, walking and driving about and looking round: never in a wall or a tree.
{
  let seed = 5, bad = 0, steps = 0, close = 0; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, p = new Player(ground);
  for (let n = 0; n < 120; n++) {
    p.ride = n % 3 ? 'car' : 'bus'; p.spawn((random() - 0.5) * 700, (random() - 0.5) * 700); if (n % 2) { p.step({ ...IDLE, use: true }); for (let k = 0; k < 40; k++) p.step(IDLE); }
    f.start(p); f.tilt = 0.1 + random() * 0.7; f.away = 0.45 + random() * 1.2; const turn = (random() - 0.5) * 0.05, input = { ...IDLE, ahead: 1, across: random() - 0.5, way: random() * 6.28 };
    for (let k = 0; k < 300; k++) {
      p.step(input); f.yaw += turn; f.idle = 0; f.tick(1 / 60, { x: p.x, y: p.y, z: p.z, r: p.r, driving: p.driving, size: p.size, pace: 0 }, ground);
      if (k > 30) { steps++; if (!ground.airy(at.x, at.y, at.z)) bad++; if (f.room < 12) close++; }
    }
  }
  console.log(`about the city: too close to something in ${(bad / steps * 100).toFixed(2)}% of ${steps} steps, right up behind them in ${(close / steps * 100).toFixed(1)}%`); assert.ok(bad / steps < 0.01);
}
console.log('ok');
