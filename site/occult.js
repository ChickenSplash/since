// The occult theme's background: a dark wooden floor seen from above, lit only by candles.
// A ritual circle is painted round the card, with an inverted pentagram and a candle at each
// point. Around it lie an Ouija board (its planchette spells out words, the day count among
// them, then says goodbye), crystals glowing faintly, a tarot spread, a spell book, more
// candles and a black cat.
//
// Drawn on a canvas at one pixel per sprite pixel (--s), scaled up without smoothing, in plain
// 2D canvas (no WebGL needed). Each frame works out the light on every pixel: a dim purple
// ambient plus each flickering candle's warm pool, the crystals' coloured glow and the
// circle's red glow, stepped into bands with ordered dithering so it reads as pixel art. Flames,
// the circle, glowing letters and the cat's eyes give off their own light and are drawn at full
// brightness. A click or tap is a draught: the flames lean away from it and dip.
// Nothing runs unless the occult theme is showing.
{
  const root = document.documentElement;
  const canvas = document.getElementById('altar');
  const ctx = canvas.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FPS = 15;                          // candlelight at a pixel art pace
  const STEPS = 6;                         // light bands per unit of brightness
  const AMBIENT = [0.34, 0.25, 0.48];
  const WARM = [1.05, 0.66, 0.34];
  const RING = [255, 58, 96];
  const LETTER_GLOW = [255, 140, 175];

  // Where each prop is in img/altar.png, and where each letter is on the Ouija board
  // (both written by the script that drew them).
  const SPOTS = {"ouija":[0,0,72,50],"planchette":[73,0,13,15],"gem-amethyst":[87,0,16,16],"gem-rose":[104,0,16,16],"gem-quartz":[121,0,16,16],"gem-citrine":[138,0,16,16],"gem-emerald":[155,0,16,16],"tarot-moon":[172,0,11,16],"tarot-star":[184,0,11,16],"tarot-sun":[196,0,11,16],"tarot-back":[208,0,11,16],"book":[220,0,25,16],"cat0":[0,51,19,15],"cat1":[20,51,19,15],"cat2":[40,51,19,15],"cat3":[60,51,19,15]};
  const LETTERS = {"YES":[[4,4],[8,4],[12,4]],"NO":[[61,4],[65,4]],"A":[10,16],"B":[14,15],"C":[18,14],"D":[22,13],"E":[26,12],"F":[30,12],"G":[34,12],"H":[38,12],"I":[42,12],"J":[46,13],"K":[50,14],"L":[54,15],"M":[58,16],"N":[10,25],"O":[14,24],"P":[18,23],"Q":[22,22],"R":[26,21],"S":[30,21],"T":[34,21],"U":[38,21],"V":[42,21],"W":[46,22],"X":[50,23],"Y":[54,24],"Z":[58,25],"1":[16,33],"2":[20,33],"3":[24,33],"4":[28,33],"5":[32,33],"6":[36,33],"7":[40,33],"8":[44,33],"9":[48,33],"0":[52,33],"GOODBYE":[[20,42],[24,42],[28,42],[32,42],[40,42],[44,42],[48,42]]};
  const INK = [58, 31, 20];

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const FLAME = [[255, 255, 255], [255, 240, 160], [255, 181, 61], [255, 106, 42]];
  const WAX = {
    black: [[74, 61, 92], [45, 35, 56], [29, 22, 38]],
    red: [[217, 69, 95], [168, 36, 62], [110, 20, 39]],
    bone: [[255, 243, 220], [232, 210, 172], [191, 164, 124]],
    purple: [[181, 122, 232], [132, 72, 196], [85, 42, 134]],
  };
  const GEMS = { amethyst: [176, 124, 240], rose: [255, 173, 200], quartz: [200, 230, 255], citrine: [255, 207, 90], emerald: [95, 216, 143] };

  // Smooth noise, for flicker.
  const NOISE = new Float32Array(256);
  { let s = 4242; for (let i = 0; i < 256; i++) NOISE[i] = (s = (s * 16807) % 2147483647) / 2147483647; }
  const noise = (x) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return (NOISE[i & 255] * (1 - u) + NOISE[(i + 1) & 255] * u) * 2 - 1;
  };

  let atlas = null;                        // the props sheet's pixels
  const sheet = new Image();
  sheet.src = 'img/altar.png';
  sheet.decode().then(() => {
    const c = document.createElement('canvas');
    c.width = sheet.width; c.height = sheet.height;
    const g = c.getContext('2d');
    g.drawImage(sheet, 0, 0);
    atlas = { w: c.width, data: g.getImageData(0, 0, c.width, c.height).data };
    if (running) { layout(); draw(); }
  }, () => {});

  let scale = 3, cols = 0, rows = 0, image = null;
  let floor = null;                        // what everything is made of (colour before light)
  let lr = null, lg = null, lb = null;     // the light on each pixel
  let ring = null, halo = null;            // the circle's paint, and its glow on the floor round it
  let lights = [], candles = [], gems = [], cat = null, board = null, glowing = [];
  let running = false, raf = 0, last = 0, lastDraw = 0, clock = 0;
  let gust = 0, gustX = 0;

  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(rnd() * list.length)];

  // ---- painting the still parts into floor -------------------------------------------------
  function set(x, y, c) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    const i = (y * cols + x) * 4;
    floor[i] = c[0]; floor[i + 1] = c[1]; floor[i + 2] = c[2];
  }

  // Wide planks running across, each row broken into boards of different lengths and shades.
  function planks() {
    const tones = [[122, 82, 64], [110, 72, 56], [132, 89, 74], [116, 78, 60]];
    const gap = [43, 26, 22], grain = [94, 60, 47], knot = [74, 45, 34];
    const H = 8;
    for (let top = -Math.floor(rnd() * H); top < rows; top += H) {
      let x = -Math.floor(rnd() * 120);
      while (x < cols) {
        const len = 70 + Math.floor(rnd() * 110);
        const tone = pick(tones);
        for (let y = top; y < top + H; y++) {
          for (let xx = x; xx < x + len; xx++) set(xx, y, y === top + H - 1 || xx === x ? gap : tone);
        }
        for (let k = 0; k < len / 10; k++) {                          // grain
          const gy = top + 1 + Math.floor(rnd() * (H - 2)), gx = x + 2 + Math.floor(rnd() * (len - 4));
          const gl = 2 + Math.floor(rnd() * 6);
          for (let xx = gx; xx < Math.min(gx + gl, x + len - 1); xx++) set(xx, gy, grain);
        }
        if (rnd() < 0.12) {                                             // a knot
          const kx = x + 4 + Math.floor(rnd() * (len - 8)), ky = top + 2 + Math.floor(rnd() * 3);
          set(kx, ky, knot); set(kx + 1, ky, knot); set(kx - 1, ky, grain); set(kx + 2, ky, grain);
        }
        x += len;
      }
    }
  }

  function plot(x, y, glyph = 1) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    ring[y * cols + x] = glyph;
    set(x, y, [94, 20, 36]);
  }

  function line(x0, y0, x1, y1) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    for (let k = 0; k <= n; k++) plot(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n);
  }

  function circle(cx, cy, r) {
    const n = Math.ceil(r * 8);
    for (let k = 0; k < n; k++) plot(cx + r * Math.cos(k / n * 2 * Math.PI), cy + r * Math.sin(k / n * 2 * Math.PI));
  }

  // The circle: two rings with little sigils between them, and an inverted pentagram inside.
  function paintCircle(cx, cy, R) {
    circle(cx, cy, R);
    circle(cx, cy, R - 8);
    const r = R - 8;
    const pts = [0, 1, 2, 3, 4].map((k) => [cx + r * Math.cos(Math.PI / 2 + k * 2 * Math.PI / 5), cy + r * Math.sin(Math.PI / 2 + k * 2 * Math.PI / 5)]);
    for (let k = 0; k < 5; k++) line(...pts[k], ...pts[(k + 2) % 5]);
    const around = Math.floor(2 * Math.PI * (R - 4) / 9);
    for (let k = 0; k < around; k++) {
      const a = (k + 0.5) / around * 2 * Math.PI;
      const gx = Math.round(cx + (R - 4) * Math.cos(a)) - 1, gy = Math.round(cy + (R - 4) * Math.sin(a)) - 1;
      let bits = 0;
      while ([0, 7, 56, 448, 73, 146, 292].includes(bits & 511) || bits === 511) bits = Math.floor(rnd() * 512);
      for (let b = 0; b < 9; b++) if (bits & (1 << b)) plot(gx + (b % 3), gy + Math.floor(b / 3));
    }
    // The glow it throws on the floor: its paint spread out a few pixels.
    halo = new Float32Array(cols * rows);
    for (let i = 0; i < ring.length; i++) if (ring[i]) halo[i] = 1;
    for (let pass = 0; pass < 2; pass++) {
      const tmp = new Float32Array(halo.length);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        let s = 0;
        for (let d = -2; d <= 2; d++) { const xx = x + d; if (xx >= 0 && xx < cols) s += halo[y * cols + xx]; }
        tmp[y * cols + x] = s / 5;
      }
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        let s = 0;
        for (let d = -2; d <= 2; d++) { const yy = y + d; if (yy >= 0 && yy < rows) s += tmp[yy * cols + x]; }
        halo[y * cols + x] = s / 5;
      }
    }
  }

  // Copies a prop from the sheet into floor. Pixels marked to glow are kept to draw lit.
  function stamp(name, x, y, dx = 0) {
    const [sx, sy, w, h] = SPOTS[name];
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const a = ((sy + v) * atlas.w + sx + u + dx) * 4;
      const al = atlas.data[a + 3];
      if (!al) continue;
      const X = x + u, Y = y + v;
      if (X < 0 || Y < 0 || X >= cols || Y >= rows) continue;
      const c = [atlas.data[a], atlas.data[a + 1], atlas.data[a + 2]];
      if (al === 254) { glowing.push([Y * cols + X, c]); continue; }
      const i = (Y * cols + X) * 4, k = al / 255;
      for (let ch = 0; ch < 3; ch++) floor[i + ch] = floor[i + ch] * (1 - k) + c[ch] * k;
    }
  }

  // A candle standing with its foot at (x, base): wax shaded from the left, drips, a wick.
  function addCandle(x, base, w, h, wax) {
    const [light, mid, dark] = WAX[wax];
    const top = base - h + 1;
    for (let xx = x - 1; xx <= x + w; xx++) set(xx, base + 1, [30, 18, 20]);   // its shadow
    for (let y = top; y <= base; y++) for (let xx = x; xx < x + w; xx++) set(xx, y, xx === x || y === top ? light : xx === x + w - 1 ? dark : mid);
    if (h > 4 && rnd() < 0.7) { const d = x + 1 + Math.floor(rnd() * (w - 1)); for (let k = 0; k < 1 + rnd() * (h / 3); k++) set(d, top + 1 + k, light); }
    set(x + (w >> 1), top - 1, [26, 15, 31]);
    const c = { x: x + (w >> 1), y: top - 2, phase: rnd() * 100, level: 1, lean: 0 };
    candles.push(c);
    lights.push({ x: c.x, y: base - 1, r: 44 + h, colour: WARM, source: c, strength: 0.75 });
  }

  // ---- layout ---------------------------------------------------------------------------------
  function rectOf(el, pad = 0) {
    const r = el.getBoundingClientRect();
    return [r.left / scale - pad, r.top / scale - pad, r.right / scale + pad, r.bottom / scale + pad];
  }

  // Lays everything out for the window's size. Unless forced, the same size keeps what is there.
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
    floor = new Uint8ClampedArray(cols * rows * 4);
    lr = new Float32Array(cols * rows); lg = new Float32Array(cols * rows); lb = new Float32Array(cols * rows);
    ring = new Uint8Array(cols * rows);
    lights = []; candles = []; gems = []; glowing = []; cat = null; board = null;
    seed = cols * 7919 + rows * 104729 + 3;

    planks();

    // What the props keep clear of: the card and the cats and cup on it, the floor, and the
    // strip above the floor where the cats walk.
    const card = rectOf(document.querySelector('.card'));
    const floorRect = rectOf(document.querySelector('.floor'));
    const avoid = [card, [floorRect[0], floorRect[1] - 30, floorRect[2], floorRect[3]]];
    for (const el of document.querySelectorAll('.shelf > *')) avoid.push(rectOf(el, 2));

    const cx = Math.round((card[0] + card[2]) / 2), cy = Math.round((card[1] + card[3]) / 2);
    const R = Math.round(Math.hypot(card[2] - card[0], card[3] - card[1]) / 2) + 6;
    paintCircle(cx, cy, R);

    const free = (x0, y0, x1, y1) =>
      x0 >= 1 && y0 >= 1 && x1 <= cols - 1 && y1 <= rows - 1 &&
      !avoid.some(([a, b, c, d]) => x0 < c && x1 > a && y0 < d && y1 > b);
    const nearest = (x0, y0, x1, y1) => Math.hypot(Math.max(x0 - cx, 0, cx - x1), Math.max(y0 - cy, 0, cy - y1));
    const farthest = (x0, y0, x1, y1) => Math.hypot(Math.max(Math.abs(x0 - cx), Math.abs(x1 - cx)), Math.max(Math.abs(y0 - cy), Math.abs(y1 - cy)));
    // Props stay off the painted rings, inside or out.
    const offRing = (x0, y0, x1, y1) => nearest(x0, y0, x1, y1) > R + 2 || farthest(x0, y0, x1, y1) < R - 10;

    // A candle at each point of the star, just outside the circle. Where none of them can be
    // seen (a phone, where the card fills the screen) a few more go where the circle shows.
    const placed = [];
    const standCandle = (x, y) => {
      const h = 6 + Math.floor(rnd() * 5);
      addCandle(x - 1, y + 3, 3, h, rnd() < 0.5 ? 'black' : 'red');
      placed.push([x - 3, y + 4 - h - 5, x + 3, y + 5]);
    };
    let seen = 0;
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + k * 2 * Math.PI / 5;
      const x = Math.round(cx + (R + 6) * Math.cos(a)), y = Math.round(cy + (R + 6) * Math.sin(a));
      if (free(x - 3, y - 9, x + 3, y + 5)) seen++;
      standCandle(x, y);
    }
    if (seen < 2) {
      const spots = [];
      for (let k = 0; k < 72; k++) {
        const a = k / 72 * 2 * Math.PI;
        const x = Math.round(cx + (R + 6) * Math.cos(a)), y = Math.round(cy + (R + 6) * Math.sin(a));
        if (free(x - 3, y - 9, x + 3, y + 5)) spots.push([x, y]);
      }
      const chosen = [];
      for (let n = 0; n < 3 && spots.length; n++) {
        let best = null, gap = -1;
        for (const s of spots) {
          const g = Math.min(1e9, ...chosen.map((c) => Math.hypot(c[0] - s[0], c[1] - s[1])));
          if (g > gap) { gap = g; best = s; }
        }
        if (chosen.length && gap < 16) break;
        chosen.push(best);
        standCandle(...best);
      }
    }

    // The rest, spread out over the free floor: of 40 random spots that fit, each takes the one
    // furthest from everything already there.
    let open = cols * rows;
    for (const [a, b, c, d] of avoid) open -= Math.max(0, Math.min(c, cols) - Math.max(a, 0)) * Math.max(0, Math.min(d, rows) - Math.max(b, 0));
    const want = Math.max(1, Math.min(10, Math.round(open / 11000)));
    const kinds = ['ouija', 'gems', 'candles', 'cat', 'tarot', 'gems', 'book', 'candles', 'gems', 'candles'];
    const size = { ouija: [72, 50], gems: [16, 16], candles: [16, 18], cat: [19, 15], tarot: [37, 16], book: [25, 16] };
    for (const kind of kinds.slice(0, want)) {
      const [w, h] = size[kind];
      let best = null, bestGap = -1;
      for (let attempt = 0; attempt < 40; attempt++) {
        const x = Math.round(2 + rnd() * (cols - w - 4)), y = Math.round(2 + rnd() * (rows - h - 4));
        const r = [x, y, x + w, y + h];
        if (!free(...r) || !offRing(...r)) continue;
        const gap = Math.min(1e9, ...placed.map(([a, b, c, d]) => Math.hypot(Math.max(a - r[2], r[0] - c, 0), Math.max(b - r[3], r[1] - d, 0))));
        if (gap > bestGap) { best = r; bestGap = gap; }
      }
      if (!best || bestGap < 6) continue;
      placed.push(best);
      putProp(kind, best[0], best[1]);
    }

    for (const l of lights) {                // each light's pool, worked out once
      const x0 = Math.max(0, Math.floor(l.x - l.r)), x1 = Math.min(cols, Math.ceil(l.x + l.r));
      const y0 = Math.max(0, Math.floor(l.y - l.r)), y1 = Math.min(rows, Math.ceil(l.y + l.r));
      l.box = [x0, y0, x1, y1];
      l.map = new Float32Array(Math.max(0, x1 - x0) * Math.max(0, y1 - y0));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const d = Math.hypot(x + 0.5 - l.x, (y + 0.5 - l.y) * 1.15) / l.r;
        l.map[(y - y0) * (x1 - x0) + x - x0] = d < 1 ? (1 - d) * (1 - d) : 0;
      }
    }
  }

  function putProp(kind, x, y) {
    if (kind === 'ouija') {
      stamp('ouija', x, y);
      // Its letters, as lists of pixels, so the one the planchette rests on can glow.
      const ink = {};
      const cells = (key) => (Array.isArray(LETTERS[key][0]) ? LETTERS[key] : [LETTERS[key]]);
      const [sx, sy] = SPOTS.ouija;
      for (const key of Object.keys(LETTERS)) {
        ink[key] = [];
        for (const [lx, ly] of cells(key)) for (let v = 0; v < 5; v++) for (let u = 0; u < 3; u++) {
          const a = ((sy + ly + v) * atlas.w + sx + lx + u) * 4;
          if (atlas.data[a] === INK[0] && atlas.data[a + 1] === INK[1] && atlas.data[a + 3]) ink[key].push((y + ly + v) * cols + x + lx + u);
        }
      }
      const centre = (key) => { const c = cells(key); return [c.reduce((s, p) => s + p[0], 0) / c.length + 1, c.reduce((s, p) => s + p[1], 0) / c.length + 2]; };
      board = { x, y, ink, centre, px: 36, py: 28, queue: [], wait: 2, glow: new Map(), words: 0 };
      // Two candles in its bottom corners, so it can be read.
      addCandle(x + 3, y + 46, 3, 7, 'bone');
      addCandle(x + 66, y + 46, 3, 9, 'black');
      for (const l of lights.slice(-2)) { l.strength = 1; l.r = 64; }
    } else if (kind === 'gems') {
      const names = Object.keys(GEMS);
      const a = pick(names);
      const g = { name: 'gem-' + a, x: x + 6, y: y + 6, left: x, top: y, phase: rnd() * 100, twinkle: 0, level: 1 };
      gems.push(g);
      lights.push({ x: x + 8, y: y + 10, r: 24, colour: GEMS[a].map((v) => v / 255), source: g, strength: 0.6 });
    } else if (kind === 'candles') {
      const n = 2 + Math.floor(rnd() * 2);
      const waxes = ['black', 'red', 'purple', 'bone'];
      for (let k = 0; k < n; k++) {
        const w = rnd() < 0.5 ? 3 : 4, h = 4 + Math.floor(rnd() * 8);
        addCandle(x + 1 + k * 5, y + 16 - (k % 2) * 2, w, h, pick(waxes));
      }
    } else if (kind === 'cat') {
      cat = { x, y, frame: 0, blinkIn: 30, tail: 0 };
    } else if (kind === 'tarot') {
      const faces = ['moon', 'star', 'sun'].sort(() => rnd() - 0.5);
      faces[Math.floor(rnd() * 3)] = rnd() < 0.5 ? faces[0] : 'back';
      faces.forEach((f, k) => stamp('tarot-' + f, x + k * 13, y + (k === 1 ? 0 : 1)));
    } else if (kind === 'book') {
      stamp('book', x, y);
    }
  }

  // ---- the Ouija board -------------------------------------------------------------------------
  const WORDS = ['HI', 'MEOW', 'DAYS', 'BOO', 'LOVE', 'YES', 'PURR', 'NO', 'DAYS'];
  function nextWord() {
    let word = WORDS[board.words++ % WORDS.length];
    if (word === 'DAYS') word = String(typeof START !== 'undefined' ? wholeDays(START, new Date()) : 13);
    const keys = word === 'YES' || word === 'NO' ? [word] : [...word];
    board.queue = [...keys, 'GOODBYE', 'REST'];
  }

  function moveBoard(dt) {
    const b = board;
    for (const [key, v] of b.glow) { const n = v - dt * 1.6; if (n <= 0) b.glow.delete(key); else b.glow.set(key, n); }
    if (b.wait > 0) {
      b.wait -= dt;
      if (b.resting) {                     // drifting idly in small circles
        b.px += Math.cos(clock * 1.3) * dt * 4; b.py += Math.sin(clock * 1.7) * dt * 3;
      } else if (b.target) {
        b.glow.set(b.target, 1);
      }
      return;
    }
    if (!b.target) {
      if (!b.queue.length) nextWord();
      b.target = b.queue.shift();
      b.resting = b.target === 'REST';
      if (b.resting) { b.wait = 5 + rnd() * 5; b.target = null; return; }
      b.repeat = b.last === b.target;      // the same letter twice: a little loop and back
      b.loop = b.repeat ? 1 : 0;
    }
    const [tx, ty] = b.centre(b.target);
    let gx = tx, gy = ty;
    if (b.loop > 0) { gx += Math.cos(b.loop * 6.3) * 5; gy -= Math.sin(b.loop * 6.3) * 4 + 3; b.loop -= dt * 1.4; }
    const dx = gx - b.px, dy = gy - b.py, d = Math.hypot(dx, dy);
    const speed = 22 + d * 1.5;
    if (d < 0.6 && b.loop <= 0) {
      b.px = tx; b.py = ty;
      b.wait = b.target === 'GOODBYE' ? 1.8 : 0.9;
      b.glow.set(b.target, 1);
      b.last = b.target;
      b.target = null;
      b.resting = false;
      return;
    }
    const step = Math.min(d, speed * dt);
    b.px += dx / d * step; b.py += dy / d * step;
  }

  // ---- each frame ------------------------------------------------------------------------------
  function animate(dt) {
    gust = Math.max(0, gust - dt * 0.9);
    if (!calm && Math.random() < dt / 25) { gust = Math.max(gust, 0.35); gustX = Math.random() < 0.5 ? -1e5 : 1e5; }
    for (const c of candles) {
      const dip = gust * (0.25 + 0.2 * noise(clock * 17 + c.phase));
      c.level = calm ? 1 : 1 + 0.09 * noise(clock * 5 + c.phase) + 0.05 * noise(clock * 13 + c.phase * 3) - dip;
      c.lean = calm ? 0 : Math.round(0.7 * noise(clock * 2.5 + c.phase) + gust * 2.4 * Math.sign(c.x - gustX));
    }
    for (const g of gems) {
      g.level = 0.75 + 0.25 * Math.sin(clock * 0.9 + g.phase);
      if (g.twinkle > 0) g.twinkle -= dt; else if (!calm && Math.random() < dt / 4) g.twinkle = 0.25;
    }
    if (cat && !calm) {
      if (--cat.blinkIn < 0) cat.blinkIn = 30 + Math.floor(Math.random() * 50);
      if (cat.tail > 0) cat.tail--; else if (Math.random() < dt / 3) cat.tail = 6;
      cat.frame = cat.blinkIn === 0 ? 1 : cat.tail > 3 ? 2 : cat.tail > 0 ? 3 : 0;
    }
    if (board && !calm) moveBoard(dt);
  }

  function draw() {
    if (!image) return;
    const n = cols * rows;
    lr.fill(AMBIENT[0]); lg.fill(AMBIENT[1]); lb.fill(AMBIENT[2]);
    for (const l of lights) {
      const k = l.strength * (l.source.level ?? 1);
      const [x0, y0, x1, y1] = l.box, w = x1 - x0;
      const r = l.colour[0] * k, g = l.colour[1] * k, b = l.colour[2] * k;
      for (let y = y0; y < y1; y++) {
        let m = (y - y0) * w, i = y * cols + x0;
        for (let x = x0; x < x1; x++, m++, i++) {
          const f = l.map[m];
          if (f) { lr[i] += r * f; lg[i] += g * f; lb[i] += b * f; }
        }
      }
    }
    const pulse = calm ? 0.6 : 0.55 + 0.2 * Math.sin(clock * 1.1) + 0.08 * noise(clock * 3);
    const hr = 0.9 * pulse, hg = 0.12 * pulse, hb = 0.25 * pulse;
    const out = image.data;
    for (let y = 0, i = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++, i++) {
        const q = BAYER[(x & 3) | ((y & 3) << 2)], o = i * 4, h = halo[i];
        out[o] = floor[o] * Math.floor((lr[i] + h * hr) * STEPS + q) / STEPS;
        out[o + 1] = floor[o + 1] * Math.floor((lg[i] + h * hg) * STEPS + q) / STEPS;
        out[o + 2] = floor[o + 2] * Math.floor((lb[i] + h * hb) * STEPS + q) / STEPS;
        out[o + 3] = 255;
        if (ring[i]) {
          out[o] = out[o] * (1 - pulse) + RING[0] * pulse;
          out[o + 1] = out[o + 1] * (1 - pulse) + RING[1] * pulse;
          out[o + 2] = out[o + 2] * (1 - pulse) + RING[2] * pulse;
        }
      }
    }
    const put = (i, c, k = 1) => {
      const o = i * 4;
      out[o] = out[o] * (1 - k) + c[0] * k; out[o + 1] = out[o + 1] * (1 - k) + c[1] * k; out[o + 2] = out[o + 2] * (1 - k) + c[2] * k;
    };
    const at = (x, y) => (x >= 0 && y >= 0 && x < cols && y < rows ? y * cols + x : -1);
    for (const [i, c] of glowing) put(i, c);
    // Crystals shine by themselves, slowly brightening and fading.
    for (const g of gems) sprite(g.name, 0, g.left, g.top, 0.62 + 0.38 * g.level);
    for (const g of gems) {
      if (g.twinkle <= 0) continue;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = at(g.x + dx, g.y + dy); if (i >= 0) put(i, [255, 255, 255], dx || dy ? 0.6 : 1); }
    }
    if (board) {
      for (const [key, v] of board.glow) for (const i of board.ink[key]) put(i, LETTER_GLOW, Math.min(1, v * 1.2));
      sprite('planchette', 0, board.x + Math.round(board.px) - 6, board.y + Math.round(board.py) - 5);
    }
    if (cat) sprite('cat' + cat.frame, 0, cat.x, cat.y);
    for (const c of candles) {                // flames, brightest at the core
      const h = Math.max(2, Math.min(5, Math.round(1.6 + c.level * 2.6)));
      for (let k = 0; k < h; k++) {
        const t = k / Math.max(h - 1, 1), x = c.x + Math.round(c.lean * t), y = c.y - k;
        const core = k === h - 1 ? FLAME[2] : k === 0 ? FLAME[1] : k < h - 2 ? FLAME[0] : FLAME[1];
        let i = at(x, y); if (i >= 0) put(i, core);
        if (h > 3 && k < h - 2) {
          const side = k === 0 ? FLAME[3] : FLAME[2];
          i = at(x - 1, y); if (i >= 0) put(i, side, 0.85);
          i = at(x + 1, y); if (i >= 0) put(i, side, 0.85);
        }
      }
    }
    ctx.putImageData(image, 0, 0);

    // A moving prop, lit by the light where it lies (its glowing pixels are not).
    // With glow given, it shines by itself at that brightness instead.
    function sprite(name, dx, x, y, glow = 0) {
      const [sx, sy, w, h] = SPOTS[name];
      for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
        const a = ((sy + v) * atlas.w + sx + u + dx) * 4, al = atlas.data[a + 3];
        if (!al) continue;
        const i = at(x + u, y + v);
        if (i < 0) continue;
        const c = [atlas.data[a], atlas.data[a + 1], atlas.data[a + 2]];
        if (al === 254) { put(i, c); continue; }
        if (glow) { put(i, [c[0] * glow, c[1] * glow, c[2] * glow], al / 255); continue; }
        const q = BAYER[((x + u) & 3) | (((y + v) & 3) << 2)];
        put(i, [c[0] * Math.floor(lr[i] * STEPS + q) / STEPS, c[1] * Math.floor(lg[i] * STEPS + q) / STEPS, c[2] * Math.floor(lb[i] * STEPS + q) / STEPS], al / 255);
      }
    }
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
    // The card changes size once its font arrives: lay the floor out again then.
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

  // A click or tap is a draught from that side: the flames lean away from it and dip.
  addEventListener('pointerdown', (event) => {
    if (!running || calm) return;
    gust = 1;
    gustX = event.clientX / scale;
  });

  whileTheme('occult', start, stop);
}
