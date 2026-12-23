// Which meow each model has. Small things are high, big things are low, and no two are alike.
import { BEDS } from '../city/city.js';
import { MODELS, FURS } from '../models/models.js';

const HIGH = ['kitten', 'baby', 'little', 'small', 'chirpy', 'lucky', 'high', 'polite'], MIDDLE = ['sweet', 'hello', 'chatty', 'pleading', 'round', 'close', 'short', 'classic'], LOW = ['sweet', 'classic', 'round', 'hungry', 'short', 'hello'];
const COATS = { ginger: ['hello', 1], grey: ['sweet', 1.08], black: ['chatty', 0.98], white: ['little', 1.06], calico: ['lucky', 1.1], siamese: ['pleading', 0.94], tuxedo: ['round', 1.12], cocoa: ['chirpy', 0.96] };
const EARS = ['plain', 'bow', 'beret', 'strawHat', 'flower'], voices = new Map();
// Nudges the pitch until nothing else sounds the same.
const give = (name, clip, rate) => { while ([...voices.values()].some((v) => v.clip === clip && Math.abs(v.rate / rate - 1) < 0.014)) rate *= 1.015; voices.set(name, { clip, rate, loud: 1 }); };
// Takes the clips in turn, moving on to another pitch each time round.
const deal = (names, clips, from, step) => names.forEach((n, k) => give(n, clips[k % clips.length], from + Math.floor(k / clips.length) * step + (k % clips.length) * 0.012));
const group = (g) => Object.keys(MODELS).filter((n) => MODELS[n][0] === g), sleeps = (a, b) => Object.keys(BEDS).filter((n) => BEDS[n] >= a && BEDS[n] <= b);
deal(sleeps(1, 2), HIGH, 1.22, 0.1); deal(sleeps(3, 5), MIDDLE, 1.02, 0.13); deal(sleeps(10, 20), LOW, 0.7, 0.1);
deal(group('Shops'), MIDDLE, 1.3, 0.14); deal(group('Parks'), HIGH, 0.98, 0.1); deal(group('Landmarks'), LOW, 0.56, 0.06);
deal([...group('Vehicles'), ...group('Building sites')], ['trill', 'trill', 'close', 'polite'], 0.8, 0.17);
deal(group('Street and meadow'), ['trill', 'small', 'high'], 1.36, 0.12);
Object.keys(FURS).forEach((fur, n) => {
  EARS.forEach((e, k) => give(`cat-${fur}-${e}`, COATS[fur][0], COATS[fur][1] * (0.9 + k * 0.055)));
  give(`loaf-${fur}`, 'purr', 0.86 + n * 0.05);
});
export const voiceOf = (name) => voices.get(name) ?? { clip: 'sweet', rate: 1, loud: 1 };
export const allVoices = voices;
