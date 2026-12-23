// The test page: a day slider over the city, and a viewer for each model.
import * as THREE from 'three';
import { ModelView } from '../draw/modelview.js';
import { MODELS } from '../models/models.js';
import { Sound, TRACKS } from '../sound/sound.js';
import { Stage, LEVELS, guess } from '../draw/stage.js';
import { Play } from '../play/play.js';
import { Link } from '../net/link.js';
import { chance } from '../play/looks.js';
import { wardrobe } from '../play/wardrobe.js';
import { today as now_, date, utc } from '../city/time.js';

const $ = (id) => document.getElementById(id);
const MOST = 3650, today = now_();

// The address can set any of these, such as #day=365&hour=21&view=models&model=cottage
const asked = new URLSearchParams(location.hash.slice(1));
const num = (k, d) => (asked.has(k) ? Number(asked.get(k)) : d);
const state = { view: asked.get('view') ?? 'city', day: num('day', today), hour: num('hour', utc()), live: !asked.has('hour'), model: asked.get('model') ?? 'all', roll: 0, playing: false, cycle: false, still: asked.has('still') };

const sound = new Sound(), modelView = new ModelView();
const stage = new Stage($('view'), $('bubble'), sound, { others: { models: modelView }, picked: (name) => pick(name) }), { cams, city: cityView } = stage;
stage.levelled = (q) => { $('quality').options[0].textContent = `Auto${stage.auto ? ` (${q.name})` : ''}`; };
const forget = () => stage.forget();

// ---- the city -------------------------------------------------------------------------------
function showCity(options) {
  forget();
  cityView.show(state.day, state.hour, options);
  $('n').textContent = state.day.toLocaleString('en-GB');
  $('unit').textContent = state.day === 1 ? 'day' : 'days';
  $('when').textContent = date(state.day) + (state.day === today ? ' (today)' : '');
  $('tomorrow').textContent = stage.tally($('stats'));
  $('day').value = Math.sqrt((state.day - 1) / (MOST - 1)) * 1000;
  if (document.activeElement !== $('dayNumber')) $('dayNumber').value = state.day;
}

function fit() {
  const half = Math.tan(15 * Math.PI / 180), aspect = innerWidth / innerHeight, bare = document.body.classList.contains('bare');
  if (state.view === 'city') {
    stage.fitCity(num('near', 1), num('turn', 0.72), num('tilt', 0.6));
  } else {
    const { w, d, h } = modelView.frame, all = state.model === 'all', room = bare ? 1 : 0.76;
    const away = all ? Math.max(w / 2 / (half * aspect * room), d * 0.47 / (half * room)) : Math.max(w * 0.78 / (half * aspect * room), (h * 0.5 + w * 0.42) / (half * room)) * 1.12;
    stage.lookFrom(new THREE.Vector3(bare || innerWidth < 720 ? 0 : -away * half * aspect * 0.1, h * 0.45, all ? d * (bare ? -0.03 : 0.01) : 0), all ? 0 : num('turn', 0.6), all ? 0.85 : num('tilt', 0.36), away);
  }
}
function setDay(n, options) {
  state.day = Math.max(1, Math.min(MOST, Math.round(n) || 1));
  showCity(options);
}

// ---- the models -----------------------------------------------------------------------------
const listed = Object.keys(MODELS).filter((n) => MODELS[n][0]);
function showModels() {
  forget();
  modelView.show(state.model === 'all' ? listed : [state.model], state.roll);
  for (const b of $('list').querySelectorAll('button')) b.classList.toggle('on', b.dataset.model === state.model);
  $('tags').replaceChildren(...(state.model === 'all' ? modelView.labels : []).map((l) => {
    const t = document.createElement('button'); t.textContent = l.title; t.onclick = () => pick(l.name); l.tag = t; return t;
  }));
}
function pick(name) { state.model = name; showModels(); fit(); if (name !== 'all') sound.model(name); }
{
  const add = (name, title) => { const b = document.createElement('button'); b.dataset.model = name; b.textContent = title; b.onclick = () => pick(name); $('list').append(b); };
  add('all', 'All of them');
  let group = '';
  for (const name of listed) {
    if (MODELS[name][0] !== group) { group = MODELS[name][0]; const h = document.createElement('h3'); h.textContent = group; $('list').append(h); }
    add(name, MODELS[name][1]);
  }
}

// ---- walking about as yourself ----------------------------------------------------------------
let quiet = 0, look = chance();
const playing = (on) => { document.body.classList.toggle('playing', on); $('walk').textContent = on ? 'Stop walking' : 'Walk about'; $('walk').classList.toggle('on', on); $('told').hidden = true; };
const me = new Play(stage, { told: (text) => { $('told').textContent = text; $('told').hidden = false; clearTimeout(quiet); quiet = setTimeout(() => { $('told').hidden = true; }, 2200); }, left: () => playing(false) });
$('walk').onclick = () => { if (me.on) return me.stop(); play(false); wardrobe($('me'), look, (l) => { look = l; me.wear(l); }); playing(true); me.start(look); };

// ---- the shared city ------------------------------------------------------------------------
// Today, right now, from a server started with `npm run server`.
const link = new Link(asked.get('server') ?? 'ws://localhost:3400', { shared: (town) => stage.share(town), alone: () => stage.share(null) });
$('shared').onchange = (e) => {
  if (!e.target.checked) { link.close(); stage.share(null); return; }
  play(false); $('cycle').checked = state.cycle = false; $('live').checked = state.live = true; state.hour = utc(); setDay(today); link.open();
};

// ---- controls -------------------------------------------------------------------------------
function setView(v) {
  me.stop(); forget();
  state.view = stage.view = v; document.body.dataset.view = v; state.playing = false; play(false);
  for (const b of document.querySelectorAll('[data-go]')) b.classList.toggle('on', b.dataset.go === v);
  if (v === 'models') showModels(); else $('tags').replaceChildren();
  for (const k in cams) cams[k].orbit.enabled = k === v;
  if (!stage.cam.set) fit();
}
let playFrom = 0, moved = false, settled = 0;
function play(on) { state.playing = on; $('play').textContent = on ? 'Stop' : 'Grow'; playFrom = performance.now(); }
for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => setView(b.dataset.go);
let waiting = 0;
$('day').oninput = (e) => { play(false); const n = 1 + (e.target.value / 1000) ** 2 * (MOST - 1); cancelAnimationFrame(waiting); waiting = requestAnimationFrame(() => setDay(n)); };
$('dayNumber').oninput = (e) => { if (e.target.value) { play(false); setDay(Number(e.target.value)); } };
for (const n of [1, 7, 30, 100, today, 365, 1000, MOST]) {
  const b = document.createElement('button'); b.textContent = n === today ? `Today (${n})` : n.toLocaleString('en-GB'); b.onclick = () => { play(false); setDay(n); if (!me.on) fit(); }; $('jumps').append(b);
}
$('play').onclick = () => { if (!state.playing && state.day >= today) setDay(1); play(!state.playing); };
$('hour').oninput = (e) => { state.hour = Number(e.target.value); $('cycle').checked = $('live').checked = state.cycle = state.live = false; moved = true; };
$('live').onchange = (e) => { state.live = e.target.checked; if (state.live) { $('cycle').checked = state.cycle = false; moved = true; } };
$('quality').onchange = (e) => { stage.auto = e.target.value === 'auto'; stage.paces = []; stage.slow = 0; stage.quality(stage.auto ? guess() : Number(e.target.value)); };
$('meows').onchange = (e) => { sound.meows = e.target.checked; };
$('music').onclick = () => sound.setMusic(!sound.music);
$('skip').onclick = () => { const k = TRACKS.indexOf(sound.track); sound.music = true; sound.start(TRACKS[(k + 1) % TRACKS.length]); };
sound.changed = () => { $('music').textContent = sound.music ? 'Stop music' : 'Play music'; $('music').classList.toggle('on', sound.music); $('track').textContent = sound.music && sound.track ? `${sound.track[1]} by ${sound.track[2]} (${sound.track[3]})` : ''; };
$('cycle').onchange = (e) => { state.cycle = e.target.checked; if (state.cycle) $('live').checked = state.live = false; };
$('fit').onclick = () => { me.stop(); fit(); };
$('spin').onchange = (e) => { for (const k in cams) cams[k].orbit.autoRotate = e.target.checked; };
$('card').onchange = (e) => { $('mock').hidden = !e.target.checked; };
$('newest').onchange = (e) => { cityView.arrowOn = e.target.checked; };
$('repaint').onclick = () => { state.roll++; showModels(); };
$('hide').onclick = () => { const h = document.body.classList.toggle('bare'); $('hide').textContent = h ? 'Show controls' : 'Hide controls'; };

addEventListener('keydown', (e) => { if (e.key === 'h' && !me.on && !e.target.matches('input') && !e.ctrlKey) $('hide').click(); });
addEventListener('resize', () => stage.size());

// ---- running --------------------------------------------------------------------------------
let before = performance.now(), frames = 0, since = before;
window.work = { me, link, frames: 0, js: 0, sound, cityView, stage, renderer: stage.renderer, camera: () => stage.cam.camera };      // time spent in script, and a way in, for testing
function frame(now) {
  const began = performance.now();
  const dt = Math.min(0.1, (now - before) / 1000); if (state.playing) stage.paces = []; else stage.pace(now - before); before = now;
  if (state.playing) {
    const n = state.day + Math.floor((now - playFrom) / 70);
    if (n > state.day) { playFrom = now; setDay(Math.min(n, today), { growing: 5 }); fit(); if (state.day >= today) { play(false); setDay(today); } }
  }
  if (state.cycle) { state.hour = (state.hour + dt * 0.1) % 24; $('hour').value = state.hour; }
  if (state.live) { state.hour = utc(); if (now - since > 500) $('hour').value = state.hour; }
  $('clock').textContent = `${String(Math.floor(state.hour)).padStart(2, '0')}:${String(Math.floor(state.hour % 1 * 60)).padStart(2, '0')}${state.live ? ' UTC' : ''}`;
  // The time was dragged somewhere else: put everyone where they would be by then.
  if (moved && state.view === 'city' && now - settled > 200) { moved = false; settled = now; cityView.town.settle(state.hour); if (stage.chosen?.item) stage.choose(null); }
  document.body.classList.toggle('driving', me.on && me.player.driving);
  stage.frame(now, dt, state.hour, { still: state.still, light: state.view === 'models' && state.live ? 13 : state.hour });
  if (state.view === 'models') for (const l of modelView.labels) if (l.tag) {
    const p = l.at.clone().project(stage.cam.camera); l.tag.hidden = p.z > 1; l.tag.style.transform = `translate(${(p.x + 1) / 2 * innerWidth}px, ${(1 - p.y) / 2 * innerHeight}px) translate(-50%, 0)`;
  }
  frames++; window.work.frames++; window.work.js += performance.now() - began;
  if (now - since > 500) { if (state.view === 'city') stage.census($('stats')); sound.hour(state.hour); $('speed').textContent = `${Math.round(frames * 1000 / (now - since))} fps, ${stage.renderer.info.render.calls} draws, ${(stage.renderer.info.render.triangles / 1e6).toFixed(2)}M triangles`; frames = 0; since = now; }
  requestAnimationFrame(frame);
}
for (const [k, q] of [['auto', 'Auto'], ...LEVELS.map((q, k) => [k, q.name])]) $('quality').append(new Option(q.name ?? q, k));
if (asked.has('quality')) { stage.auto = false; $('quality').value = asked.get('quality'); }
stage.quality(num('quality', guess())); $('live').checked = state.live; $('hour').value = state.hour; $('mock').hidden = !asked.has('card'); $('card').checked = asked.has('card');
$('mockDays').textContent = today;
if (asked.has('bare')) $('hide').click();
setDay(state.day); setView(state.view);
if (asked.has('server')) $('shared').click();
requestAnimationFrame(frame);
