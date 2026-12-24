// The panel for choosing what you look like. Every change shows at once on the cat in the street.
import { CHOICES, newWho, catOf } from './looks.js';

const TITLES = { fur: 'Fur', hat: 'Hat', jumper: 'Jumper', ride: 'Car', paint: 'Paint' };
const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };

export function wardrobe(box, look, changed) {
  const name = make('b', { textContent: catOf(look).name });
  const set = (k, v) => { look[k] = v; changed({ ...look }); };
  const rows = Object.entries(CHOICES).map(([k, list]) => {
    const buttons = list.map(([value, title, colour], n) => {
      const b = make('button', { type: 'button', className: colour ? 'swatch' : '', textContent: colour ? '' : title, title: colour && title !== value ? `${title} ${n + 1}` : title });
      if (colour) { b.style.background = colour; b.setAttribute('aria-label', b.title); }
      b.setAttribute('aria-pressed', look[k] === value);
      b.onclick = () => { for (const o of buttons) o.setAttribute('aria-pressed', o === b); set(k, value); b.blur(); };
      return b;
    });
    return make('div', { className: 'pick' }, make('span', { textContent: TITLES[k] }), make('div', {}, ...buttons));
  });
  const again = make('button', { type: 'button', textContent: 'new name', onclick: () => { set('who', newWho()); name.textContent = catOf(look).name; again.blur(); } });
  box.replaceChildren(make('div', { className: 'who' }, name, again), ...rows);
}
