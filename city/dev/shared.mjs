// Two browsers on the same page: do they see the same residents? And what if the server goes away?
// node dev/shared.mjs <address> [container to stop and start]
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
const [address, container] = process.argv.slice(2), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const open = async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--mute-audio'] });
  const p = await b.newPage(); await p.setViewport({ width: 1300, height: 800 }); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|502/.test(m.text())) { bad++; console.log(m.text().slice(0, 300)); } });
  await p.goto(address); return { b, p };
};
const both = await Promise.all([open(), open()]); await wait(4000);
const see = (p) => p.evaluate(() => { const { stage, link } = cityTheme, t = stage.city.town; return { up: link.up, shared: t === link.town, frames: stage.frames, n: t.count(), at: t.cats.map((c) => [c.x, c.z, c.inside, c.doing]) }; });
const compare = async (when) => {
  const [a, b] = await Promise.all(both.map(({ p }) => see(p))); let out = 0, same = 0, moving = 0;
  a.at.forEach(([x, z, inside, doing], i) => { const o = b.at[i]; if (doing === o[3]) same++; if (!inside && !o[2]) { moving++; if (Math.hypot(x - o[0], z - o[1]) > 6) out++; } });
  console.log(`${when}: up ${a.up} ${b.up}, the server's ${a.shared} ${b.shared}, ${same} of ${a.at.length} up to the same, ${out} of ${moving} outdoors in different places, ${JSON.stringify(a.n)}`);
};
await compare('at first'); await wait(3000); await compare('later');
await both[0].p.screenshot({ path: process.env.SHOT ?? '/dev/null' }).catch(() => {});
if (container) {
  execFileSync('docker', ['stop', '-t', '2', container]); await wait(1500); await compare('just stopped'); await wait(4500); await compare('on their own');
  execFileSync('docker', ['start', container]); await wait(process.env.BACK ?? 14000); await compare('server back');
}
await both[0].p.evaluate(() => { document.documentElement.dataset.theme = 'cute'; }); await wait(500); console.log('another theme, still listening:', await both[0].p.evaluate(() => !!cityTheme.link.socket)); console.log('problems', bad);
await Promise.all(both.map(({ b }) => b.close()));
