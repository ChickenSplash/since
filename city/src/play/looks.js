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
export const newName = () => nameOf(Math.floor(Math.random() * 1e6));
export const chance = () => ({ ...Object.fromEntries(Object.keys(CHOICES).map((k) => [k, any(CHOICES[k])])), ride: 'car', name: newName() });
// How a look is drawn.
export const catOf = ({ fur, hat, jumper, ride, paint, name }) => ({ look: `cat-${fur}-${hat}`, a: jumper, ride, paint, name, sc: 1, id: 0 });
