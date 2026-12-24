// What the server and the browser say to each other. Both use this file, so they can't disagree; raise
// VERSION when anything here changes, and an old page will carry on by itself until it is reloaded.
//
// The server speaks first, in JSON unless it says otherwise:
//   { hello: { v, day } }        once
//   { news: [[id, doing, lot]] } what residents are up to, when it changes
//   { calls: [id] }              residents who have just meowed or honked at somebody
//   { visitors: [[id, look]] }   people who have joined, or changed; { gone: [id] } those who have left
//   moves, in binary             every resident who has moved since the last ones, RATE times a second
//   states, in binary            every visitor who has, twice as often
// A browser only watches until it sends { look }, to join in. The answer is { you: id }, or { sorry: 'full' }.
// Then it sends its own state, in binary, as it goes, and { bye } to stop. { back: state } puts it somewhere,
// after a move that can't be right, and { sorry: 'idle' } shows out somebody who has gone away.
import type { Spot } from '../city/layout.ts';
import type { Look } from '../play/looks.ts';

export type News = [id: number, doing: string, lot: number | null];
export type Why = 'full' | 'idle';
// Any of these at once, or several.
export interface ServerSays { hello?: { v: number; day: number }; news?: News[]; calls?: number[]; visitors?: [id: number, look: Look][]; gone?: number[]; you?: number; back?: State; sorry?: Why }
export interface PageSays { look?: Look; bye?: true }

export const VERSION = 2;
export const RATE = 10;              // how many moves a second
export const PEOPLE = 20;            // and states

// What a resident is doing. Indoors: in a building. Stairs: on the way through one, to or from its roof.
export const INDOORS = 0, WALKS = 1, DRIVES = 2, WAITS = 3, STANDS = 4, NAPS = 5, STAIRS = 6;

// mode: one of the above. grow: how far a car has unfolded, 0 to 1.
export interface Move extends Spot { id: number; mode: number; grow: number }

const MOVES = 1, STATES = 2, HEAD = 7, EACH = 12, STATE = 23, FINE = 16, ROUND = 65536 / (Math.PI * 2);
const putAt = (d: DataView, o: number, { x, y, z, r }: Spot) => { d.setInt16(o, Math.round(x * FINE)); d.setInt16(o + 2, Math.round(z * FINE)); d.setUint16(o + 4, Math.round(Math.max(0, y) * FINE)); d.setUint16(o + 6, Math.round(r * ROUND) & 65535); };
const getAt = (d: DataView, o: number): Spot => ({ x: d.getInt16(o) / FINE, z: d.getInt16(o + 2) / FINE, y: d.getUint16(o + 4) / FINE, r: d.getUint16(o + 6) / ROUND });
const head = (kind: number, time: number, n: number, each: number) => { const d = new DataView(new ArrayBuffer(HEAD + n * each)); d.setUint8(0, kind); d.setUint32(1, time); d.setUint16(5, n); return d; };
export const isStates = (buffer: ArrayBuffer) => new DataView(buffer).getUint8(0) === STATES;

// time: the server's clock, in ms.
export function packMoves(time: number, list: Move[]) {
  const d = head(MOVES, time, list.length, EACH);
  list.forEach((s, k) => { const o = HEAD + k * EACH; d.setUint16(o, s.id); d.setUint8(o + 2, s.mode); d.setUint8(o + 3, Math.round(s.grow * 255)); putAt(d, o + 4, s); });
  return d.buffer;
}
export function readMoves(buffer: ArrayBuffer) {
  const d = new DataView(buffer), n = d.getUint16(5), list: Move[] = [];
  for (let o = HEAD; o < HEAD + n * EACH; o += EACH) list.push({ id: d.getUint16(o), mode: d.getUint8(o + 2), grow: d.getUint8(o + 3) / 255, ...getAt(d, o + 4) });
  return { time: d.getUint32(1), list };
}
// Would these two look the same once packed?
export const alike = (a: Move | undefined, b: Move) => !!a && a.mode === b.mode && Math.abs(a.x - b.x) < 0.03 && Math.abs(a.z - b.z) < 0.03 && Math.abs(a.y - b.y) < 0.03 && Math.abs(a.r - b.r) < 0.002 && Math.abs(a.grow - b.grow) < 0.004;

// Somebody about by hand. time is their own clock, so how long it took to arrive doesn't show.
export interface State extends Spot { time: number; driving: boolean; air: boolean; moving: boolean; car: (Spot & { grow: number; lean: number }) | null }
function putState(d: DataView, o: number, s: State) {
  d.setUint32(o, s.time); d.setUint8(o + 4, ((s.driving && 1) as number) | ((s.air && 2) as number) | ((s.moving && 4) as number) | ((s.car && 8) as number)); putAt(d, o + 5, s);
  if (s.car) { putAt(d, o + 13, s.car); d.setUint8(o + 21, Math.round(Math.max(0, Math.min(1, s.car.grow)) * 255)); d.setInt8(o + 22, Math.max(-127, Math.min(127, Math.round(s.car.lean * 500)))); }
}
function getState(d: DataView, o: number): State {
  const f = d.getUint8(o + 4);
  return { time: d.getUint32(o), driving: !!(f & 1), air: !!(f & 2), moving: !!(f & 4), ...getAt(d, o + 5), car: f & 8 ? { ...getAt(d, o + 13), grow: d.getUint8(o + 21) / 255, lean: d.getInt8(o + 22) / 500 } : null };
}
export const packState = (s: State) => { const d = new DataView(new ArrayBuffer(STATE)); putState(d, 0, s); return d.buffer; };
export const readState = (buffer: ArrayBuffer) => (buffer.byteLength === STATE ? getState(new DataView(buffer), 0) : null);
export function packStates(time: number, list: [id: number, state: State][]) { const d = head(STATES, time, list.length, STATE + 2); list.forEach(([id, s], k) => { const o = HEAD + k * (STATE + 2); d.setUint16(o, id); putState(d, o + 2, s); }); return d.buffer; }
export function readStates(buffer: ArrayBuffer) { const d = new DataView(buffer), n = d.getUint16(5), list: [id: number, state: State][] = []; for (let k = 0; k < n; k++) { const o = HEAD + k * (STATE + 2); list.push([d.getUint16(o), getState(d, o + 2)]); } return list; }
