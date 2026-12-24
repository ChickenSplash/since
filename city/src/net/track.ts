import type { Spot } from '../city/layout.ts';

// Things heard about now and then over the line, shown moving smoothly. Everything is shown a moment
// late, part way between the last two things heard about it.
export class Track<S extends { time: number }> {
  beat!: number; samples!: S[]; behind!: number | null;
   // beat: how often, in ms, something is said about whatever is on the move
  constructor(beat: number) { Object.assign(this, { beat, samples: [], behind: null }); }
  // How far their clock is behind ours, going by whatever arrived quickest, but allowing for drift.
  clock(time: number, now: number) { const late = now - time; this.behind = this.behind === null || late < this.behind ? late : this.behind + (late - this.behind) * 0.01; }
  push(s: S) {
    const { samples, beat } = this, last = samples.at(-1); if (last && s.time <= last.time) return;
    // Nothing is said about what stays put: it was still where it was a beat ago.
    if (last && s.time - last.time > beat * 2.5) samples.push({ ...last, time: s.time - beat });
    samples.push(s); if (samples.length > 40) samples.splice(0, samples.length - 40);
  }
  // The two either side of a time, and how far it is between them. The second is missing once nothing newer is known.
  at(time: number): [before: S, after: S | undefined, k: number] { const s = this.samples; while (s.length > 1 && s[1].time <= time) s.shift(); const [a, b] = s; return [a, b, b && time > a.time ? (time - a.time) / (b.time - a.time) : 0]; }
}
const PI2 = Math.PI * 2;
export const round = (a: number, b: number) => { const d = (b - a) % PI2; return d > Math.PI ? d - PI2 : d < -Math.PI ? d + PI2 : d; };
// Somewhere part way between two places.
export const between = (a: Spot, b: Spot | null | undefined, k: number): Spot => (k ? { x: a.x + (b!.x - a.x) * k, y: a.y + (b!.y - a.y) * k, z: a.z + (b!.z - a.z) * k, r: a.r + round(a.r, b!.r) * k } : { x: a.x, y: a.y, z: a.z, r: a.r });
