// Pictures of the test page with chance taken out of it, to compare before and after a change that should alter nothing.
// node dev/still.mjs <folder>; then compare two folders with: magick compare -metric AE a.png b.png null:
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] });
const page = new URL('../index.html', import.meta.url).href;
// One at a time: a page in the background is never drawn.
for (const [name, hash] of [['noon', 'day=157&hour=12&still=1&near=1.6'], ['night', 'day=400&hour=21&still=1&near=2'], ['models', 'view=models&hour=12&still=1']]) {
  const p = await b.newPage(); await p.setViewport({ width: 1200, height: 800 }); p.on('pageerror', (e) => console.log('ERR', name, e.message)); p.on('console', (m) => m.type() === 'error' && console.log(name, m.text().slice(0, 400)));
  await p.evaluateOnNewDocument(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
  await p.goto(`${page}#bare=1&quality=1&${hash}`); await p.waitForFunction(() => window.work?.frames > 40, { timeout: 20000 }); await new Promise((r) => setTimeout(r, 2000)); await p.addStyleTag({ content: 'body > :not(canvas) { display: none !important }' }); await p.screenshot({ path: `${out}/${name}.png` });
  await p.close();
}
await b.close();
