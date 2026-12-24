// Two people meet: one at a desktop with a keyboard, the other on a phone with their thumbs.
// node dev/meet.mjs <address> <folder for pictures> [the server's container, to stop and start while they walk]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [address, out, container] = process.argv.slice(2), wait = (ms) => new Promise((r) => setTimeout(r, ms)); mkdirSync(out, { recursive: true }); let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', what); };
const opened = []; process.on('uncaughtException', async (e) => { console.log(e); await Promise.all(opened.map((b) => b.close())); process.exit(1); });
const open = async (name, view) => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--mute-audio'] });
  opened.push(b); const p = await b.newPage(); await p.setViewport(view); p.on('pageerror', (e) => { bad++; console.log('ERR', name, e.stack.slice(0, 400)); }); p.on('console', (m) => { if (m.type() === 'error' && !(container && /WebSocket|502/.test(m.text()))) { bad++; console.log(name, m.text().slice(0, 300)); } });
  await p.goto(address); await wait(2500); return { b, p, shot: (n) => p.screenshot({ path: `${out}/${name}-${n}.png` }) };
};
const [a, b] = await Promise.all([open('desktop', { width: 1300, height: 800 }), open('phone', { width: 390, height: 780, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })]);
// There may be other people about, so each looks for the other by name.
const names = {}, see = (who) => who.p.evaluate((name) => { const { me, stage } = cityTheme, q = me.on && me.player; return { on: me.on, x: q?.x, z: q?.z, driving: q?.driving, v: q?.car?.v, others: stage.city.town.company?.list.filter((g) => g.name === name).map((g) => ({ x: g.x, z: g.z, driving: g.driving })) ?? [], counted: stage.city.visiting.length }; }, names[who === a ? 'b' : 'a']);
const both = async () => { const [x, y] = await Promise.all([see(a), see(b)]); return { x, y, off: y.others[0] ? Math.hypot(x.x - y.others[0].x, x.z - y.others[0].z) : NaN, back: x.others[0] ? Math.hypot(y.x - x.others[0].x, y.z - x.others[0].z) : NaN }; };
await Promise.all([a.shot('0-before'), b.shot('0-before')]);
await a.p.click('#city-walk'); await b.p.tap('#city-walk'); await wait(1500);
for (const [k, { p }] of [['a', a], ['b', b]]) names[k] = await p.evaluate(() => cityTheme.stage.city.guests[0].name); let s = await both();
check(s.x.on && s.y.on, 'both walking'); check(s.off < 0.5 && s.back < 0.5, `each sees the other where they are (${s.off.toFixed(2)}, ${s.back.toFixed(2)} out)`); check(s.x.counted >= 2 && s.x.counted === s.y.counted, `both count ${s.x.counted} visitors`); await Promise.all([a.shot('1-met'), b.shot('1-met')]);
// Walks into them.
await a.p.evaluate((name) => { const { me, stage } = cityTheme, g = stage.city.town.company.list.find((o) => o.name === name), q = me.player; me.follow.yaw = Math.atan2(g.x - q.x, g.z - q.z) + Math.PI; }, names.b); await a.p.keyboard.down('w'); await wait(1600); await a.p.keyboard.up('w'); await wait(500); s = await both();
const gap = Math.hypot(s.x.x - s.y.x, s.x.z - s.y.z); check(gap > 2.8, `stopped by them, ${gap.toFixed(1)} apart`); await a.shot('2-against');
// The phone: thumb stick, jump, car.
const stick = await b.p.$eval('.hud-stick', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), was = s.y; const t = await b.p.touchscreen.touchStart(...stick); await t.move(stick[0] + 6, stick[1] - 60); await wait(1500); await b.shot('3-stick'); await t.end(); await wait(400); s = await both(); check(Math.hypot(s.y.x - was.x, s.y.z - was.z) > 8, `the stick walks (${Math.hypot(s.y.x - was.x, s.y.z - was.z).toFixed(0)})`);
await b.p.tap('.hud-car'); await wait(1300); s = await both(); check(s.y.driving, 'the phone is in a car'); const u = await b.p.touchscreen.touchStart(...stick); await u.move(stick[0], stick[1] - 60); await wait(1300); const mid = await both(); await Promise.all([a.shot('4-they-drive'), b.shot('4-driving')]); await u.end(); check(mid.x.others[0]?.driving && mid.back < 25, `the desktop sees them driving at ${mid.y.v?.toFixed(0)}, ${mid.back.toFixed(1)} behind`);
const wide = await b.p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); check(wide[0] <= wide[1], 'the phone page is no wider than the screen');
// Looks: opens, changes, and the others see it.
await b.p.tap('.hud-clothes'); await wait(300); await b.shot('5-clothes'); await b.p.evaluate(() => document.querySelectorAll('.hud-dress .pick')[4].querySelectorAll('button')[1].click()); await wait(600); const same = await Promise.all([a.p.evaluate((name) => cityTheme.stage.city.town.company.list.find((g) => g.name === name).paint, names.b), b.p.evaluate(() => cityTheme.me.look.paint)]); check(same[0] === same[1], 'new clothes show to others');
await a.p.keyboard.press('e'); await wait(1300); await a.p.keyboard.down('w'); await wait(1200); await a.shot('6-drive'); await a.p.keyboard.up('w');
if (container) {
  execFileSync('docker', ['stop', '-t', '2', container]); await wait(5500); s = await both(); check(s.x.on && s.y.on && !s.x.others.length && !s.y.others.length, 'server gone: both walk on, each in a city of their own');
  execFileSync('docker', ['start', container]); for (let k = 0; k < 40 && !(s.x.others.length && s.y.others.length); k++) { await wait(500); s = await both(); } await wait(800); s = await both(); check(s.off < 2 && s.back < 2, `server back: together again (${s.off.toFixed(2)}, ${s.back.toFixed(2)} out)`);
}
await b.p.tap('.hud-leave'); await wait(700); s = await both(); check(!s.y.on && s.x.others.length === 0, 'gone once they leave'); check(s.y.others.length === 1, 'who still sees the other'); await b.shot('7-left');
await a.p.keyboard.press('Escape'); await wait(400); await a.shot('8-left'); await a.p.click('#city-walk'); await wait(500); await a.p.click('#switch'); await wait(500); check(!(await see(a)).on, 'another theme stops it'); await a.shot('9-other-theme');
console.log('problems', bad); await Promise.all([a.b.close(), b.b.close()]);
