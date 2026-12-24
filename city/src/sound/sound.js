// Meows and music. Everything clickable has a voice of its own: one of the recordings, at its own pitch.
// Who recorded what is in sounds/credits.txt. The music itself is with the site, in site/city/music.
import sweet from '../../sounds/meows/sweet.mp3'; import classic from '../../sounds/meows/classic.mp3'; import chirpy from '../../sounds/meows/chirpy.mp3';
import hello from '../../sounds/meows/hello.mp3'; import kitten from '../../sounds/meows/kitten.mp3'; import pleading from '../../sounds/meows/pleading.mp3';
import small from '../../sounds/meows/small.mp3'; import short from '../../sounds/meows/short.mp3'; import chatty from '../../sounds/meows/chatty.mp3';
import baby from '../../sounds/meows/baby.mp3'; import high from '../../sounds/meows/high.mp3'; import lucky from '../../sounds/meows/lucky.mp3';
import little from '../../sounds/meows/little.mp3'; import round from '../../sounds/meows/round.mp3'; import close from '../../sounds/meows/close.mp3';
import hungry from '../../sounds/meows/hungry.mp3'; import polite from '../../sounds/meows/polite.mp3'; import trill from '../../sounds/meows/trill.mp3'; import purr from '../../sounds/meows/purr.mp3';
import { voiceOf } from './voices.js';
import { hash } from '../city/city.js';

const CLIPS = { sweet, classic, chirpy, hello, kitten, pleading, small, short, chatty, baby, high, lucky, little, round, close, hungry, polite, trill, purr };
export const TRACKS = [
  ['cozy-puzzle-1', 'Cozy Puzzle 1', 'MintoDog', 'day'], ['cozy-puzzle-3', 'Cozy Puzzle 3', 'MintoDog', 'day'], ['cozy-stage-select', 'Cozy Puzzle Stage Select', 'MintoDog', 'day'],
  ['good-morning', 'Good Morning', 'Cakeflaps', 'day'], ['hot-springs-town', 'Hot Springs Town', 'Kistol', 'day'],
  ['cozy-puzzle-2', 'Cozy Puzzle 2', 'MintoDog', 'night'], ['cozy-title', 'Cozy Puzzle Title', 'MintoDog', 'night'], ['apple-cider', 'Apple Cider', 'Zane Little Music', 'night'],
];

export class Sound {
  // from: where the music is kept
  constructor(from = '../site/city/music/') { this.from = from; this.meows = true; this.music = false; this.ready = new Map(); this.level = 0.35; this.track = null; }
  // Browsers only allow sound once somebody has clicked, so this runs on the first click.
  wake() {
    if (!this.context) {
      this.context = new AudioContext();
      this.out = this.context.createGain(); this.out.gain.value = 0.55; this.out.connect(this.context.destination);
      for (const k in CLIPS) this.ready.set(k, this.context.decodeAudioData(CLIPS[k].slice().buffer));
    }
    if (this.context.state === 'suspended') this.context.resume();
    if (this.music && !this.player) this.next();
  }
  // over: true lets it sound along with whatever else is
  async play(clip, rate, loud = 1, over = false) {
    if (!this.meows || !this.context) return;
    const buffer = await this.ready.get(clip), s = this.context.createBufferSource(), g = this.context.createGain();
    s.buffer = buffer; s.playbackRate.value = rate * (0.98 + Math.random() * 0.04);                    // never quite the same twice
    g.gain.value = loud; s.connect(g).connect(this.out);
    if (over) { s.start(); return; }
    if (this.last) this.last.gain.setTargetAtTime(0, this.context.currentTime, 0.04);                  // one at a time
    this.last = g; s.start(); this.played = { clip, rate };
  }
  model(name) { const v = voiceOf(name); this.play(v.clip, v.rate, v.loud); }
  cat(cat) {
    if (cat.asleep) return this.play('purr', 0.9 + hash(cat.id, 64) * 0.4, 0.9);
    const v = voiceOf(cat.look); this.play(v.clip, v.rate * (cat.sc < 0.8 ? 1.22 : 1) * (0.95 + hash(cat.id, 64) * 0.1), v.loud);
  }

  // A resident crying out in the street, or honking. Not more than a few at once.
  call(cat, loud) {
    const now = performance.now(); this.recent = (this.recent ?? []).filter((t) => now - t < 1200); if (this.recent.length >= 3) return; this.recent.push(now);
    const v = voiceOf(cat.car?.edge ? cat.ride : cat.look); this.play(v.clip, v.rate * 1.08, v.loud * loud, true);
  }

  // ---- music ------------------------------------------------------------------------------------
  hour(h) { this.when = h >= 19.5 || h < 6.5 ? 'night' : 'day'; }
  next() {
    const now = TRACKS.filter((t) => t[3] === (this.when ?? 'day') && t !== this.track);
    this.start(now[Math.floor(Math.random() * now.length)]);
  }
  start(track) {
    this.stop(); this.track = track;
    const a = this.player = new Audio(`${this.from}${track[0]}.mp3`);
    a.volume = this.level; a.onended = () => { this.player = null; setTimeout(() => { if (this.music && !this.player) this.next(); }, 4000); };
    a.play().catch(() => { if (this.player === a) this.player = null; });
    this.changed?.();
  }
  stop() { if (this.player) { this.player.onended = null; this.player.pause(); this.player = null; } }
  setMusic(on) { this.music = on; if (!on) this.stop(); else if (this.context) this.next(); this.changed?.(); }
}
