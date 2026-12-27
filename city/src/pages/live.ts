// The city theme of the Since page (https://since.chickensplash.dpdns.org): today's city, at the
// time it is in UTC, behind the card. The page's city.js loads this and calls start() and stop().
import { Stage, LEVELS, guess } from '../draw/stage.ts';
import { today, utc } from '../city/time.ts';
import { Sound } from '../sound/sound.ts';
import { Link } from '../net/link.ts';
import { Play } from '../play/play.ts';
import { Hud, SORRY } from '../play/hud.ts';
import type { Why } from '../net/wire.ts';

// What the page's own script (site/city.js) finds here, and the tests in dev/.
declare global { interface Window { cityTheme: { start(): void; stop(): void; sound: Sound; link: Link; stage?: Stage; me?: Play } } }

// The elements that are more than any other.
interface Special { city: HTMLCanvasElement; 'city-quality': HTMLSelectElement; 'city-music': HTMLInputElement; 'city-meows': HTMLInputElement }
const $ = <I extends string>(id: I) => document.getElementById(id) as I extends keyof Special ? Special[I] : HTMLElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new Sound('city/music/'), list = $('city-stats'), level = $('city-quality');
// The residents are the server's, so everybody sees the same city. Without it, they are our own.
const link = new Link(`${location.protocol.replace('http', 'ws')}//${location.host}/city/live`, { shared: (town) => stage.share(town), alone: () => stage.share(null) });
// Quality, music and meows are remembered in this browser, and only once somebody has changed one.
interface Kept { quality?: string; music?: boolean; meows?: boolean }
const kept: Kept = (() => { try { return JSON.parse(localStorage.getItem('city-settings') ?? '{}') ?? {}; } catch { return {}; } })();
// A browser that keeps nothing (storage blocked or full) still gets the change, until the next reload.
const keep = (change: Kept) => { Object.assign(kept, change); try { localStorage.setItem('city-settings', JSON.stringify(kept)); } catch { /* see above */ } };
// Made by the first start(). Only stop() and arrange() can come before it.
let stage: Stage = null!, me: Play = null!, hud: Hud = null!, raf = 0, before = 0, counted = 0, touched = false;

// The card, the bar on the right and the floor cover some of the window: the city sits in what is left.
function arrange() {
  // Walking about, the whole window is theirs.
  if (me?.on) { stage.free = { x: 0, y: 0, w: innerWidth, h: innerHeight }; stage.size(); return; }
  const box = (q: string) => document.querySelector(q)!.getBoundingClientRect(), bar = box('#city-bar'), floor = box('.floor').top; let card = box('.card');
  // Either can be hidden, and then takes no room.
  if (away('card')) card = { right: 0, bottom: 0 } as DOMRect;
  const x = card.right, right = away('bar') ? innerWidth : bar.left;
  // Beside the card where there is room, or below it.
  stage.free = right - x > innerWidth * 0.35 ? { x, y: 0, w: right - x, h: floor } : { x: 0, y: card.bottom, w: innerWidth, h: Math.max(160, !away('bar') && bar.top > card.bottom ? bar.top - card.bottom : floor - card.bottom) };
  stage.size(); if (!touched) stage.fitCity(0.93);
}
// The × on the card and on the bar puts it away; a tab in the corner brings it back.
const root = document.documentElement, away = (what: string) => root.classList.contains(`city-no-${what}`);
for (const what of ['card', 'bar']) {
  const hide = $(`city-hide-${what}`), show = $(`city-show-${what}`);
  const put = (gone: boolean) => { root.classList.toggle(`city-no-${what}`, gone); (gone ? show : hide).focus({ preventScroll: true }); if (!touched) arrange(); };
  hide.addEventListener('click', () => put(true)); show.addEventListener('click', () => put(false));
}
// Walking about among the residents, and whoever else is.
function walk() { root.classList.add('city-playing'); touched = true; hud.start(); arrange(); }
function left(why: Why | null) {
  root.classList.remove('city-playing'); arrange(); if (!why) return;
  const note = Object.assign(document.createElement('div'), { id: 'city-said', className: 'panel', textContent: SORRY[why] }); note.setAttribute('role', 'status'); document.body.append(note); setTimeout(() => note.remove(), 6000);
}
function newDay() { stage.day = today(); stage.forget(); stage.city.show(stage.day, utc()); $('city-tomorrow').textContent = stage.tally(list); }
function frame(now: number) {
  raf = requestAnimationFrame(frame);
  // A new resident moves in at the minute the counter goes up.
  if (today() !== stage.day) newDay();
  if (now - counted > 500) { counted = now; stage.census(list); }
  stage.pace(now - before);
  const dt = Math.min(0.1, (now - before) / 1000); before = now;
  sound.hour(utc()); stage.frame(now, dt, utc(), { still: still && !me.on });
}
function start() {
  if (!stage) {
    stage = new Stage($('city'), $('city-bubble'), sound); stage.top = 16;
    stage.levelled = (q) => { level.options[0].textContent = `auto${stage.auto && innerWidth >= 400 ? ` (${q.name.toLowerCase()})` : ''}`; };
    me = new Play(stage, { link, left }); hud = new Hud(me); $('city-walk').addEventListener('click', walk);
    newDay(); setQuality();
    for (const e of ['pointerdown', 'wheel']) $('city').addEventListener(e, () => { touched = true; }, { passive: true });
    addEventListener('resize', () => { if (stage.on) arrange(); });
    Object.assign(window.cityTheme, { stage, me });
  }
  sound.setMusic(kept.music === true);   // heard from the first click on, as browsers have it
  stage.on = true; before = performance.now(); arrange(); link.open(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
// Nobody needs telling about a city they can't see.
let asleep: ReturnType<typeof setTimeout> | number = 0;
document.addEventListener('visibilitychange', () => { clearTimeout(asleep); if (!stage?.on) return; if (document.hidden) asleep = setTimeout(() => link.close(), 20000); else link.open(); });
function stop() { me?.stop(); cancelAnimationFrame(raf); clearTimeout(asleep); link.close(); if (stage) { stage.on = false; stage.held.clear(); stage.forget(); } sound.setMusic(false); }

function setQuality() { stage.auto = level.value === 'auto'; stage.paces = []; stage.slow = 0; stage.quality(stage.auto ? guess() : Number(level.value)); }
level.append(new Option('auto', 'auto'), ...LEVELS.map((q, k) => new Option(q.name.toLowerCase(), String(k))));
// Levels are kept by name, so adding one later doesn't shift what somebody chose.
level.addEventListener('change', () => { setQuality(); keep({ quality: LEVELS[Number(level.value)]?.name ?? 'auto' }); });
$('city-meows').addEventListener('change', (e) => { sound.meows = (e.target as HTMLInputElement).checked; keep({ meows: sound.meows }); });
$('city-music').addEventListener('change', (e) => { sound.setMusic((e.target as HTMLInputElement).checked); keep({ music: sound.music }); });
sound.changed = () => { $('city-music').checked = sound.music; };
// Set outright, as the browser may have kept these from before a reload.
const chosen = LEVELS.findIndex((q) => q.name === kept.quality);
level.value = chosen < 0 ? 'auto' : String(chosen); sound.meows = kept.meows !== false;
$('city-music').checked = kept.music === true; $('city-meows').checked = sound.meows;
window.cityTheme = { start, stop, sound, link };
