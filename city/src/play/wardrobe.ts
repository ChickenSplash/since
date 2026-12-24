// The panel for choosing what you look like. Every change shows at once on the cat in the street.
import { CHOICES, newWho, catOf } from './looks.ts';
import type { Choice, Look } from './looks.ts';

const TITLES: Record<Choice, string> = { fur: 'Fur', hat: 'Hat', jumper: 'Jumper', ride: 'Car', paint: 'Paint' };
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...inside: (Node | string)[]) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };

export function wardrobe(box: HTMLElement, look: Look, changed: (look: Look) => void) {
  const name = make('b', { textContent: catOf(look).name });
  const set = <K extends keyof Look>(k: K, v: Look[K]) => { look[k] = v; changed({ ...look }); };
  const rows = (Object.entries(CHOICES) as [Choice, typeof CHOICES[Choice]][]).map(([k, list]) => {
    const buttons: HTMLButtonElement[] = list.map(([value, title, colour], n) => {
      const b = make('button', { type: 'button', className: colour ? 'swatch' : '', textContent: colour ? '' : title, title: colour && title !== value ? `${title} ${n + 1}` : title });
      if (colour) { b.style.background = colour; b.setAttribute('aria-label', b.title); }
      b.setAttribute('aria-pressed', (look[k] === value) as unknown as string);
      b.onclick = () => { for (const o of buttons) o.setAttribute('aria-pressed', (o === b) as unknown as string); set(k, value as Look[Choice]); b.blur(); };
      return b;
    });
    return make('div', { className: 'pick' }, make('span', { textContent: TITLES[k] }), make('div', {}, ...buttons));
  });
  const again: HTMLButtonElement = make('button', { type: 'button', textContent: 'new name', onclick: () => { set('who', newWho()); name.textContent = catOf(look).name; again.blur(); } });
  box.replaceChildren(make('div', { className: 'who' }, name, again), ...rows);
}
