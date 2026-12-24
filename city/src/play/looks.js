// What somebody can look like: only things picked from these lists, never typed.
import { FURS, EXTRAS, MODELS } from '../models/models.js';
import { JUMPERS, PAINT, HALVES } from '../city/town.js';
import { nameOf } from '../city/names.js';

const HATS = { plain: 'no hat', bow: 'bow', beret: 'beret', strawHat: 'straw hat', flower: 'flower' };
export const CHOICES = {
  fur: Object.keys(FURS).map((k) => [k, k, FURS[k][0]]), hat: EXTRAS.map((k) => [k, HATS[k] ?? k]), jumper: JUMPERS.map((c) => [c, 'jumper', c]),
  ride: Object.keys(HALVES).map((k) => [k, MODELS[k][1].toLowerCase()]), paint: PAINT.map((c) => [c, 'paint', c]),
};
const any = (list) => list[Math.floor(Math.random() * list.length)][0];
const NAMES = 1e6;
export const newWho = () => Math.floor(Math.random() * NAMES);
export const chance = () => ({ ...Object.fromEntries(Object.keys(CHOICES).map((k) => [k, any(CHOICES[k])])), ride: 'car', who: newWho() });
// Something that says it is a look, as one, or null: whatever comes over the line is only ever from the lists.
export const lookOf = (l) => (l && Number.isInteger(l.who) && l.who >= 0 && l.who < NAMES && Object.keys(CHOICES).every((k) => CHOICES[k].some(([v]) => v === l[k])) ? Object.fromEntries([...Object.keys(CHOICES), 'who'].map((k) => [k, l[k]])) : null);
// How a look is drawn.
export const catOf = ({ fur, hat, jumper, ride, paint, who }) => ({ look: `cat-${fur}-${hat}`, a: jumper, ride, paint, name: nameOf(who), sc: 1, id: 0 });
