// The cottage theme's background: a meadow seen from above. A thatched cottage with smoke
// curling from its chimney and a stepping-stone path from its door, washing swaying on a line,
// a picnic on a gingham blanket (a basket of strawberries, a teapot, a book whose pages lift in
// the breeze), a strawberry patch, apple trees and rose bushes, baskets of fruit, books, and
// wildflowers in drifts. Butterflies visit the flowers, the breeze runs through the grass in
// waves, and cloud shadows drift over everything.
//
// Drawn on a canvas at one pixel per sprite pixel (--s), scaled up without smoothing, in plain
// 2D canvas. The still parts (grass, flowers, trees, the cottage and props, with their shadows)
// are painted once per window size; each frame copies them, adds the moving parts and darkens
// what lies under a cloud, with ordered dithering at the clouds' edges. A click or tap is a gust:
// the washing billows, the grass ripples and the butterflies nearby flutter away.
// Nothing runs unless the cottage theme is showing.
{
  const root = document.documentElement;
  const canvas = document.getElementById('garden');
  const ctx = canvas.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FPS = 15;

  // Where each piece is in img/garden.png (written by the script that drew them).
  const SPOTS = {"cottage":[0,0,68,67],"shirt":[69,0,11,11],"dress":[81,0,8,13],"sheet":[90,0,14,13],"apron":[105,0,8,10],"socks":[114,0,7,9],"basket-strawberry":[122,0,16,15],"basket-apple":[139,0,16,15],"basket-blueberry":[156,0,16,15],"basket-lemon":[173,0,16,15],"books":[190,0,15,12],"book0":[206,0,19,12],"book1":[226,0,19,12],"book2":[0,68,19,12],"teapot":[20,68,10,8],"cup":[31,68,7,5],"can":[39,68,12,7],"plant0":[52,68,7,6],"plant1":[60,68,7,6]};
  // In the cottage's sprite: the middle of its door's foot, and the top of the left chimney pot.
  const DOOR = [33, 63], CHIMNEY = [46, 0];

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const GRASS = ['#4e7f3a', '#5f9444', '#72a74f', '#86b85c', '#a1cc6c'].map(rgb);
  const LEAVES = ['#2f5a2c', '#44783a', '#5f9a46', '#7db552', '#a2d06a'].map(rgb);
  const SHADOW = [0.62, 0.7, 0.82];
  const CLOUD = [0.8, 0.84, 0.92];
  const BLADE = rgb('#b4d878'), ROOT = rgb('#4e7f3a');
  const OUTLINE = rgb('#3d2a1e');
  const FLOWERS = {
    daisy: [[0, 0, '#f6c94a'], [-1, 0, '#ffffff'], [1, 0, '#ffffff'], [0, -1, '#ffffff'], [0, 1, '#f4f0e6']],
    buttercup: [[0, 0, '#f8dc5a'], [1, 0, '#e2b632'], [0, 1, '#3f7236']],
    forgetmenot: [[0, 0, '#9cc0f4'], [1, 0, '#7aa0e0'], [0, 1, '#7aa0e0'], [1, 1, '#fff3a0']],
    poppy: [[0, 0, '#ee4f5c'], [1, 0, '#d63a4b'], [0, 1, '#d63a4b'], [1, 1, '#3a2a22'], [0, 2, '#3f7236']],
    clover: [[0, 0, '#f8c8dc'], [1, 0, '#e89ab8'], [0, 1, '#e89ab8'], [1, 1, '#c97498']],
    lavender: [[0, 0, '#c4a8ec'], [0, 1, '#9f7ed8'], [0, 2, '#9f7ed8'], [0, 3, '#4e7f3a'], [1, 1, '#c4a8ec']],
  };
  for (const k in FLOWERS) FLOWERS[k] = FLOWERS[k].map(([x, y, c]) => [x, y, rgb(c)]);
  const KINDS = Object.keys(FLOWERS);
  const BUTTERFLIES = [
    { wing: '#ffffff', tip: '#3a2a22' },        // cabbage white
    { wing: '#f6e27a', tip: '#e2c23e' },        // brimstone
    { wing: '#ffffff', tip: '#f39a3c' },        // orange tip
    { wing: '#9cc0f4', tip: '#6a8fd8' },        // common blue
    { wing: '#f8b8d0', tip: '#e07aa0' },
  ].map((b) => ({ wing: rgb(b.wing), tip: rgb(b.tip) }));

  // Seeded randomness and smooth noise, so the same window always gets the same garden.
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const hash = (x, y, s) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const vnoise = (x, y, s = 0) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.55 + vnoise(x * 2.1, y * 2.1, s + 1) * 0.3 + vnoise(x * 4.3, y * 4.3, s + 2) * 0.15;

  // Cloud shadows: one tiling field worked out once, slid across the garden.
  const CT = 256;
  const clouds = new Float32Array(CT * CT);
  {
    const tile = (x, y, f, s) => {                 // noise that wraps at the tile's edges
      const p = CT / f;
      const n = (xx, yy) => {
        const ix = Math.floor(xx), iy = Math.floor(yy), fx = xx - ix, fy = yy - iy;
        const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const h = (a, b) => hash(((a % f) + f) % f, ((b % f) + f) % f, s);
        const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
      };
      return n(x / p, y / p);
    };
    for (let y = 0; y < CT; y++) for (let x = 0; x < CT; x++) {
      clouds[y * CT + x] = tile(x, y, 4, 11) * 0.6 + tile(x, y, 8, 12) * 0.28 + tile(x, y, 16, 13) * 0.12;
    }
  }

  let atlas = null;
  const sheet = new Image();
  sheet.src = 'img/garden.png';
  sheet.decode().then(() => {
    const c = document.createElement('canvas');
    c.width = sheet.width; c.height = sheet.height;
    const g = c.getContext('2d');
    g.drawImage(sheet, 0, 0);
    atlas = { w: c.width, data: g.getImageData(0, 0, c.width, c.height).data };
    if (running) { layout(); draw(); }
  }, () => {});

  let scale = 3, cols = 0, rows = 0, image = null;
  let ground = null, occ = null, shaded = null;
  let tufts = [], flowers = [], washing = [], lines = [], books = [], smoke = [], chimney = null, flies = [];
  let running = false, raf = 0, last = 0, lastDraw = 0, clock = 0;
  let gust = 0, smokeIn = 0;

  // ---- painting the still parts into ground --------------------------------------------------
  const inside = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
  function set(x, y, c) {
    if (!inside(x, y)) return;
    const i = (y * cols + x) * 4;
    ground[i] = c[0]; ground[i + 1] = c[1]; ground[i + 2] = c[2];
  }
  function darken(x, y, k = SHADOW) {
    if (!inside(x, y) || shaded[y * cols + x]) return;
    shaded[y * cols + x] = 1;
    const i = (y * cols + x) * 4;
    ground[i] *= k[0]; ground[i + 1] *= k[1]; ground[i + 2] *= k[2];
  }
  const mark = (x0, y0, x1, y1) => {
    for (let y = Math.max(0, y0); y < Math.min(rows, y1); y++) for (let x = Math.max(0, x0); x < Math.min(cols, x1); x++) occ[y * cols + x] = 1;
  };

  function grass() {
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      const n = fbm(x / 34, y / 34, 1) * 0.88 + vnoise(x / 6, y / 6, 5) * 0.12;
      const q = BAYER[(x & 3) | ((y & 3) << 2)];
      const t = Math.max(1, Math.min(4, Math.floor((n - 0.2) * 5 + 0.9 + (q - 0.5) * 0.8)));
      let c = GRASS[t];
      const h = hash(x, y, 9);
      if (h < 0.012) c = GRASS[t - 1];
      else if (h > 0.994) c = GRASS[Math.min(4, t + 1)];
      set(x, y, c);
    }
  }

  // Copies a piece from the sheet into ground, with its shadow cast down and to the right.
  function stamp(name, x, y, sdx = 2, sdy = 2, solid = true) {
    const [sx, sy, w, h] = SPOTS[name];
    const at = (u, v) => atlas.data[((sy + v) * atlas.w + sx + u) * 4 + 3];
    if (sdx || sdy) for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) if (at(u, v)) darken(x + u + sdx, y + v + sdy);
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const a = ((sy + v) * atlas.w + sx + u) * 4;
      if (!atlas.data[a + 3]) continue;
      set(x + u, y + v, [atlas.data[a], atlas.data[a + 1], atlas.data[a + 2]]);
      if (solid && inside(x + u, y + v)) occ[(y + v) * cols + x + u] = 1;
    }
  }

  // A round clump of leaves (a tree's crown or a bush), lit from the top left, its shadow first.
  function crown(cx, cy, r, s, extra) {
    const x0 = Math.floor(cx - r * 1.3), x1 = Math.ceil(cx + r * 1.3), y0 = Math.floor(cy - r * 1.3), y1 = Math.ceil(cy + r * 1.3);
    const edge = (x, y) => Math.hypot(x - cx, y - cy) / r < 0.86 + 0.28 * vnoise(x / 3.2, y / 3.2, s);
    const sx = Math.round(r * 0.35) + 1, sy = Math.round(r * 0.3) + 1;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (edge(x, y)) darken(x + sx, y + sy);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (!edge(x, y) || !inside(x, y)) continue;
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) / r;
      let l = 0.6 - (dx + dy) / (2.4 * r) + (vnoise(x / 2.6, y / 2.6, s + 3) - 0.5) * 0.7 - Math.max(0, d - 0.75) * 0.8;
      const t = Math.max(0, Math.min(4, Math.floor(l * 5 + BAYER[(x & 3) | ((y & 3) << 2)] - 0.5)));
      let c = LEAVES[t];
      if (!edge(x + 1, y) || !edge(x, y + 1)) c = LEAVES[0];
      set(x, y, c);
      occ[y * cols + x] = 1;
      if (extra && t >= 2 && t <= 3 && hash(x, y, s + 7) < extra.rate) {
        set(x, y, extra.colour[0]);
        if (inside(x + 1, y)) set(x + 1, y, extra.colour[1]);
        if (extra.colour[2]) set(x, y - 1, extra.colour[2]);
      }
    }
  }

  function stones(x, y) {                     // one stepping stone, 6 by 4
    const s = [];
    for (let v = 0; v < 4; v++) for (let u = 0; u < 6; u++) if (!((u === 0 || u === 5) && (v === 0 || v === 3))) s.push([u, v]);
    for (const [u, v] of s) darken(x + u + 1, y + v + 1);
    for (const [u, v] of s) set(x + u, y + v, v === 0 || u === 0 ? rgb('#efe8d6') : v === 3 || u === 5 ? rgb('#a89c86') : hash(x + u, y + v, 3) < 0.2 ? rgb('#bdb29b') : rgb('#d6ccb6'));
    mark(x, y, x + 6, y + 4);
  }

  function blanket(x, y, w, h) {
    for (let v = 0; v <= h; v++) for (let u = 0; u <= w; u++) darken(x + u + 1, y + v + 1);
    const R = rgb('#e45b6a'), P = rgb('#f4a9ae'), W = rgb('#fff6ec'), E = rgb('#b8404f');
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const a = Math.floor(u / 3) % 2, b = Math.floor(v / 3) % 2;
      let c = a && b ? R : a || b ? P : W;
      if (u === 0 || v === 0 || u === w - 1 || v === h - 1) c = E;
      else if (u + v === Math.floor(w * 0.7) || u + v === Math.floor(w * 0.7) + 1) c = c.map((ch) => ch * 0.9);   // a crease
      set(x + u, y + v, c);
    }
    for (let u = 1; u < w; u += 2) { set(x + u, y + h, E); set(x + u, y - 1, E); }      // fringe
    mark(x, y - 1, x + w, y + h + 1);
  }

  function patch(x, y, w, h) {                // a strawberry bed edged with boards
    const soil = [rgb('#8a5a3a'), rgb('#6e4428'), rgb('#a8754a')], board = [rgb('#c89452'), rgb('#9a6a3e')];
    for (let v = -1; v <= h; v++) for (let u = -1; u <= w; u++) darken(x + u + 2, y + v + 2);
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const edge = u < 2 || v < 2 || u >= w - 2 || v >= h - 2;
      set(x + u, y + v, edge ? ((u === 0 || v === 0) ? board[0] : board[1]) : soil[(v - 2) % 6 === 5 ? 1 : hash(x + u, y + v, 4) < 0.15 ? 2 : 0]);
    }
    for (let v = 0; v < h; v += 1) { set(x - 1, y + v, OUTLINE); set(x + w, y + v, OUTLINE); }
    for (let u = -1; u <= w; u++) { set(x + u, y - 1, OUTLINE); set(x + u, y + h, OUTLINE); }
    for (let v = 2; v + 6 <= h - 1; v += 6) for (let u = 2; u + 7 <= w - 1; u += 8) stamp(rnd() < 0.5 ? 'plant0' : 'plant1', x + u + (v % 12 ? 3 : 0), y + v, 0, 0);
    mark(x - 1, y - 1, x + w + 1, y + h + 1);
  }

  // ---- layout ---------------------------------------------------------------------------------
  function rectOf(el, pad = 0) {
    const r = el.getBoundingClientRect();
    return [r.left / scale - pad, r.top / scale - pad, r.right / scale + pad, r.bottom / scale + pad];
  }

  function layout(force = true) {
    if (!atlas) return;
    const s = parseFloat(getComputedStyle(root).getPropertyValue('--s')) || 3;
    const c = Math.ceil(innerWidth / s), r = Math.ceil(innerHeight / s);
    if (!force && s === scale && c === cols && r === rows) return;
    scale = s; cols = c; rows = r;
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.width = `${cols * scale}px`;
    canvas.style.height = `${rows * scale}px`;
    image = ctx.createImageData(cols, rows);
    ground = new Uint8ClampedArray(cols * rows * 4).fill(255);
    occ = new Uint8Array(cols * rows);
    shaded = new Uint8Array(cols * rows);
    tufts = []; flowers = []; washing = []; lines = []; books = []; smoke = []; chimney = null; flies = [];
    seed = cols * 7919 + rows * 104729 + 5;

    grass();

    // Keep clear of the card and what sits on it, the floor, and the strip above it where the cats walk.
    const card = rectOf(document.querySelector('.card'));
    const floorRect = rectOf(document.querySelector('.floor'));
    const avoid = [card, [floorRect[0], floorRect[1] - 30, floorRect[2], floorRect[3]]];
    for (const el of document.querySelectorAll('.shelf > *')) avoid.push(rectOf(el, 2));
    const ccx = (card[0] + card[2]) / 2, ccy = (card[1] + card[3]) / 2;
    const hits = (x0, y0, x1, y1) => avoid.some(([a, b, c, d]) => x0 < c && x1 > a && y0 < d && y1 > b);
    const free = (x0, y0, x1, y1) => x0 >= 1 && y0 >= 1 && x1 <= cols - 1 && y1 <= rows - 1 && !hits(x0, y0, x1, y1);
    const placed = [];
    const gapTo = (r) => Math.min(1e9, ...placed.map(([a, b, c, d]) => Math.hypot(Math.max(a - r[2], r[0] - c, 0), Math.max(b - r[3], r[1] - d, 0))));
    // Of many random spots where w by h fits, the one furthest from everything placed, scored by prefer().
    const place = (w, h, prefer = () => 0, tries = 60, minGap = 4) => {
      let best = null, bestScore = -1e9;
      for (let k = 0; k < tries; k++) {
        const x = Math.round(2 + rnd() * (cols - w - 4)), y = Math.round(2 + rnd() * (rows - h - 4));
        const r = [x, y, x + w, y + h];
        if (!free(...r)) continue;
        const gap = gapTo(r);
        if (gap < minGap) continue;
        const score = Math.min(gap, 40) + prefer(r);
        if (score > bestScore) { bestScore = score; best = r; }
      }
      if (best) placed.push(best);
      return best;
    };

    let open = cols * rows;
    for (const [a, b, c, d] of avoid) open -= Math.max(0, Math.min(c, cols) - Math.max(a, 0)) * Math.max(0, Math.min(d, rows) - Math.max(b, 0));
    const room = open / 11000;                // about how many props the free grass holds

    // Trees at the edges, their crowns running off the side of the window.
    const treeSpots = [];
    for (let k = 0; k < 24; k++) {
      const side = k % 4, t = rnd();
      const R = 15 + Math.floor(rnd() * 7);
      const x = side === 0 ? R * 0.35 : side === 1 ? cols - R * 0.35 : t * cols;
      const y = side === 2 ? R * 0.2 : side === 3 ? rows * 0.2 + t * rows * 0.45 : R * 0.6 + t * rows * 0.6;
      treeSpots.push([x, y, R]);
    }
    let trees = 0;
    for (const [x, y, R] of treeSpots) {
      if (trees >= Math.min(3, Math.round(room / 2.5))) break;
      const r = [x - R * 1.2, y - R * 1.2, x + R * 1.2 + 6, y + R * 1.2 + 6];
      if (hits(...r) || placed.some(([a, b, c, d]) => r[0] < c + 6 && r[2] > a - 6 && r[1] < d + 6 && r[3] > b - 6)) continue;
      placed.push(r);
      trees++;
      crown(x, y, R, trees * 17, { rate: 0.035, colour: [rgb('#e0483f'), rgb('#a52a2a'), rgb('#ff9b84')] });
    }

    // The cottage, as far from the card as it fits, with a path from its door and flowers along its front.
    const [, , CW, CH] = SPOTS.cottage;
    const path = [], goals = [];
    const home = place(CW + 6, CH + 12, (r) => Math.hypot((r[0] + r[2]) / 2 - ccx, (r[1] + r[3]) / 2 - ccy) * 0.4, 120);
    if (home) {
      const hx = home[0] + 3, hy = home[1];
      stamp('cottage', hx, hy, 5, 3);
      chimney = [hx + CHIMNEY[0] + 1, hy + CHIMNEY[1]];
      const fy = hy + CH;                    // the flower border under the front wall
      for (let x = hx + 2; x < hx + CW - 2; x++) {
        if (Math.abs(x - (hx + DOOR[0])) < 5) continue;
        for (let v = 0; v < 3; v++) {
          const h = hash(x, fy + v, 21);
          set(x, fy + v, v === 2 ? LEAVES[2] : LEAVES[h < 0.5 ? 3 : 2]);
          if (v < 2 && h < 0.45) set(x, fy + v, rgb(pick(['#f07a96', '#ffffff', '#c4a8ec', '#f6d55c', '#ee4f5c', '#ffc2d4'])));
        }
      }
      mark(hx, fy, hx + DOOR[0] - 5, fy + 3);
      mark(hx + DOOR[0] + 5, fy, hx + CW, fy + 3);
      // Stepping stones wander away from the door until they meet something.
      let px = hx + DOOR[0] - 3, py = hy + DOOR[1] + 1;
      for (let k = 0; k < 9; k++) {
        if (!free(px, py, px + 6, py + 4) || (k && [0, 2, 5].some((u) => occ[py * cols + px + u] || occ[(py + 3) * cols + px + u]))) break;
        stones(px, py);
        path.push([px, py]);
        py += 6;
        px += Math.round((rnd() - 0.5) * 4 + (ccx > px ? 1 : -1));
      }
      placed.push([hx, hy + CH, hx + CW, py]);
    }

    // Washing on a line, near the cottage if there is room.
    const near = (r) => (home ? -Math.hypot(r[0] - home[0], r[1] - home[1]) * 0.3 : 0);
    if (room > 2.2) {
      const clothes = ['shirt', 'dress', 'sheet', 'apron', 'socks', 'shirt'].sort(() => rnd() - 0.5).slice(0, 4 + (room > 4 ? 1 : 0));
      const W = clothes.reduce((s, n) => s + SPOTS[n][2] + 3, 7);
      const spot = place(W, 26, near);
      if (spot) { hangWashing(spot[0], spot[1], W, clothes); goals.push(spot); }
    }

    // The rest, spread out over the free grass, the most important first.
    const props = ['picnic', 'patch', 'baskets', 'bush', 'books', 'bush', 'basket', 'bush', 'can', 'bush', 'basket'];
    const size = { picnic: [46, 36], patch: [34, 20], baskets: [36, 17], bush: [16, 16], books: [36, 14], basket: [18, 17], can: [14, 9] };
    const want = Math.max(1, Math.min(props.length, Math.round(room * 1.4)));
    for (const kind of props.slice(0, want)) {
      const [w, h] = size[kind];
      const r = place(w, h);
      if (r) putProp(kind, r[0], r[1]);
      if (r && (kind === 'picnic' || kind === 'patch')) goals.push(r);
    }

    // Side paths fork off the main one: to the washing, the picnic and the strawberry patch when
    // they are near, or a short way into the grass when nothing is.
    if (path.length > 2) {
      let forks = 0;
      const branch = (from, tx, ty, most) => {
        let [x, y] = from, laid = 0;
        for (let k = 0; k < most; k++) {
          const dx = tx - (x + 3), dy = ty - (y + 2);
          if (Math.abs(dx) < 4 && Math.abs(dy) < 3) break;
          if (Math.abs(dx) * 0.86 > Math.abs(dy)) { x += Math.sign(dx) * 8; y += Math.round((rnd() - 0.5) * 3 + Math.sign(dy) * Math.min(2, Math.abs(dy) / 4)); }
          else { y += Math.sign(dy) * 6; x += Math.round((rnd() - 0.5) * 3 + Math.sign(dx) * Math.min(2, Math.abs(dx) / 4)); }
          if (!free(x, y, x + 6, y + 4) || [0, 2, 5].some((u) => occ[y * cols + x + u] || occ[(y + 3) * cols + x + u])) break;
          stones(x, y);
          laid++;
        }
        return laid;
      };
      for (const g of goals) {
        const gx = (g[0] + g[2]) / 2, gy = (g[1] + g[3]) / 2;
        // Aim at the near edge of the prop, from the stone closest to it.
        const from = path.slice(1).reduce((a, b) => (Math.hypot(b[0] - gx, b[1] - gy) < Math.hypot(a[0] - gx, a[1] - gy) ? b : a));
        if (Math.hypot(from[0] - gx, from[1] - gy) > 110) continue;
        const tx = Math.max(g[0], Math.min(g[2], from[0] + 3)), ty = Math.max(g[1], Math.min(g[3], from[1] + 2));
        if (branch(from, tx, ty, 16) > 0) forks++;
      }
      // And a wandering side path or two, curving off into the grass, out of step with each other.
      const wander = Math.min(2, path.length - 2) - (forks > 1 ? 1 : 0);
      let dir = rnd() < 0.5 ? -1 : 1;
      for (let k = 0; k < wander; k++) {
        const from = path[Math.min(path.length - 1, 1 + Math.floor((k + 0.5 + rnd() * 0.5) * (path.length - 1) / Math.max(1, wander)))];
        const reach = 30 + rnd() * 40, bend = (rnd() - 0.3) * 30;
        if (!branch(from, from[0] + dir * reach, from[1] + bend, 7)) branch(from, from[0] - dir * reach, from[1] + bend, 7);
        dir = -dir;
      }
    }

    // Wildflowers in drifts, each drift mostly one kind, and tufts of grass that catch the wind.
    // A clump is a few flowers of one kind close together; clumps gather where the drift noise is high.
    const n = Math.round(cols * rows / 140);
    for (let k = 0; k < n; k++) {
      const cx = Math.floor(rnd() * cols), cy = Math.floor(rnd() * rows);
      const d = fbm(cx / 28, cy / 28, 31);
      if (rnd() > 0.25 + (d - 0.45) * 3) continue;
      const kind = rnd() < 0.8 ? KINDS[Math.floor(vnoise(cx / 45, cy / 45, 41) * KINDS.length * 0.999)] : pick(KINDS);
      const shape = FLOWERS[kind];
      const many = 3 + Math.floor(rnd() * 5);
      for (let m = 0; m < many; m++) {
        const x = cx + Math.round((rnd() - 0.5) * 9), y = cy + Math.round((rnd() - 0.5) * 6);
        if (shape.some(([u, v]) => !inside(x + u, y + v) || occ[(y + v) * cols + x + u])) continue;
        for (const [u, v] of [[0, 2], [1, 2]]) if (inside(x + u, y + v) && !occ[(y + v) * cols + x + u]) set(x + u, y + v, LEAVES[2]);
        for (const [u, v, c] of shape) set(x + u, y + v, c);
        mark(x - 1, y - 1, x + 2, y + 2);
        flowers.push([x, y]);
      }
    }
    for (let k = 0; k < cols * rows / 70; k++) {
      const x = Math.floor(rnd() * (cols - 3)), y = 1 + Math.floor(rnd() * (rows - 1));
      if (occ[y * cols + x] || occ[y * cols + x + 2] || occ[(y - 1) * cols + x + 1]) continue;
      tufts.push([x, y]);
    }

    // Butterflies, more of them in a bigger garden.
    const nf = Math.max(2, Math.min(8, Math.round(room * 1.2)));
    for (let k = 0; k < nf; k++) {
      flies.push({
        x: rnd() * cols, y: rnd() * rows, vx: 0, vy: 0, kind: BUTTERFLIES[k % BUTTERFLIES.length],
        target: null, rest: 0, flap: Math.floor(rnd() * 4), phase: rnd() * 100,
      });
    }
  }

  function hangWashing(x, y, W, clothes) {
    const top = y + 2, ground_ = y + 24;
    const pole = rgb('#8a5a32'), poleLight = rgb('#b07a48');
    for (const px of [x + 1, x + W - 3]) {
      for (let v = top - 1; v <= ground_; v++) { set(px, v, pole); set(px + 1, v, v < ground_ ? poleLight : pole); }
      for (let u = -2; u <= 3; u++) set(px + u, top - 1, pole);
      for (let u = -1; u <= 2; u++) darken(px + u + 1, ground_ + 1);
      for (let k = 0; k < 6; k++) darken(px + 2 + k, ground_ - Math.floor(k / 2));        // the pole's shadow
      mark(px - 2, top - 1, px + 4, ground_ + 1);
    }
    const a = x + 2, b = x + W - 2;
    const sag = (u) => top + Math.round(3 * (1 - ((u - (a + b) / 2) / ((b - a) / 2)) ** 2));
    lines.push({ a, b, sag });
    let u = x + 5;
    for (const name of clothes) {
      const w = SPOTS[name][2];
      washing.push({ name, x: u, y: sag(u + (w >> 1)) + 1, phase: rnd() * 10 });
      u += w + 3;
    }
    mark(x, top, x + W, ground_ + 2);
  }

  function putProp(kind, x, y) {
    if (kind === 'picnic') {
      blanket(x + 1, y + 2, 44, 32);
      stamp('basket-strawberry', x + 4, y + 4, 1, 1);
      stamp('teapot', x + 29, y + 6, 1, 1);
      stamp('cup', x + 24, y + 16, 1, 1);
      stamp('cup', x + 35, y + 17, 1, 1);
      books.push({ x: x + 6, y: y + 21, frame: 0, next: 4 + rnd() * 6, seq: [] });
      mark(x + 6, y + 21, x + 25, y + 33);
    } else if (kind === 'patch') {
      patch(x + 1, y + 1, 32, 18);
    } else if (kind === 'baskets') {
      stamp('basket-apple', x + 1, y + 1);
      stamp('basket-blueberry', x + 19, y + 1);
    } else if (kind === 'basket') {
      stamp(pick(['basket-strawberry', 'basket-lemon', 'basket-apple']), x + 1, y + 1);
    } else if (kind === 'books') {
      stamp('books', x + 1, y + 1);
      books.push({ x: x + 17, y: y + 1, frame: 0, next: 2 + rnd() * 8, seq: [] });
      mark(x + 17, y + 1, x + 36, y + 13);
    } else if (kind === 'can') {
      stamp('can', x + 1, y + 1);
    } else if (kind === 'bush') {
      const roses = pick([[rgb('#f07a96'), rgb('#c2486a'), rgb('#ffc2d4')], [rgb('#ffffff'), rgb('#e2d8e8'), null], [rgb('#ee4f5c'), rgb('#a8203a'), null]]);
      crown(x + 8, y + 7, 6 + Math.floor(rnd() * 2), Math.floor(rnd() * 1000), { rate: 0.09, colour: roses });
    }
  }

  // ---- each frame ------------------------------------------------------------------------------
  function animate(dt) {
    gust = Math.max(0, gust - dt * 0.7);
    if (calm) return;
    // Smoke from the chimney: puffs that rise, drift with the breeze, swell and fade.
    if (chimney && (smokeIn -= dt) < 0) {
      smokeIn = 0.7 + Math.random() * 0.5;
      smoke.push({ x: chimney[0] + Math.random(), y: chimney[1], age: 0 });
    }
    for (const p of smoke) {
      p.age += dt;
      p.y -= dt * (4.5 - p.age * 0.4);
      p.x += dt * (2.2 + gust * 8 + Math.sin(p.age * 1.7 + p.y * 0.1) * 1.5);
    }
    smoke = smoke.filter((p) => p.age < 6 && p.y > -6);
    // Pages lift and fall back now and then.
    for (const b of books) {
      if (b.seq.length) { b.frame = b.seq.shift(); continue; }
      b.frame = 0;
      if ((b.next -= dt) < 0) { b.next = 5 + Math.random() * 9; b.seq = [1, 1, 2, 2, 2, 1]; }
      if (gust > 0.6 && !b.seq.length && Math.random() < 0.3) b.seq = [1, 2, 2, 1];
    }
    // Butterflies: flit towards a flower, settle a while with wings folded, move on.
    for (const f of flies) {
      if (f.rest > 0) {
        f.rest -= dt;
        f.flap = (f.flap + (Math.random() < 0.15 ? 1 : 0)) % 4;
        continue;
      }
      if (!f.target || Math.random() < dt / 20) f.target = flowers.length ? flowers[Math.floor(Math.random() * flowers.length)] : [Math.random() * cols, Math.random() * rows];
      const dx = f.target[0] - f.x, dy = f.target[1] - 2 - f.y, d = Math.hypot(dx, dy);
      if (d < 1.5) { f.rest = 2 + Math.random() * 6; f.vx = f.vy = 0; f.flap = 0; continue; }
      const wob = Math.sin(clock * 3 + f.phase);
      f.vx += (dx / d * 16 - f.vx) * dt * 1.5 + (Math.random() - 0.5) * 40 * dt + wob * 6 * dt;
      f.vy += (dy / d * 16 - f.vy) * dt * 1.5 + (Math.random() - 0.5) * 40 * dt + Math.cos(clock * 5 + f.phase) * 14 * dt;
      const v = Math.hypot(f.vx, f.vy), max = 22 + gust * 40;
      if (v > max) { f.vx *= max / v; f.vy *= max / v; }
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.flap = (f.flap + 1) % 4;
    }
  }

  function draw() {
    if (!image) return;
    const out = image.data;
    out.set(ground);
    const put = (x, y, c, k = 1) => {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      const o = (y * cols + x) * 4;
      out[o] = out[o] * (1 - k) + c[0] * k; out[o + 1] = out[o + 1] * (1 - k) + c[1] * k; out[o + 2] = out[o + 2] * (1 - k) + c[2] * k;
    };
    const dim = (x, y, k = SHADOW) => {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      const o = (y * cols + x) * 4;
      out[o] *= k[0]; out[o + 1] *= k[1]; out[o + 2] *= k[2];
    };
    const sprite = (name, x, y, shear = null) => {
      const [sx, sy, w, h] = SPOTS[name];
      for (let v = 0; v < h; v++) {
        const off = shear ? shear(v) : 0;
        for (let u = 0; u < w; u++) {
          const a = ((sy + v) * atlas.w + sx + u) * 4;
          if (atlas.data[a + 3]) put(x + u + off, y + v, [atlas.data[a], atlas.data[a + 1], atlas.data[a + 2]]);
        }
      }
    };
    const shadowOf = (name, x, y, shear) => {
      const [sx, sy, w, h] = SPOTS[name];
      for (let v = 0; v < h; v++) {
        const off = shear(v);
        for (let u = 0; u < w; u++) if (atlas.data[((sy + v) * atlas.w + sx + u) * 4 + 3]) dim(x + u + off, y + v, CLOUD);
      }
    };

    // The breeze through the grass: bands of it travel across, bending the blades.
    const wind = 0.35 + gust * 0.9;
    for (const [x, y] of tufts) {
      const wave = Math.sin(x * 0.07 + y * 0.035 - clock * 2.2) * 0.5 + Math.sin(x * 0.023 - y * 0.05 - clock * 0.9) * 0.5;
      const bent = !calm && wave + wind > 1.05;
      put(x, y, ROOT); put(x + 2, y, ROOT);
      put(x + (bent ? 1 : 0), y - 1, BLADE, bent ? 1 : 0.75);
      put(x + (bent ? 3 : 2), y - 1, BLADE, bent ? 1 : 0.75);
    }

    // Washing: each piece swings from the line, the bottom further than the top.
    for (const l of lines) for (let x = l.a; x <= l.b; x++) put(x, l.sag(x), rgb('#efe6d4'));
    for (const g of washing) {
      const h = SPOTS[g.name][3];
      const swing = calm ? 0 : Math.sin(clock * 1.6 + g.phase) * 0.9 + Math.sin(clock * 3.7 + g.phase * 2) * 0.3 + wind * 1.6 + gust * 2.5;
      const shear = (v) => Math.round(swing * v / h);
      shadowOf(g.name, g.x + 3, g.y + 14, shear);
      sprite(g.name, g.x, g.y, shear);
      put(g.x + 1, g.y - 1, rgb('#b07a48')); put(g.x + SPOTS[g.name][2] - 2, g.y - 1, rgb('#b07a48'));    // pegs
    }

    for (const b of books) sprite('book' + b.frame, b.x, b.y);

    // Smoke, dissolving as it fades.
    for (const p of smoke) {
      const r = 0.8 + p.age * 0.55, fade = Math.min(1, p.age * 3) * Math.max(0, 1 - p.age / 6);
      for (let y = Math.floor(p.y - r); y <= p.y + r; y++) for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
        const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) / r;
        if (d > 1 || fade * 0.85 < BAYER[(x & 3) | ((y & 3) << 2)]) continue;
        const c = (x - p.x) + (y - p.y) > r * 0.4 ? [214, 208, 198] : d < 0.5 && x < p.x ? [255, 255, 255] : [240, 236, 228];
        put(x, y, c);
      }
    }

    // Butterflies, with a speck of shadow beneath.
    for (const f of flies) {
      const x = Math.round(f.x), y = Math.round(f.y);
      const { wing, tip } = f.kind;
      const open = f.flap < 2;
      dim(x + 2, y + 4);
      if (open) {
        put(x - 2, y - 1, tip); put(x - 1, y - 1, wing); put(x + 1, y - 1, wing); put(x + 2, y - 1, tip);
        put(x - 2, y, wing); put(x - 1, y, wing); put(x + 1, y, wing); put(x + 2, y, wing);
        put(x - 1, y + 1, wing); put(x + 1, y + 1, wing);
      } else {
        put(x - 1, y - 1, tip); put(x + 1, y - 1, tip); put(x - 1, y, wing); put(x + 1, y, wing);
      }
      put(x, y - 1, OUTLINE); put(x, y, OUTLINE); put(x, y + 1, OUTLINE);
    }

    // Cloud shadows drifting over it all, with dithered edges.
    if (!calm) {
      const ox = Math.floor(clock * 1.6), oy = Math.floor(clock * 0.5);
      for (let y = 0; y < rows; y++) {
        const row = (((y + oy) >> 1) & (CT - 1)) * CT;
        for (let x = 0, o = y * cols * 4; x < cols; x++, o += 4) {
          const k = (clouds[row + (((x + ox) >> 1) & (CT - 1))] - 0.56) * 9;
          if (k <= 0 || (k < 1 && k < BAYER[(x & 3) | ((y & 3) << 2)])) continue;
          out[o] *= CLOUD[0]; out[o + 1] *= CLOUD[1]; out[o + 2] *= CLOUD[2];
        }
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - lastDraw < 1000 / FPS - 2) return;
    const dt = Math.min((now - (last || now)) / 1000, 0.25);
    last = lastDraw = now;
    clock += dt;
    animate(dt);
    draw();
  }

  function start() {
    if (running) return;
    running = true;
    layout();
    document.fonts.ready.then(() => { if (running) { layout(); animate(0); draw(); } });
    animate(0);
    draw();
    if (calm) return;
    last = 0;
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  addEventListener('resize', () => { if (running) { layout(false); animate(0); draw(); } });

  // A click or tap is a gust: washing billows, grass ripples, butterflies nearby take off.
  addEventListener('pointerdown', (event) => {
    if (!running || calm) return;
    gust = 1;
    const x = event.clientX / scale, y = event.clientY / scale;
    for (const f of flies) {
      const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > 50) continue;
      f.rest = 0;
      f.target = null;
      f.vx = dx / d * 45; f.vy = dy / d * 45 - 10;
    }
  });

  whileTheme('cottage', start, stop);
}
