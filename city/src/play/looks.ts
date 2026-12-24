// What somebody can look like: only things picked from these lists, never typed.
import { FURS, EXTRAS, MODELS } from '../models/models.ts';
import { JUMPERS, PAINT, HALVES } from '../city/town.ts';
import { nameOf } from '../city/names.ts';
import type { Extra, Fur, ModelName } from '../models/models.ts';
import type { Ride, Seen } from '../city/town.ts';
import type { Spot } from '../city/layout.ts';

export interface Look { fur: Fur; hat: Extra; jumper: string; ride: Ride; paint: string; who: number }
export type Choice = Exclude<keyof Look, 'who'>;
// How somebody by hand is drawn, whether they are at this screen or another.
export interface Drawn { look: ModelName; a: string; ride: Ride; paint: string; name: string; sc: number; id: number }
export interface ShownCar extends Spot { grow: number; lean: number }
export interface Guest extends Drawn, Spot {
  seen: Seen; seed: number; phase: number; gone: number; driving: boolean; air: boolean; moving: boolean; car: ShownCar | null;
  doing?: string; visitor?: number; hop?: number;
}

const HATS: Record<Extra, string> = { plain: 'no hat', bow: 'bow', beret: 'beret', strawHat: 'straw hat', flower: 'flower' };
// What there is of each: [value, title, colour]
export const CHOICES: Record<Choice, [value: string, title: string, colour?: string][]> = {
  fur: (Object.keys(FURS) as Fur[]).map((k) => [k, k, FURS[k][0]]), hat: EXTRAS.map((k) => [k, HATS[k] ?? k]), jumper: JUMPERS.map((c) => [c, 'jumper', c]),
  ride: (Object.keys(HALVES) as Ride[]).map((k) => [k, MODELS[k][1].toLowerCase()]), paint: PAINT.map((c) => [c, 'paint', c]),
};
const any = (list: [string, ...unknown[]][]) => list[Math.floor(Math.random() * list.length)][0];
const NAMES = 1e6;
export const newWho = () => Math.floor(Math.random() * NAMES);
export const chance = () => ({ ...Object.fromEntries((Object.keys(CHOICES) as Choice[]).map((k) => [k, any(CHOICES[k])])), ride: 'car', who: newWho() }) as Look;
// Something that says it is a look, as one, or null. The types are no help here: whatever comes over the line is only ever from the lists.
export type Claimed = Partial<Record<keyof Look, unknown>> | null | undefined;
export const lookOf = (l: Claimed) => (l && Number.isInteger(l.who) && (l.who as number) >= 0 && (l.who as number) < NAMES && (Object.keys(CHOICES) as Choice[]).every((k) => CHOICES[k].some(([v]) => v === l[k])) ? Object.fromEntries(([...Object.keys(CHOICES), 'who'] as (keyof Look)[]).map((k) => [k, l[k]])) as unknown as Look : null);
// How a look is drawn.
export const catOf = ({ fur, hat, jumper, ride, paint, who }: Look): Drawn => ({ look: `cat-${fur}-${hat}`, a: jumper, ride, paint, name: nameOf(who), sc: 1, id: 0 });
