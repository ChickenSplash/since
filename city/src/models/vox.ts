// A small voxel canvas and the mesher that turns it into triangles.
// Faces between voxels are dropped, flat runs of one colour are merged, and corners are darkened
// (ambient occlusion) so the blocks read as solid.
import { BufferAttribute, BufferGeometry, Color } from 'three';

// What a voxel's colour does. Tints are multiplied by a colour each instance brings, so one mesh
// makes many differently painted houses. Windows light up at night, each on its own.
export const KIND = { plain: 0, tintA: 1, tintB: 2, window: 3, lamp: 5, tail: 6 };

// A colour's name, as colour() reads it, or its number once it has one. null: nothing there.
export type Colour = string | number;
export type Rows = readonly string[];           // a picture, one character per voxel
export type Spot = [x: number, z: number, facing: number];
export type Nap = [x: number, y: number, z: number, facing: number];

const SHADE = [0.56, 0.74, 0.88, 1];

export class Vox {
  w!: number; h!: number; d!: number; scale!: number;
  data: Uint16Array; palette: ({ rgb: number[]; kind: number } | null)[]; known: Map<string, number>; windows: number;
  mid: number[]; spots: Spot[]; naps: Nap[];
  floating?: boolean;              // nothing under it, so its underside shows
  entry?: [x: number, z: number];  // where its door is

  // scale: world units per voxel. The model stands on y = 0, centred on x and z.
  constructor(w: number, h: number, d: number, scale = 1) {
    Object.assign(this, { w, h, d, scale });
    this.data = new Uint16Array(w * h * d);
    this.palette = [null];
    this.known = new Map();
    this.windows = 0;
    this.mid = [w / 2, d / 2];      // what ends up over the origin
    this.spots = [];               // where a resident can stand: [x, z, facing] in world units
    this.naps = [];                // where one can curl up: [x, y, z, facing], y from the lot's ground
  }

  // '#rrggbb', or 'A' / 'B' for a tint with an optional brightness, such as 'A.9'.
  colour(c: Colour) {
    if (typeof c === 'number') return c;
    let index = this.known.get(c);
    if (index === undefined) {
      const kind = c[0] === 'A' ? KIND.tintA : c[0] === 'B' ? KIND.tintB : c[0] === '*' ? KIND.lamp : c[0] === '!' ? KIND.tail : KIND.plain;
      let rgb: number[];
      if (kind === KIND.tintA || kind === KIND.tintB) {
        const v = c.length > 1 ? Number(c.slice(1)) : 1;
        rgb = [v, v, v];
      } else {
        rgb = new Color(kind === KIND.plain ? c : c.slice(1)).toArray();
      }
      index = this.palette.push({ rgb, kind }) - 1;
      this.known.set(c, index);
    }
    return index;
  }

  // A new pane of glass, lit or dark as one.
  pane(c = '#8ccbe6') {
    this.windows++;
    return this.palette.push({ rgb: new Color(c).toArray(), kind: KIND.window + ((this.windows * 0.618) % 1) * 0.98 }) - 1;
  }

  set(x: number, y: number, z: number, c: Colour | null) {
    if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.h || z >= this.d) return;
    this.data[(y * this.d + z) * this.w + x] = c === null ? 0 : this.colour(c);
  }

  get(x: number, y: number, z: number) {
    if (x < 0 || y < 0 || z < 0 || x >= this.w || y >= this.h || z >= this.d) return 0;
    return this.data[(y * this.d + z) * this.w + x];
  }

  // Both corners included.
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: Colour | null) {
    if (c !== null) c = this.colour(c);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, c);
    return this;
  }

  // A picture, one character per voxel, standing up and facing the front.
  picture(x: number, y: number, z: number, rows: Rows, key: Record<string, Colour>, thick = 1) {
    rows.forEach((row, r) => [...row].forEach((ch, i) => {
      if (key[ch]) for (let t = 0; t < thick; t++) this.set(x + i, y + rows.length - 1 - r, z - t, key[ch]);
    }));
    return this;
  }

  // How high the top voxel reaches, in world units.
  get top() {
    const layer = this.w * this.d; let y = this.h;
    while (y > 1) { let any = false; for (let i = (y - 1) * layer; i < y * layer; i++) if (this.data[i]) { any = true; break; } if (any) break; y--; }
    return y;
  }

  // A copy with a border of empty air, so neighbours can be read without checking for the edges.
  padded(top: number) {
    const { w, d, data } = this, W = w + 2, D = d + 2, out = new Uint16Array(W * D * (top + 2));
    for (let y = 0; y < top; y++) for (let z = 0; z < d; z++) { const from = (y * d + z) * w; out.set(data.subarray(from, from + w), ((y + 1) * D + z + 1) * W + 1); }
    return out;
  }

  // The same thing in voxels twice the size, for seeing from further away. Each takes the commonest
  // colour among the eight it stands for, and what shows on the outside counts most.
  half() {
    const { w, d } = this, top = this.top, v = new Vox((w + 1) >> 1, (top + 1) >> 1, (d + 1) >> 1, this.scale * 2), P = this.padded(top), W = w + 2, Y = W * (d + 2);
    v.palette = this.palette; v.known = this.known; v.floating = this.floating; v.mid = this.mid.map((m) => m / 2);
    const ids = new Uint16Array(8), votes = new Uint8Array(8);
    for (let y = 0; y < v.h; y++) for (let z = 0; z < v.d; z++) for (let x = 0; x < v.w; x++) {
      let kinds = 0, full = 0;
      for (let k = 0; k < 8; k++) {
        const a = x * 2 + (k & 1), b = y * 2 + ((k >> 1) & 1), c = z * 2 + (k >> 2); if (a >= w || b >= top || c >= d) continue;
        const i = (b + 1) * Y + (c + 1) * W + a + 1, id = P[i]; if (!id) continue; full++;
        const n = P[i + 1] && P[i - 1] && P[i + W] && P[i - W] && P[i + Y] && (b === 0 || P[i - Y]) ? 1 : 4;
        let q = 0; while (q < kinds && ids[q] !== id) q++; if (q === kinds) { ids[q] = id; votes[q] = 0; kinds++; } votes[q] += n;
      }
      if (full < 2) continue;
      let best = 0; for (let q = 1; q < kinds; q++) if (votes[q] > votes[best]) best = q;
      v.data[(y * v.d + z) * v.w + x] = ids[best];
    }
    return v;
  }

  mesh() {
    const { w, d, scale, palette } = this, top = this.top, P = this.padded(top), W = w + 2, Y = W * (d + 2);
    const dims = [w, top, d], step = [1, Y, W], origin = Y + W + 1, [mx, mz] = this.mid;
    const quads: number[] = [];                            // axis, dir, slice, i, j, wide, tall, mask: eight numbers each
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3, U = dims[u], V = dims[v], su = step[u], sv = step[v], mask = new Int32Array(U * V);
      for (const dir of [1, -1]) {
        const out = dir * step[axis];
        // Nothing sees the underside of what stands on the ground.
        for (let s = axis === 1 && dir === -1 && !this.floating ? 1 : 0; s < dims[axis]; s++) {
          let any = false;
          for (let j = 0; j < V; j++) for (let i = 0, a = origin + s * step[axis] + j * sv; i < U; i++, a += su) {
            const c = P[a], q = a + out;
            if (!c || P[q]) { mask[j * U + i] = 0; continue; }
            const l = P[q - su] ? 1 : 0, r = P[q + su] ? 1 : 0, b = P[q - sv] ? 1 : 0, t = P[q + sv] ? 1 : 0;
            mask[j * U + i] = (c << 8) | (l && b ? 0 : 3 - l - b - (P[q - su - sv] ? 1 : 0)) | ((r && b ? 0 : 3 - r - b - (P[q + su - sv] ? 1 : 0)) << 2)
              | ((r && t ? 0 : 3 - r - t - (P[q + su + sv] ? 1 : 0)) << 4) | ((l && t ? 0 : 3 - l - t - (P[q - su + sv] ? 1 : 0)) << 6);
            any = true;
          }
          if (any) for (let j = 0; j < V; j++) for (let i = 0; i < U;) {
            const m = mask[j * U + i];
            if (!m) { i++; continue; }
            // Merge along a direction only where the shading doesn't change along it.
            const c0 = m & 3, c1 = (m >> 2) & 3, c2 = (m >> 4) & 3, c3 = (m >> 6) & 3;
            let wide = 1, tall = 1;
            if (c0 === c1 && c3 === c2) while (i + wide < U && mask[j * U + i + wide] === m) wide++;
            if (c0 === c3 && c1 === c2) grow: while (j + tall < V) { for (let k = 0, o = (j + tall) * U + i; k < wide; k++) if (mask[o + k] !== m) break grow; tall++; }
            quads.push(axis, dir, s, i, j, wide, tall, m);
            for (let b = 0; b < tall; b++) mask.fill(0, (j + b) * U + i, (j + b) * U + i + wide);
            i += wide;
          }
        }
      }
    }
    const n = quads.length / 2, pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), col = new Uint16Array(n * 3), kinds = new Float32Array(n), outs = new Int8Array(n * 3), idx = n > 65535 ? new Uint32Array(n * 1.5) : new Uint16Array(n * 1.5);
    const p = [0, 0, 0], sign = (x: number) => (x > 0 ? 1 : x < 0 ? -1 : 0);
    for (let q = 0, o = 0, t = 0; q < quads.length; q += 8) {
      const axis = quads[q], dir = quads[q + 1], u = (axis + 1) % 3, v = (axis + 2) % 3, m = quads[q + 7], { rgb, kind } = palette[m >> 8]!, base = o;
      for (let k = 0; k < 4; k++, o++) {
        p[axis] = quads[q + 2] + (dir > 0 ? 1 : 0); p[u] = quads[q + 3] + (k === 1 || k === 2 ? quads[q + 5] : 0); p[v] = quads[q + 4] + (k > 1 ? quads[q + 6] : 0);
        pos[o * 3] = (p[0] - mx) * scale; pos[o * 3 + 1] = p[1] * scale; pos[o * 3 + 2] = (p[2] - mz) * scale;
        nor[o * 3 + axis] = dir * 127; kinds[o] = kind;
        const shade = SHADE[(m >> (k * 2)) & 3] * 65535; for (let c = 0; c < 3; c++) col[o * 3 + c] = Math.min(65535, Math.round(rgb[c] * shade));
        // Away from the solid voxels round this corner. The same for every face that meets there.
        const at = origin + p[0] + p[1] * Y + p[2] * W, a = P[at] ? 1 : 0, b = P[at - 1] ? 1 : 0, c = P[at - Y] ? 1 : 0, d2 = P[at - Y - 1] ? 1 : 0, e = P[at - W] ? 1 : 0, f = P[at - W - 1] ? 1 : 0, g = P[at - W - Y] ? 1 : 0, h = P[at - W - Y - 1] ? 1 : 0;
        outs[o * 3] = sign(b + d2 + f + h - a - c - e - g); outs[o * 3 + 1] = sign(c + d2 + g + h - a - b - e - f); outs[o * 3 + 2] = sign(e + f + g + h - a - b - c - d2);
      }
      const flip = (m & 3) + ((m >> 4) & 3) > ((m >> 2) & 3) + ((m >> 6) & 3), quad = flip ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
      for (let k = 0; k < 6; k++) idx[t++] = base + quad[dir < 0 ? 5 - k : k];
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3, true));
    g.setAttribute('color', new BufferAttribute(col, 3, true));
    g.setAttribute('kind', new BufferAttribute(kinds, 1));
    g.setAttribute('out', new BufferAttribute(outs, 3));
    g.setIndex(new BufferAttribute(idx, 1));
    return g;
  }
}
