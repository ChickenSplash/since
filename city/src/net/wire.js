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
export const VERSION = 2;
export const RATE = 10;              // how many moves a second
export const PEOPLE = 20;            // and states

// What a resident is doing. Indoors: in a building. Stairs: on the way through one, to or from its roof.
export const INDOORS = 0, WALKS = 1, DRIVES = 2, WAITS = 3, STANDS = 4, NAPS = 5, STAIRS = 6;

const MOVES = 1, STATES = 2, HEAD = 7, EACH = 12, STATE = 23, FINE = 16, ROUND = 65536 / (Math.PI * 2);
const putAt = (d, o, { x, y, z, r }) => { d.setInt16(o, Math.round(x * FINE)); d.setInt16(o + 2, Math.round(z * FINE)); d.setUint16(o + 4, Math.round(Math.max(0, y) * FINE)); d.setUint16(o + 6, Math.round(r * ROUND) & 65535); };
const getAt = (d, o) => ({ x: d.getInt16(o) / FINE, z: d.getInt16(o + 2) / FINE, y: d.getUint16(o + 4) / FINE, r: d.getUint16(o + 6) / ROUND });
const head = (kind, time, n, each) => { const d = new DataView(new ArrayBuffer(HEAD + n * each)); d.setUint8(0, kind); d.setUint32(1, time); d.setUint16(5, n); return d; };
export const isStates = (buffer) => new DataView(buffer).getUint8(0) === STATES;

// list: [{ id, mode, x, y, z, r, grow }]. time: the server's clock, in ms.
export function packMoves(time, list) {
  const d = head(MOVES, time, list.length, EACH);
  list.forEach((s, k) => { const o = HEAD + k * EACH; d.setUint16(o, s.id); d.setUint8(o + 2, s.mode); d.setUint8(o + 3, Math.round(s.grow * 255)); putAt(d, o + 4, s); });
  return d.buffer;
}
export function readMoves(buffer) {
  const d = new DataView(buffer), n = d.getUint16(5), list = [];
  for (let o = HEAD; o < HEAD + n * EACH; o += EACH) list.push({ id: d.getUint16(o), mode: d.getUint8(o + 2), grow: d.getUint8(o + 3) / 255, ...getAt(d, o + 4) });
  return { time: d.getUint32(1), list };
}
// Would these two look the same once packed?
export const alike = (a, b) => !!a && a.mode === b.mode && Math.abs(a.x - b.x) < 0.03 && Math.abs(a.z - b.z) < 0.03 && Math.abs(a.y - b.y) < 0.03 && Math.abs(a.r - b.r) < 0.002 && Math.abs(a.grow - b.grow) < 0.004;

// Somebody about by hand: { time, x, y, z, r, driving, air, moving, car: { x, y, z, r, grow, lean } or null }.
// time is their own clock, so how long it took to arrive doesn't show.
function putState(d, o, s) {
  d.setUint32(o, s.time); d.setUint8(o + 4, (s.driving && 1) | (s.air && 2) | (s.moving && 4) | (s.car && 8)); putAt(d, o + 5, s);
  if (s.car) { putAt(d, o + 13, s.car); d.setUint8(o + 21, Math.round(Math.max(0, Math.min(1, s.car.grow)) * 255)); d.setInt8(o + 22, Math.max(-127, Math.min(127, Math.round(s.car.lean * 500)))); }
}
function getState(d, o) {
  const f = d.getUint8(o + 4);
  return { time: d.getUint32(o), driving: !!(f & 1), air: !!(f & 2), moving: !!(f & 4), ...getAt(d, o + 5), car: f & 8 ? { ...getAt(d, o + 13), grow: d.getUint8(o + 21) / 255, lean: d.getInt8(o + 22) / 500 } : null };
}
export const packState = (s) => { const d = new DataView(new ArrayBuffer(STATE)); putState(d, 0, s); return d.buffer; };
export const readState = (buffer) => (buffer.byteLength === STATE ? getState(new DataView(buffer), 0) : null);
// list: [[id, state]]
export function packStates(time, list) { const d = head(STATES, time, list.length, STATE + 2); list.forEach(([id, s], k) => { const o = HEAD + k * (STATE + 2); d.setUint16(o, id); putState(d, o + 2, s); }); return d.buffer; }
export function readStates(buffer) { const d = new DataView(buffer), n = d.getUint16(5), list = []; for (let k = 0; k < n; k++) { const o = HEAD + k * (STATE + 2); list.push([d.getUint16(o), getState(d, o + 2)]); } return list; }
