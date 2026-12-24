// Walks and drives about at random for a good while, and checks nobody ends up in a wall.
import assert from 'node:assert/strict';
import { cityWithSites } from '../src/city/city.ts';
import { layout } from '../src/city/layout.ts';
import { Ground } from '../src/city/ground.ts';
import { Player, IDLE, STEP } from '../src/play/player.ts';
import type { Input } from '../src/play/player.ts';
import type { Ride } from '../src/city/town.ts';

const hold = (p: Player, seconds: number, input: Partial<Input>) => { for (let t = 0; t < seconds; t += STEP) p.step({ ...IDLE, ...input }); };
let seed = 5; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <T>(l: T[]) => l[Math.floor(random() * l.length)];
for (const [day, ride] of [[1, 'car'], [157, 'car'], [157, 'bus'], [1000, 'van']] as [number, Ride][]) {
  const ground = new Ground(layout(cityWithSites(day))), p = new Player(ground, ride);
  for (let n = 0; n < 40; n++) { p.spawn((random() - 0.5) * 600, (random() - 0.5) * 600); assert.ok(p.stands(p.x, p.z) !== null, 'starts in the clear'); }
  let far = 0, jumps = 0, rides = 0, bumps = 0, most = 0, high = 0, stuck = 0; const began = performance.now(), steps = 60 * 240;
  for (let n = 0, input = IDLE; n < steps; n++) {
    if (n % 45 === 0) input = { ahead: pick([1, 1, 1, 0, -1]), across: pick([-1, 0, 0, 1]), way: random() * 6.28, run: random() < 0.5, jump: random() < 0.2, use: false };
    const was = [p.x, p.y, p.z, p.driving] as const; p.step({ ...input, use: n % 700 === 699 });
    assert.ok(Number.isFinite(p.x + p.y + p.z + p.r), 'nowhere');
    if (p.driving) { const car = p.car!; assert.ok(p.parks(car.x, car.z, car.r, car.y) !== null, `car in a wall at ${p.x}, ${p.z}`); most = Math.max(most, car.v); if (car.bump) bumps++; } else { assert.ok(p.stands(p.x, p.z, p.y, p.air ? 0.4 : 2.1) !== null, `cat in a wall at ${p.x}, ${p.y}, ${p.z}`); high = Math.max(high, p.y); if (p.air) jumps++; }
    if (was[3] === p.driving) assert.ok(Math.hypot(p.x - was[0], p.z - was[2]) < 1.2, 'moved smoothly'); else rides++;
    far += Math.hypot(p.x - was[0], p.z - was[2]); if (p.note) stuck++;
  }
  console.log(`day ${day}, ${ride}: ${((performance.now() - began) / steps).toFixed(3)} ms a step, went ${Math.round(far)}, in or out ${rides} times, refused ${stuck}, ${bumps} bumps, top speed ${most.toFixed(0)}, climbed to ${high.toFixed(1)}`);
  assert.ok(far > 1000 && jumps > 50 && rides > 6 && bumps > 0);
}
// On a street in the first city: walks, runs faster, jumps and lands, and its car comes when called.
const p = new Player(new Ground(layout(cityWithSites(157), { trees: false }))).spawn(0, 0), at = p.y;
hold(p, 0.1, { jump: true }); assert.ok(p.air && p.y > at + 1); hold(p, 1.5, {}); assert.ok(!p.air && Math.abs(p.y - at) < 0.01, 'lands');
hold(p, STEP, { use: true }); assert.ok(p.car && p.boarding, p.note); hold(p, 1, {}); assert.ok(p.driving, 'gets in'); hold(p, STEP, { use: true }); assert.ok(!p.driving, 'gets out');
assert.ok(!p.under(p.car!, p.x, p.z), 'beside the car, not in it');
hold(p, 0.5, {}); assert.equal(p.car, null, 'the car folds away'); hold(p, STEP, { use: true }); hold(p, 1, {}); assert.ok(p.driving, 'and comes again when called');
// The same keys always lead to the same place.
const run = () => { const q = new Player(new Ground(layout(cityWithSites(30)))).spawn(0, 0); hold(q, 2, { ahead: 1, way: 1 }); hold(q, STEP, { use: true }); hold(q, 4, { ahead: 1, across: 0.4 }); return [q.x, q.z, q.r]; }; assert.deepEqual(run(), run());
console.log('ok');
