// Looks round with the mouse after everything that could get the page selected, and checks the browser never
// starts a drag of its own. node dev/drag.mjs <address> [firefox]
import puppeteer from 'puppeteer-core';
const [address, which] = process.argv.slice(2), fox = which === 'firefox', wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
const b = await puppeteer.launch(fox ? { browser: 'firefox', executablePath: '/usr/bin/firefox', headless: true } : { executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--mute-audio'] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 1300, height: 800 }); await p.goto(address); await wait(2500);
  await p.evaluate(() => { window.drags = 0; addEventListener('dragstart', (e) => { if (!e.defaultPrevented) drags++; }); });
  const look = async (when) => {
    const was = await p.evaluate(() => { drags = 0; return cityTheme.me.follow.yaw; }); await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(760, 310, { steps: 6 }); await p.mouse.move(900, 330, { steps: 8 }); await p.mouse.up(); await wait(100);
    const [n, turned, on, picked] = await p.evaluate((was) => [drags, Math.abs(cityTheme.me.follow.yaw - was), cityTheme.me.on, getSelection().toString().length + (getSelection().isCollapsed ? 0 : 1)], was); const ok = !n && (!on || turned > 0.5); if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'BAD ', `${when}: ${n} browser drags, turned ${turned.toFixed(2)}, selected ${picked}`);
  };
  const walk = async () => { await p.click('#city-walk'); await wait(700); };
  await walk(); await look('walking');
  await p.keyboard.down('Shift'); await look('while running'); await p.keyboard.up('Shift'); await look('after running');
  await p.mouse.click(700, 300, { clickCount: 2 }); await look('after a double click'); await p.mouse.click(700, 300, { clickCount: 3 }); await look('after a triple click');
  await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control'); await look('after select all');
  await p.keyboard.press('Escape'); await wait(300); await p.evaluate(() => getSelection().removeAllRanges()); const c = await p.$eval('#since', (e) => { const r = e.getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; }); await p.mouse.move(...c); await p.mouse.down(); await p.mouse.move(700, 500, { steps: 6 }); await p.mouse.up(); await look('from the card on to the city'); await walk(); await look('and then walking');
  console.log('problems', bad);
} finally { await b.close(); }
