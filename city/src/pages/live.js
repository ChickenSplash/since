// The city theme of the Since page (https://since.chickensplash.dpdns.org): today's city, at the
// time it is in UTC, behind the card. The page's city.js loads this and calls start() and stop().
import { Stage, LEVELS, guess } from '../draw/stage.js';
import { today, utc } from '../city/time.js';
import { Sound } from '../sound/sound.js';
import { Link } from '../net/link.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new Sound('city/music/'), list = $('city-stats'), level = $('city-quality');
// The residents are the server's, so everybody sees the same city. Without it, they are our own.
const link = new Link(`${location.protocol.replace('http', 'ws')}//${location.host}/city/live`, { shared: (town) => stage.share(town), alone: () => stage.share(null) });
let stage = null, raf = 0, before = 0, counted = 0, touched = false;

// The card, the bar on the right and the floor cover some of the window: the city sits in what is left.
function arrange() {
  const box = (q) => document.querySelector(q).getBoundingClientRect(), bar = box('#city-bar'), floor = box('.floor').top; let card = box('.card');
  // Either can be hidden, and then takes no room.
  if (away('card')) card = { right: 0, bottom: 0 };
  const x = card.right, right = away('bar') ? innerWidth : bar.left;
  // Beside the card where there is room, or below it.
  stage.free = right - x > innerWidth * 0.35 ? { x, y: 0, w: right - x, h: floor } : { x: 0, y: card.bottom, w: innerWidth, h: Math.max(160, !away('bar') && bar.top > card.bottom ? bar.top - card.bottom : floor - card.bottom) };
  stage.size(); if (!touched) stage.fitCity(0.93);
}
// The × on the card and on the bar puts it away; a tab in the corner brings it back.
const root = document.documentElement, away = (what) => root.classList.contains(`city-no-${what}`);
for (const what of ['card', 'bar']) {
  const hide = $(`city-hide-${what}`), show = $(`city-show-${what}`);
  const put = (gone) => { root.classList.toggle(`city-no-${what}`, gone); (gone ? show : hide).focus({ preventScroll: true }); if (!touched) arrange(); };
  hide.addEventListener('click', () => put(true)); show.addEventListener('click', () => put(false));
}
function newDay() { stage.day = today(); stage.forget(); stage.city.show(stage.day, utc()); $('city-tomorrow').textContent = stage.tally(list); }
function frame(now) {
  raf = requestAnimationFrame(frame);
  // A new resident moves in at the minute the counter goes up.
  if (today() !== stage.day) newDay();
  if (now - counted > 500) { counted = now; stage.census(list); }
  stage.pace(now - before);
  const dt = Math.min(0.1, (now - before) / 1000); before = now;
  sound.hour(utc()); stage.frame(now, dt, utc(), { still });
}
function start() {
  if (!stage) {
    stage = new Stage($('city'), $('city-bubble'), sound); stage.top = 16;
    stage.levelled = (q) => { level.options[0].textContent = `auto${stage.auto && innerWidth >= 400 ? ` (${q.name.toLowerCase()})` : ''}`; };
    newDay(); stage.quality(guess());
    for (const e of ['pointerdown', 'wheel']) $('city').addEventListener(e, () => { touched = true; }, { passive: true });
    addEventListener('resize', () => { if (stage.on) arrange(); });
    window.cityTheme.stage = stage;
  }
  stage.on = true; before = performance.now(); arrange(); link.open(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
// Nobody needs telling about a city they can't see.
let asleep = 0;
document.addEventListener('visibilitychange', () => { clearTimeout(asleep); if (!stage?.on) return; if (document.hidden) asleep = setTimeout(() => link.close(), 20000); else link.open(); });
function stop() { cancelAnimationFrame(raf); clearTimeout(asleep); link.close(); if (stage) { stage.on = false; stage.held.clear(); stage.forget(); } sound.setMusic(false); }

level.append(new Option('auto', 'auto'), ...LEVELS.map((q, k) => new Option(q.name.toLowerCase(), k)));
level.addEventListener('change', () => { stage.auto = level.value === 'auto'; stage.paces = []; stage.slow = 0; stage.quality(stage.auto ? guess() : Number(level.value)); });
$('city-meows').addEventListener('change', (e) => { sound.meows = e.target.checked; });
$('city-music').addEventListener('change', (e) => sound.setMusic(e.target.checked));
sound.changed = () => { $('city-music').checked = sound.music; };
// The browser may have kept these ticked or not from before a reload.
$('city-music').checked = false; $('city-meows').checked = true;
window.cityTheme = { start, stop, sound, link };
