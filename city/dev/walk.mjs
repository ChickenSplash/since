// Walks and drives about on the test page with real key presses, and takes pictures on the way.
// node dev/walk.mjs <folder> [hour]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const [out, hour = 13] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 850 }); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('ERR', e.stack.slice(0, 500)); }); p.on('console', (m) => { if (['error', 'warn'].includes(m.type())) { bad++; console.log(m.text().slice(0, 400)); } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), shot = (n) => p.screenshot({ path: `${out}/${n}.png` });
const where = () => p.evaluate(() => { const q = work.me.player; return q && `at ${q.x.toFixed(0)}, ${q.y.toFixed(1)}, ${q.z.toFixed(0)}${q.driving ? `, driving at ${q.car.v.toFixed(0)}` : q.air ? ', in the air' : ''}`; });
const hold = async (keys, ms) => { for (const k of keys) await p.keyboard.down(k); await wait(ms); for (const k of keys) await p.keyboard.up(k); };
await p.goto(`${new URL('../index.html', import.meta.url).href}#day=157&hour=${hour}`); await wait(2000);
await p.click('#walk'); await wait(1200); console.log('start', await where()); await shot('1-start');
await hold(['w'], 900); console.log('walked', await where()); await p.keyboard.down('w'); await p.keyboard.down('Shift'); await wait(700); await shot('2-run'); await p.keyboard.press('Space', { delay: 90 }); await wait(60); console.log('jumped', await where()); await shot('3-jump'); await p.keyboard.up('w'); await p.keyboard.up('Shift'); await wait(700);
await p.keyboard.press('e'); await wait(1200); console.log('in the car', await where(), await p.$eval('.hud-told', (e) => (e.hidden ? '' : e.textContent))); await shot('4-car');
await p.keyboard.down('w'); await wait(1500); await shot('5-drive'); console.log('drove', await where()); await p.keyboard.down('d'); await wait(700); await shot('6-turn'); await p.keyboard.up('d'); await p.keyboard.up('w'); await hold(['Space'], 900);
await p.keyboard.press('e'); await wait(500); console.log('got out', await where()); await shot('7-out');
await p.mouse.move(800, 400); await p.mouse.down(); await p.mouse.move(1100, 330, { steps: 8 }); await p.mouse.up(); await p.keyboard.press('q'); await wait(300); await shot('8-looked');
await p.evaluate(() => document.querySelectorAll('.hud-dress .pick')[3].querySelectorAll('button')[5].click()); await p.keyboard.press('e'); await wait(1200); console.log('in the bus', await where(), await p.$eval('.hud-told', (e) => (e.hidden ? '' : e.textContent))); await hold(['w'], 900); await shot('9-bus');
await p.keyboard.press('Escape'); await wait(500); console.log('left', await p.evaluate(() => `${work.me.on} guests ${work.cityView.guests.length} playing ${document.body.className}`)); await shot('10-left'); console.log('problems', bad); await b.close();
