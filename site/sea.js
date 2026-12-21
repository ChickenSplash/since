// The mermaid theme's background: looking down through turquoise water at the light it
// throws on the sea floor (caustics), with fish swimming between the surface and the floor.
// Everything is drawn by one WebGL shader on a canvas with one pixel per sprite pixel (--s),
// scaled up without smoothing, so it lines up with the rest of the pixel art.
// Nothing runs unless the mermaid theme is showing.
{
  const root = document.documentElement;
  const canvas = document.getElementById('sea');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX = 12;           // most fish the shader draws
  const FPS = 20;           // a low frame rate keeps the pixel art feel and saves battery

  const VERT = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

  const FRAG = `
precision highp float;
#define MAXF ${MAX}
uniform vec2 uRes;          // canvas size in sea pixels
uniform float uTime;
uniform vec4 uFish[MAXF];   // x, y, heading, tail phase
uniform vec4 uKind[MAXF];   // length (0 = no fish), colours, depth 0..1, bend

// Ordered dither, 4 by 4.
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
float hash1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

// Distance to the nearest edge between moving cells: the bright network of a caustic.
float cells(vec2 x, float t) {
  vec2 n = floor(x), f = fract(x);
  float d1 = 9.0, d2 = 9.0;
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = hash2(n + g);
    o = 0.5 + 0.4 * sin(t + 6.2831 * o);
    vec2 r = g + o - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(d2) - sqrt(d1);
}

// Light on the floor, 0 (none) to about 1.5 (where two ripples cross).
float caustic(vec2 p, float t) {
  vec2 q = p / 34.0;
  q += 0.22 * vec2(sin(q.y * 2.1 + t * 0.55), sin(q.x * 1.9 - t * 0.45));
  float a = cells(q, t * 0.7);
  vec2 q2 = q * 1.27 + vec2(5.3, 1.7) + 0.2 * vec2(sin(t * 0.37 + q.y * 2.7), cos(t * 0.31 + q.x * 2.3));
  float b = cells(q2, -t * 0.6 + 2.0);
  float la = 1.0 - smoothstep(0.0, 0.13, a);
  float lb = 1.0 - smoothstep(0.0, 0.11, b);
  return la * 0.8 + lb * 0.6;
}

// The water's colours, darkest first.
vec3 sea(float i) {
  if (i < 0.5) return vec3(0.055, 0.396, 0.447);   // #0e6572
  if (i < 1.5) return vec3(0.078, 0.502, 0.553);   // #14808d
  if (i < 2.5) return vec3(0.102, 0.608, 0.627);   // #1a9ba0
  if (i < 3.5) return vec3(0.180, 0.718, 0.710);   // #2eb7b5
  if (i < 4.5) return vec3(0.369, 0.824, 0.792);   // #5ed2ca
  if (i < 5.5) return vec3(0.667, 0.929, 0.886);   // #aaede2
  return vec3(0.925, 1.0, 0.973);                  // #ecfff8
}

// What part of fish k covers pixel p: 0 nothing, 1 body, 2 fin, 3 spot, 4 back, 5 eye.
float fishPart(vec2 p, vec4 f, vec4 k) {
  float L = k.x;
  vec2 d = p - f.xy;
  if (L < 1.0 || dot(d, d) > L * L) return 0.0;
  float c = cos(f.z), s = sin(f.z);
  float u = d.x * c + d.y * s;            // along the fish, nose forward
  float v = -d.x * s + d.y * c;           // across it
  float nose = 0.42 * L, root = -0.30 * L, tip = -0.50 * L;
  float back = clamp((nose - u) / L, 0.0, 1.2);   // 0 at the nose, about 1 at the tail
  // The swimming wave runs from head to tail, growing towards the tail; turning curls the body.
  v -= L * 0.085 * back * back * sin(f.w + u * 5.0 / L) + k.w * back * back * L;
  float av = abs(v);
  if (u > root && u < nose) {
    float t = (u - root) / (nose - root);
    float w = L * 0.13 * sqrt(sin(3.14159 * pow(t, 1.5)));
    if (av < w) {
      float eyeU = nose - 0.15 * L;
      if (abs(u - eyeU) < 1.1 && av > w - 1.7) return 5.0;
      if (av < 0.75 && u < nose - 0.22 * L && u > root + 0.1 * L) return 4.0;
      float n = hash1(floor(vec2(u, v) / max(2.0, L * 0.14)) + k.y * 17.0);
      if (n > 0.62) return 3.0;
      return 1.0;
    }
    // pectoral fins, flapping
    float fu = (u - (nose - 0.38 * L)) / (0.16 * L);
    if (fu > 0.0 && fu < 1.0 && av < w + L * (0.13 - 0.1 * fu) * (0.7 + 0.3 * sin(f.w * 0.5))) return 2.0;
    return 0.0;
  }
  if (u <= root && u > tip) {
    float t = (root - u) / (root - tip);
    float w = L * (0.03 + 0.17 * t);
    if (av < w && !(t > 0.6 && av < L * 0.12 * (t - 0.6) / 0.4)) return 2.0;
  }
  return 0.0;
}

// Fish colours: c = colour set, m = part, lit = caustic light on it.
vec3 fishColour(float c, float m, float lit) {
  vec3 body, light, spot, fin, line;
  if (c < 0.5) {        // coral koi with pearl patches
    body = vec3(1.0, 0.525, 0.435); light = vec3(1.0, 0.749, 0.651); spot = vec3(1.0, 0.957, 0.925);
    fin = vec3(1.0, 0.812, 0.749); line = vec3(0.486, 0.184, 0.231);
  } else if (c < 1.5) { // gold
    body = vec3(1.0, 0.776, 0.318); light = vec3(1.0, 0.910, 0.620); spot = vec3(1.0, 0.643, 0.255);
    fin = vec3(1.0, 0.890, 0.659); line = vec3(0.494, 0.318, 0.106);
  } else if (c < 2.5) { // pearl with lilac
    body = vec3(0.957, 0.937, 1.0); light = vec3(1.0, 1.0, 1.0); spot = vec3(0.780, 0.659, 0.941);
    fin = vec3(0.886, 0.851, 1.0); line = vec3(0.353, 0.294, 0.529);
  } else {              // pink
    body = vec3(1.0, 0.584, 0.784); light = vec3(1.0, 0.792, 0.902); spot = vec3(0.973, 0.435, 0.678);
    fin = vec3(1.0, 0.839, 0.925); line = vec3(0.494, 0.196, 0.369);
  }
  if (m > 4.5) return line;
  if (m > 3.5) return mix(body, line, 0.25);
  if (m > 2.5) return lit > 0.5 ? mix(spot, vec3(1.0), 0.4) : spot;
  if (m > 1.5) return lit > 0.5 ? mix(fin, vec3(1.0), 0.5) : fin;
  if (m > 0.5) return lit > 0.5 ? light : body;
  return line;
}

void main() {
  vec2 p = vec2(floor(gl_FragCoord.x), floor(uRes.y - gl_FragCoord.y)) + 0.5;
  float t = uTime;
  float dither = bayer4(p) - 0.5;

  float c = caustic(p, t);
  // A slow swell of lighter and darker water, so the floor is not flat.
  float swell = 0.5 + 0.5 * sin(p.x * 0.011 + p.y * 0.007 + t * 0.08) * sin(p.y * 0.013 - p.x * 0.004 - t * 0.06);

  // Fish shadows on the floor: no caustic light there.
  float shade = 0.0;
  for (int i = 0; i < MAXF; i++) {
    vec4 k = uKind[i];
    vec2 off = vec2(3.0, 5.0) * (0.8 + 1.6 * k.z);
    if (fishPart(p - off, uFish[i], k) > 0.5) shade = 1.0;
  }

  float level = 2.1 + swell * 0.9 + (1.0 - shade) * c * 2.6 - shade * 1.0;
  vec3 col = sea(clamp(floor(level + dither * 0.45 + 0.5), 0.0, 6.0));

  // Fish, deepest first, so higher ones swim over them. Each gets a one-pixel outline.
  for (int i = 0; i < MAXF; i++) {
    vec4 f = uFish[i], k = uKind[i];
    float m = fishPart(p, f, k);
    if (m < 0.5) {
      float edge = fishPart(p + vec2(1.0, 0.0), f, k) + fishPart(p - vec2(1.0, 0.0), f, k)
                 + fishPart(p + vec2(0.0, 1.0), f, k) + fishPart(p - vec2(0.0, 1.0), f, k);
      if (edge > 0.5) col = fishColour(k.y, 0.0, 0.0);
      continue;
    }
    vec3 fc = fishColour(k.y, m, c + dither * 0.3);
    if (m > 1.5 && m < 2.5) fc = mix(fc, col, 0.15);     // fins are a little see-through
    col = mix(fc, sea(2.0), 0.16 * (1.0 - k.z));       // deeper fish are bluer
  }
  gl_FragColor = vec4(col, 1.0);
}`;

  let gl = null, prog = null, loc = {}, raf = 0, running = false;
  let cols = 0, rows = 0, scale = 3;
  let fish = [];
  let last = 0, lastDraw = 0, clock = Math.random() * 100;
  const fishData = new Float32Array(MAX * 4), kindData = new Float32Array(MAX * 4);

  function setup() {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) {
      console.warn('sea:', e.message);
      gl = null;
      return false;
    }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['uRes', 'uTime', 'uFish', 'uKind']) loc[name] = gl.getUniformLocation(prog, name);
    return true;
  }

  const rand = (a, b) => a + Math.random() * (b - a);

  function makeFish(i) {
    const depth = Math.random();
    return {
      x: rand(0, cols), y: rand(0, rows), a: rand(0, Math.PI * 2), v: rand(4, 9),
      cruise: rand(4, 10), turn: 0, phase: rand(0, 6.28), dash: 0,
      length: Math.round(rand(24, 32) * (0.8 + 0.4 * depth) * Math.min(1, Math.max(0.65, cols / 320))),
      colours: i % 4, depth,
    };
  }

  // Canvas size follows the window, one canvas pixel per sprite pixel.
  function resize() {
    scale = parseFloat(getComputedStyle(root).getPropertyValue('--s')) || 3;
    const c = Math.ceil(innerWidth / scale), r = Math.ceil(innerHeight / scale);
    if (c === cols && r === rows) return;
    for (const f of fish) { f.x *= c / (cols || c); f.y *= r / (rows || r); }
    cols = c; rows = r;
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.width = `${cols * scale}px`;
    canvas.style.height = `${rows * scale}px`;
    const want = Math.max(4, Math.min(MAX - 2, Math.round(cols * rows / 13000)));
    while (fish.length < want) fish.push(makeFish(fish.length));
    fish.length = want;
    fish.sort((p, q) => p.depth - q.depth);
    if (gl) gl.viewport(0, 0, cols, rows);
  }

  // Each fish wanders: drifting turns, changes of pace, steering back in from the edges.
  function swim(dt) {
    for (const f of fish) {
      f.turn += rand(-1, 1) * dt * 1.6;
      f.turn *= Math.pow(0.4, dt);
      const margin = f.length * 1.2;
      // Near an edge, turn to face away from it (not towards the middle, where the card hides them).
      const nx = (f.x < margin) - (f.x > cols - margin), ny = (f.y < margin) - (f.y > rows - margin);
      if (nx || ny) {
        let diff = Math.atan2(ny, nx) - f.a;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        f.turn += Math.sign(diff) * dt * 2.2;
      }
      f.turn = Math.max(-1.2, Math.min(1.2, f.turn));
      if (Math.random() < dt * 0.08) f.cruise = Math.random() < 0.2 ? rand(1, 3) : rand(4, 11);
      f.dash = Math.max(0, f.dash - dt * 45);
      f.v += (f.cruise + f.dash - f.v) * Math.min(1, dt * 1.5);
      f.a += f.turn * dt / (1 + f.dash * 0.05);
      f.x += Math.cos(f.a) * f.v * dt;
      f.y += Math.sin(f.a) * f.v * dt;
      f.phase += dt * (3 + f.v * 0.55);
    }
  }

  function draw() {
    fishData.fill(0);
    kindData.fill(0);
    fish.forEach((f, i) => {
      fishData.set([Math.round(f.x), Math.round(f.y), f.a, f.phase], i * 4);
      kindData.set([f.length, f.colours, f.depth, -f.turn * 0.12], i * 4);
    });
    gl.uniform2f(loc.uRes, cols, rows);
    gl.uniform1f(loc.uTime, clock);
    gl.uniform4fv(loc.uFish, fishData);
    gl.uniform4fv(loc.uKind, kindData);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - lastDraw < 1000 / FPS - 2) return;
    const dt = Math.min((now - (last || now)) / 1000, 0.25);
    last = lastDraw = now;
    clock += dt;
    swim(dt);
    draw();
  }

  function start() {
    if (running) return;
    if (!gl && !setup()) return;     // no WebGL: the plain turquoise background stays
    running = true;
    resize();
    if (calm) { draw(); return; }
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  const sync = () => (root.dataset.theme === 'mermaid' ? start() : stop());
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('resize', () => { if (running) { resize(); if (calm) draw(); } });

  // Fish dart away from a click or tap.
  addEventListener('pointerdown', (event) => {
    if (!running || calm) return;
    const px = event.clientX / scale, py = event.clientY / scale;
    for (const f of fish) {
      const dx = f.x - px, dy = f.y - py;
      if (dx * dx + dy * dy > 70 * 70) continue;
      f.a = Math.atan2(dy, dx) + rand(-0.4, 0.4);
      f.turn = 0;
      f.dash = rand(30, 45);
    }
  });

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); gl = null; });
  canvas.addEventListener('webglcontextrestored', sync);

  sync();
}
