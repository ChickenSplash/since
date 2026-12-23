// The whole page in a real Firefox window, uncapped: what somebody would see on a fast screen.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ browser: 'firefox', executablePath: '/usr/bin/firefox', headless: false, args: ['--kiosk'], env: { ...process.env, MOZ_ENABLE_WAYLAND: '1' }, defaultViewport: null, extraPrefsFirefox: { 'layout.frame_rate': 400, 'widget.wayland.vsync.enabled': false, 'gfx.vsync.force-disable-waitforvblank': true } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
const walk = process.argv.includes('walk'), hour = walk ? 21 : 12;
for (const x of process.argv.slice(2).filter((a) => a !== 'walk')) { const [day, q] = x.split(':');
  await p.goto('about:blank'); await p.goto(`file:///home/ecorreia/Projects/Apps/since-city/index.html#day=${day}&hour=${hour}${q ? '&quality=' + q : ''}`); await new Promise(r => setTimeout(r, 2500));
  // Off down the street in a car, at night, which is the hardest of it.
  if (walk) { await p.click('#walk'); await new Promise(r => setTimeout(r, 600)); await p.keyboard.press('e'); await new Promise(r => setTimeout(r, 900)); await p.keyboard.down('w'); }
  console.log(await p.evaluate(async (x) => { const d = []; let a = { f: work.frames, js: work.js }, last = performance.now(); const t0 = last; while (last - t0 < 3000) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); d.push(n - last); last = n; } d.sort((x, y) => x - y); const n = work.frames - a.f;
    return `day ${x}: ${Math.round(n / (last - t0) * 1000)} fps, slowest 5% of frames ${d[Math.floor(d.length * 0.95)].toFixed(1)} ms, script ${((work.js - a.js) / n).toFixed(1)} ms, canvas ${document.querySelector('#view').width}x${document.querySelector('#view').height}, ${document.querySelector('#speed').textContent}${work.me.on ? `, driving ${work.me.player.driving}` : ''}`; }, x));
  if (walk) await p.keyboard.up('w'); }
await b.close();
