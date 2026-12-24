// What is on the screen while walking about: buttons to leave and to change clothes, the keys, and on a
// touch screen a thumb stick and buttons. The same on the test page and the live one: how it looks is in
// site/city/play.css.
import { wardrobe } from './wardrobe.ts';
import { chance } from './looks.ts';
import type { Look } from './looks.ts';
import type { Play } from './play.ts';
import type { Why } from '../net/wire.ts';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...inside: (Node | string)[]) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const WALKS = [['WASD', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['E', 'your car']], DRIVES = [['WASD', 'drive'], ['Space', 'brake'], ['E', 'get out']], ALWAYS = [['Q', 'meow'], ['drag', 'look round'], ['Esc', 'leave']];

export class Hud {
  play: Play; look: Look; quiet: ReturnType<typeof setTimeout> | number; held?: number | null;        // held: the finger on the thumb stick
  said: HTMLElement; dress: HTMLElement; stick: HTMLElement; jump: HTMLElement; car: HTMLElement; box: HTMLElement;
  constructor(play: Play, parent = document.body) {
    this.play = play; this.look = chance(); this.quiet = 0;
    const button = (name: string, text: string, act: () => void) => { const b = make('button', { type: 'button', className: `hud-${name}`, textContent: text }); b.onclick = () => { act(); b.blur(); }; return b; };
    // Held rather than clicked, so a thumb that slides a little still counts, and two can be down at once.
    const held = (name: string, down: () => void, up = () => {}) => { const b = make('button', { type: 'button', className: `hud-${name}` }); b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); down(); }; b.onpointerup = b.onpointercancel = () => { b.classList.remove('down'); up(); }; b.oncontextmenu = (e) => e.preventDefault(); b.tabIndex = -1; return b; };
    const keys = (list: string[][], kind: string) => list.map(([k, what]) => make('span', { className: kind }, make('kbd', { textContent: k }), ` ${what}`));
    this.said = make('div', { className: 'hud-told hud-box', hidden: true }); this.said.setAttribute('role', 'status');
    this.dress = make('section', { className: 'hud-dress hud-box' }); this.dress.setAttribute('aria-label', 'What you look like');
    this.stick = make('div', { className: 'hud-stick' }, make('i')); this.jump = held('jump', () => { play.jump = true; }, () => { play.jump = false; }); this.car = held('car', () => { play.use = true; });
    const meow = held('meow', () => play.meow()); meow.textContent = 'meow';
    this.box = make('div', { className: 'hud', hidden: true },
      make('div', { className: 'hud-top' }, button('leave', 'leave', () => play.stop()), button('clothes', 'your look', () => this.box.classList.toggle('dressing'))),
      this.dress, make('div', { className: 'hud-keys hud-box' }, ...keys(WALKS, 'on-foot'), ...keys(DRIVES, 'by-car'), ...keys(ALWAYS, '')),
      this.said, this.stick, make('div', { className: 'hud-buttons' }, meow, this.car, this.jump));
    parent.append(this.box); this.thumb();
    play.told = (text) => this.tell(text); play.changed = () => this.refresh();
    // Whichever was used last: a laptop can have both.
    this.touch(matchMedia('(pointer: coarse)').matches);
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.touch(true); }); addEventListener('keydown', (e) => { if (play.on && /^[wasd]$|^Arrow/i.test(e.key)) this.touch(false); });
  }
  touch(on: boolean) { this.box.classList.toggle('touch', on); }
  start() {
    wardrobe(this.dress, this.look, (l) => { this.look = l; this.play.wear(l); });
    this.box.classList.toggle('dressing', innerWidth > 900 && innerHeight > 620); this.play.start(this.look);
  }
  refresh() {
    const { on, driving } = this.play; this.box.hidden = !on; this.box.classList.toggle('driving', driving); if (!on) { this.rest(); this.play.jump = false; }
    this.jump.textContent = driving ? 'brake' : 'jump'; this.car.textContent = driving ? 'get out' : 'car';
  }
  tell(text: string) { this.said.textContent = text; this.said.hidden = false; clearTimeout(this.quiet); this.quiet = setTimeout(() => { this.said.hidden = true; }, 2400); }

  rest() { this.held = null; Object.assign(this.play.stick, { x: 0, y: 0 }); (this.stick.firstChild as HTMLElement).style.transform = ''; }
  thumb() {
    const { stick } = this, move = (e: PointerEvent) => {
      if (e.pointerId !== this.held) return; const b = stick.getBoundingClientRect(), r = b.width * 0.36; let x = (e.clientX - b.left - b.width / 2) / r, y = (e.clientY - b.top - b.height / 2) / r;
      const far = Math.hypot(x, y); if (far > 1) { x /= far; y /= far; } (stick.firstChild as HTMLElement).style.transform = `translate(${x * r}px, ${y * r}px)`;
      Object.assign(this.play.stick, far < 0.14 ? { x: 0, y: 0 } : { x, y: -y });
    };
    stick.onpointerdown = (e) => { e.preventDefault(); if (this.held != null) return; this.held = e.pointerId; stick.setPointerCapture(e.pointerId); move(e); };
    stick.onpointermove = move; stick.onpointerup = stick.onpointercancel = (e) => { if (e.pointerId === this.held) this.rest(); }; stick.oncontextmenu = (e) => e.preventDefault();
  }
}
// What to say when somebody is shown out.
export const SORRY: Record<Why, string> = { full: 'The streets are full just now, but you can still watch. Try again in a bit.', idle: 'You were away for a while, so you went home.' };
