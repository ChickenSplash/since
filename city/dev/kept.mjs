// Checks that the live page remembers quality, music and meows over a reload.
// node dev/kept.mjs [address of the page in the city theme]
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const page = process.argv[2] ?? 'https://since.chickensplash.dpdns.org/city';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 850 }); p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; });
const ready = () => p.waitForFunction(() => window.cityTheme?.stage?.frames > 5, { timeout: 30000 });
const look = () => p.evaluate(() => { const { sound, stage } = window.cityTheme, $ = (id) => document.getElementById(id); return { quality: $('city-quality').value, level: stage.level, auto: stage.auto, music: $('city-music').checked, on: sound.music, playing: !!sound.player, meows: $('city-meows').checked, heard: sound.meows, stored: localStorage.getItem('city-settings') }; });
await p.goto(page); await ready(); let s = await look(); console.log('first visit', s);
assert.ok(s.auto && !s.music && s.meows && s.stored === null);
await p.select('#city-quality', '2'); await p.click('#city-music'); await p.click('#city-meows');
await p.reload(); await ready(); s = await look(); console.log('reloaded', s);
assert.ok(s.quality === '2' && s.level === 2 && !s.auto && s.music && s.on && !s.meows && !s.heard);
await p.mouse.click(700, 400); await new Promise((r) => setTimeout(r, 500)); s = await look(); console.log('after a click', s); assert.ok(s.playing);
// Another theme and back again: the music stops, then carries on.
const theme = (id) => p.evaluate((t) => { document.documentElement.dataset.theme = t; }, id);
await theme('cute'); await new Promise((r) => setTimeout(r, 300)); assert.ok(!(await look()).playing); await theme('city'); await new Promise((r) => setTimeout(r, 300)); assert.ok((await look()).playing);
await p.click('#city-music'); await p.select('#city-quality', 'auto'); await p.reload(); await ready(); s = await look(); console.log('changed back', s); assert.ok(s.auto && !s.music && !s.on);
// With storage blocked it still runs.
await p.evaluateOnNewDocument(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
await p.reload(); await ready(); await p.click('#city-music'); assert.ok(await p.evaluate(() => window.cityTheme.sound.music)); console.log('ok'); await b.close();
