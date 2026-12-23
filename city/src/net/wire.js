// What the server and the browser say to each other. Both use this file, so they can't disagree; raise
// VERSION when anything here changes, and an old page will carry on by itself until it is reloaded.
//
// The server speaks first, with a hello in JSON: { v, day }. After that come moves, in binary: every
// resident who has moved since the last ones. And news, in JSON: what somebody is up to, when it changes.
export const VERSION = 1;
export const RATE = 10;              // how many moves a second

// What a resident is doing. Indoors: in a building. Stairs: on the way through one, to or from its roof.
export const INDOORS = 0, WALKS = 1, DRIVES = 2, WAITS = 3, STANDS = 4, NAPS = 5, STAIRS = 6;

const HEAD = 6, EACH = 12, FINE = 16, ROUND = 65536 / (Math.PI * 2);
// list: [{ id, mode, x, y, z, r, grow }]. time: the server's clock, in ms.
export function packMoves(time, list) {
  const d = new DataView(new ArrayBuffer(HEAD + list.length * EACH));
  d.setUint32(0, time); d.setUint16(4, list.length);
  list.forEach((s, k) => {
    const o = HEAD + k * EACH;
    d.setUint16(o, s.id); d.setUint8(o + 2, s.mode); d.setUint8(o + 3, Math.round(s.grow * 255));
    d.setInt16(o + 4, Math.round(s.x * FINE)); d.setInt16(o + 6, Math.round(s.z * FINE)); d.setUint16(o + 8, Math.round(Math.max(0, s.y) * FINE)); d.setUint16(o + 10, Math.round(s.r * ROUND) & 65535);
  });
  return d.buffer;
}
export function readMoves(buffer) {
  const d = new DataView(buffer), n = d.getUint16(4), list = [];
  for (let o = HEAD; o < HEAD + n * EACH; o += EACH) list.push({ id: d.getUint16(o), mode: d.getUint8(o + 2), grow: d.getUint8(o + 3) / 255, x: d.getInt16(o + 4) / FINE, z: d.getInt16(o + 6) / FINE, y: d.getUint16(o + 8) / FINE, r: d.getUint16(o + 10) / ROUND });
  return { time: d.getUint32(0), list };
}
// Would these two look the same once packed?
export const alike = (a, b) => !!a && a.mode === b.mode && Math.abs(a.x - b.x) < 0.03 && Math.abs(a.z - b.z) < 0.03 && Math.abs(a.y - b.y) < 0.03 && Math.abs(a.r - b.r) < 0.002 && Math.abs(a.grow - b.grow) < 0.004;
