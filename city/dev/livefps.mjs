// The live page's city in a real Firefox: its speed, and whether it has the server's residents. Run through dev/nest.sh.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ browser: 'firefox', executablePath: '/usr/bin/firefox', headless: false, args: ['--kiosk'], env: { ...process.env, MOZ_ENABLE_WAYLAND: '1' }, defaultViewport: null, extraPrefsFirefox: { 'layout.frame_rate': 400, 'widget.wayland.vsync.enabled': false, 'gfx.vsync.force-disable-waitforvblank': true } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto('https://since.chickensplash.dpdns.org/city'); await new Promise((r) => setTimeout(r, 4000));
for (let k = 0; k < 2; k++) console.log(await p.evaluate(async () => { const { stage: S, link } = cityTheme, f = S.frames, t = performance.now(); await new Promise((r) => setTimeout(r, 3000)); return `day now, live: ${((S.frames - f) / (performance.now() - t) * 1000).toFixed(0)} fps, shared ${link.up && S.city.town === link.town}, ${JSON.stringify(S.city.town.count())}`; }));
await b.close();
