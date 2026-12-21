// The mermaid theme's background: looking down through turquoise water at the sea floor,
// with fish swimming between the surface and the floor.
//
// The light on the floor (the caustics) is worked out the way water makes it. The surface is a
// sum of travelling waves, each moving at the speed real water waves of its length move (longer
// waves faster). Sunlight bends where it enters the water, so a grid of light rays is drawn
// bent by the surface's slope onto the floor: where the curved surface focuses rays together the
// floor gets bright lines, where it spreads them the floor is dim. That is pass 1, drawn into a
// texture at twice the canvas's resolution and added up. Pass 2 averages it back down to the
// canvas, one canvas pixel per sprite pixel (--s), picks colours from a small palette and draws
// the fish and their shadows. The canvas is scaled up without smoothing, so it lines up with
// the rest of the pixel art. Needs WebGL 2; without it the plain turquoise background stays.
// Nothing runs unless the mermaid theme is showing.
{
  const root = document.documentElement;
  const canvas = document.getElementById('sea');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX = 12;       // most fish the shader draws
  const DECO = 16;      // most shells, starfish and seaweed on the floor
  const FPS = 24;       // low enough to keep a pixel art feel and save battery
  const WAVES = 12;
  const SS = 2;         // light texture pixels per canvas pixel, each way
  const GAIN = 8;       // light is stored divided by this, so an 8-bit texture holds 8 times the average

  // ---- the water surface --------------------------------------------------
  // Fixed seed, so the water has the same character on every visit.
  const waves = new Float32Array(WAVES * 4), waves2 = new Float32Array(WAVES * 4);
  let margin = 0, current = 0;
  {
    let seed = 20260719;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const wind = rnd() * Math.PI * 2;
    current = wind;
    const G = 30;                  // sets how fast waves travel, in sea pixels per second squared
    let focus = 0;
    const list = [];
    for (let i = 0; i < WAVES; i++) {
      const length = 14 * Math.pow(60 / 14, rnd());             // wavelength, sea pixels
      const k = (Math.PI * 2) / length;
      const angle = wind + (rnd() + rnd() + rnd() - 1.5) * 4.0;  // mostly with the wind
      const f = 0.4 + rnd();                                      // how strongly it focuses light
      focus += f;
      list.push({ k, angle, f, omega: Math.sqrt(G * k), phase: rnd() * Math.PI * 2 });
    }
    // Scale so the waves together bend light just past the point where rays cross: thin bright
    // lines rather than soft blobs.
    const strength = 4.5 / focus;
    list.forEach((w, i) => {
      const a = (w.f * strength) / w.k;   // how far this wave shifts light on the floor, at most
      margin += a;
      waves.set([Math.cos(w.angle), Math.sin(w.angle), w.k, a], i * 4);
      waves2.set([w.omega, w.phase, 0, 0], i * 4);
    });
    margin = Math.ceil(margin) + 2;
  }

  // ---- pass 1: light rays onto the floor -------------------------------------
  // One triangle strip per row of a grid of rays, the rows joined by repeated vertices. Each
  // vertex is moved to where its ray lands; it carries the light's density there, which is the
  // grid cell's area before bending divided by its area after (1 / determinant).
  const RAY_VERT = `#version 300 es
precision highp float;
#define NW ${WAVES}
uniform int uCols;            // grid points across
uniform vec2 uOrigin;         // the grid's top left, in sea pixels
uniform vec2 uView;           // canvas size in sea pixels
uniform float uTime;
uniform vec4 uWave[NW];       // direction, wavenumber, light shift
uniform vec4 uWave2[NW];      // angular speed, phase
out float vLight;
void main() {
  int rowLength = 2 * uCols + 2;
  int row = gl_VertexID / rowLength;
  int j = clamp(gl_VertexID % rowLength - 1, 0, 2 * uCols - 1);
  vec2 x = uOrigin + vec2(float(j / 2), float(row + j % 2));
  vec2 shift = vec2(0.0);
  float hxx = 0.0, hxy = 0.0, hyy = 0.0;
  for (int i = 0; i < NW; i++) {
    vec4 w = uWave[i];
    float th = w.z * dot(w.xy, x) - uWave2[i].x * uTime + uWave2[i].y;
    shift += w.w * w.xy * cos(th);
    float c = -w.w * w.z * sin(th);
    hxx += c * w.x * w.x; hxy += c * w.x * w.y; hyy += c * w.y * w.y;
  }
  float det = (1.0 + hxx) * (1.0 + hyy) - hxy * hxy;
  vLight = min(1.0 / max(abs(det), 0.05), 16.0);
  gl_Position = vec4((x + shift) / uView * 2.0 - 1.0, 0.0, 1.0);
}`;

  const RAY_FRAG = `#version 300 es
precision highp float;
in float vLight;
out vec4 o;
void main() { o = vec4(vLight / ${GAIN.toFixed(1)}); }`;

  // ---- pass 2: palette, fish and shadows --------------------------------------
  const FULL_VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

  const FRAG = `#version 300 es
precision highp float;
#define MAXF ${MAX}
uniform vec2 uRes;          // canvas size in sea pixels
uniform float uTime;
uniform sampler2D uLight;   // pass 1, ${SS} by ${SS} texels per sea pixel
uniform vec4 uFish[MAXF];   // x, y, heading, tail phase
uniform vec4 uKind[MAXF];   // length (0 = no fish), colours, depth 0..1, bend
#define MAXD ${DECO}
uniform vec4 uDeco[MAXD];   // x, y, turn, kind: 0 none, 1 starfish, 2 scallop, 3 spiral shell, 4 seaweed
uniform vec4 uDeco2[MAXD];  // size, colours, a random number
uniform float uCurrent;     // the way the water flows, for the seaweed to lean
out vec4 outColour;

// Ordered dither, 4 by 4.
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

float hash1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

// The light reaching the floor at sea pixel p: 1 is average, a caustic line is 3 or more.
float floorLight(vec2 p) {
  ivec2 t = ivec2(p) * ${SS};
  float sum = 0.0;
  for (int y = 0; y < ${SS}; y++)
  for (int x = 0; x < ${SS}; x++) sum += texelFetch(uLight, t + ivec2(x, y), 0).r;
  return sum * ${GAIN.toFixed(1)} / ${(SS * SS).toFixed(1)};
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
// ---- things on the sea floor, seen from above -------------------------------
// Each shape returns the part of it at a point: 0 nothing, 1 main, 2 light, 3 dark, 4 detail.

float angleDiff(float a, float b) { return atan(sin(a - b), cos(a - b)); }

float starfish(vec2 l, float R, float seed) {
  float r = length(l);
  float th = atan(l.y, l.x) + (seed - 0.5) * 0.5 * r / R;     // arms curl a little
  float arm = (cos(5.0 * th) + 1.0) * 0.5;
  float edge = R * (0.36 + 0.64 * pow(arm, 1.7));
  if (r >= edge) return 0.0;
  if (r < 1.4) return 2.0;
  if (r > edge - 1.1) return 3.0;
  if (arm > 0.45 && mod(floor(l.x + 0.5 * R) + floor(l.y + 0.5 * R), 2.0) < 0.5) return 2.0;
  return 1.0;
}

// A scallop's fan, its hinge towards -x.
float scallop(vec2 l, float S) {
  vec2 h = l + vec2(0.5 * S, 0.0);
  if (h.x > -0.6 && h.x < 1.6 && abs(h.y) < 0.36 * S) return 3.0;     // the hinge and its ears
  float r = length(h), th = atan(h.y, h.x), span = 1.05;
  if (h.x <= 0.0 || abs(th) > span) return 0.0;
  float f = (th + span) / (2.0 * span) * 7.0;
  if (r > S * (0.92 + 0.07 * cos(6.2832 * (fract(f) - 0.5)))) return 0.0;
  return mod(floor(f), 2.0) < 0.5 ? 1.0 : 2.0;
}

// A round snail shell: a spiral groove winding in to the tip.
float spiral(vec2 l, float R) {
  float r = length(l * vec2(1.0, 1.12));
  if (r > R) return 0.0;
  if (r < 1.0) return 2.0;
  float turn = fract(atan(l.y, l.x) / 6.2832 + log(r) / log(2.3));
  if (turn < 0.26) return 3.0;
  return turn < 0.6 ? 2.0 : 1.0;
}

// Seaweed: ribbon blades held at the root, streaming out with the current, rippling along
// their length and swinging a little. Uses q, the offset from the root before turning, so every
// clump streams the same way.
float seaweed(vec2 q, float L, float seed, float t) {
  float r = length(q);
  if (r < 1.5) return 4.0;
  float th = atan(q.y, q.x);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h = fract(sin(seed * 91.7 + fi * 12.3) * 4375.85);
    float len = L * (0.55 + 0.45 * h);
    if (r > len) continue;
    float k = r / len;
    float a = uCurrent + (fi - 3.0) * 0.3 + (h - 0.5) * 0.3 + 0.18 * sin(t * 0.9 + seed * 6.0 + fi);
    float lat = r * angleDiff(th, a) - 1.3 * k * sin(r * 0.42 - t * 3.2 + fi * 1.3 + seed * 9.0);
    float w = 0.6 + 1.7 * sin(3.1416 * pow(k, 0.55));
    if (abs(lat) < w) {
      if (abs(lat) < 0.5 && k < 0.85) return 3.0;
      return lat > w - 1.0 ? 2.0 : 1.0;
    }
  }
  return 0.0;
}

float decoPart(vec2 p, vec4 d, vec4 e, float t) {
  vec2 q = p - d.xy;
  float S = e.x;
  if (d.w < 0.5 || dot(q, q) > (S + 3.0) * (S + 3.0)) return 0.0;
  if (d.w > 3.5) return seaweed(q, S, e.z, t);
  float c = cos(d.z), s = sin(d.z);
  vec2 l = vec2(q.x * c + q.y * s, -q.x * s + q.y * c);
  if (d.w < 1.5) return starfish(l, S, e.z);
  if (d.w < 2.5) return scallop(l, S);
  return spiral(l, S);
}

vec3 hex(int h) { return vec3(ivec3(h >> 16, h >> 8, h) & 255) / 255.0; }

// Colours: k = kind, v = colour set, m = part (0 the outline), lit = caustic light on it.
vec3 decoColour(float k, float v, float m, bool lit) {
  ivec4 c;  // main, light, dark, outline
  if (k < 1.5) {
    c = v < 0.5 ? ivec4(0xff8a5c, 0xffc39a, 0xd4573f, 0x6e2a2a)      // coral
      : v < 1.5 ? ivec4(0xb779e0, 0xe1c0ff, 0x8a4fb8, 0x3f2160)       // purple
      :           ivec4(0xff6f91, 0xffb3c6, 0xcf4c6c, 0x6a2238);     // rose
  } else if (k < 2.5) {
    c = v < 0.5 ? ivec4(0xffc6d8, 0xff9ebd, 0xf07fa6, 0x7d2e52)      // pink
      : v < 1.5 ? ivec4(0xffe1c4, 0xffc29a, 0xf0a274, 0x7a4026)      // peach
      :           ivec4(0xe7dcff, 0xc9b5f5, 0xa88ee0, 0x4f3a7a);     // lilac
  } else if (k < 3.5) {
    c = v < 0.5 ? ivec4(0xf6e6c8, 0xfff8ea, 0xb98a5a, 0x6a4a2c)      // cream
      :           ivec4(0xfbe3ea, 0xffffff, 0xd991a8, 0x6e3a4c);     // pearl pink
  } else {
    c = v < 0.5 ? ivec4(0x3fae7a, 0x8be0b0, 0x23744f, 0x124a36)         // green
      :           ivec4(0x2f9c8a, 0x7fdac0, 0x1c7e59, 0x103a3e);        // sea green
  }
  if (m < 0.5) return hex(c.w);
  if (m > 3.5) return hex(c.z) * 0.8;
  if (m > 2.5) return hex(lit ? c.x : c.z);
  if (m > 1.5) return lit ? mix(hex(c.y), vec3(1.0), 0.45) : hex(c.y);
  return hex(lit ? c.y : c.x);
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

  float c = floorLight(p);
  // A slow swell of lighter and darker water, so the floor is not flat.
  float swell = 0.5 + 0.5 * sin(p.x * 0.011 + p.y * 0.007 + t * 0.08) * sin(p.y * 0.013 - p.x * 0.004 - t * 0.06);

  // Fish shadows on the floor: they block the light.
  float shade = 0.0;
  for (int i = 0; i < MAXF; i++) {
    vec4 k = uKind[i];
    vec2 off = vec2(3.0, 5.0) * (0.8 + 1.6 * k.z);
    if (fishPart(p - off, uFish[i], k) > 0.5) shade = 1.0;
  }

  float level = 1.25 + swell * 0.7 + mix(c, 0.0, shade) * 1.15 - shade * 0.6;
  vec3 col = sea(clamp(floor(level + dither * 0.45 + 0.5), 0.0, 6.0));

  // Shells, starfish and seaweed on the floor, each with a one-pixel outline. Seaweed reaches up
  // into the water, so it throws a shadow too. The fish's shadows fall across all of them.
  bool lit = shade < 0.5 && c + dither * 0.6 > 1.6;
  for (int i = 0; i < MAXD; i++) {
    vec4 d = uDeco[i], e = uDeco2[i];
    if (d.w < 0.5) continue;
    float m = decoPart(p, d, e, t);
    if (m < 0.5) {
      float edge = decoPart(p + vec2(1.0, 0.0), d, e, t) + decoPart(p - vec2(1.0, 0.0), d, e, t)
                 + decoPart(p + vec2(0.0, 1.0), d, e, t) + decoPart(p - vec2(0.0, 1.0), d, e, t);
      if (edge > 0.5) col = decoColour(d.w, e.y, 0.0, false);
      else if (d.w > 3.5 && decoPart(p - vec2(2.0, 3.0), d, e, t) > 0.5) col = mix(col, sea(0.0), 0.5);
      continue;
    }
    col = decoColour(d.w, e.y, m, lit);
  }
  if (shade > 0.5) col = mix(col, sea(0.0), 0.3);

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
    vec3 fc = fishColour(k.y, m, (c - 1.8) * 0.5 + dither * 0.3 + 0.5);
    if (m > 1.5 && m < 2.5) fc = mix(fc, col, 0.15);   // fins are a little see-through
    col = mix(fc, sea(2.0), 0.16 * (1.0 - k.z));       // deeper fish are bluer
  }
  outColour = vec4(col, 1.0);
}`;

  let gl = null, rays = null, final = null, light = null, frame = null, raf = 0, running = false;
  let cols = 0, rows = 0, scale = 3, gridCols = 0, gridRows = 0;
  let fish = [];
  let last = 0, lastDraw = 0, clock = Math.random() * 1000;
  const fishData = new Float32Array(MAX * 4), kindData = new Float32Array(MAX * 4);
  const decoData = new Float32Array(DECO * 4), deco2Data = new Float32Array(DECO * 4);

  function program(vert, frag) {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vert));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const loc = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(prog, i).name.replace(/\[0\]$/, '');
      loc[name] = gl.getUniformLocation(prog, name);
    }
    return { prog, loc };
  }

  function setup() {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return false;
    try {
      rays = program(RAY_VERT, RAY_FRAG);
      final = program(FULL_VERT, FRAG);
    } catch (e) {
      console.warn('sea:', e.message);
      gl = null;
      return false;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(final.prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    light = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, light);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    frame = gl.createFramebuffer();
    gl.blendFunc(gl.ONE, gl.ONE);
    cols = rows = 0;      // so resize() sizes the new texture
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

  // Shells, starfish and seaweed are scattered where they can be seen: not under the card,
  // the cats on it, or the floor along the bottom. The same window size always gets the same
  // layout. Sizes are in sea pixels: starfish and shells are a radius, seaweed its longest blade.
  function placeDecos() {
    const avoid = [];
    const block = (selector, top, side) => {
      const el = document.querySelector(selector);
      if (!el) return;
      const r = el.getBoundingClientRect();
      avoid.push([r.left / scale - side, r.top / scale - top, r.right / scale + side, r.bottom / scale + side]);
    };
    block('.card', 36, 3);
    block('.floor', 34, 0);
    let seed = cols * 7919 + rows * 104729 + 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const W = [4, 20, 28], S = [2, 9, 12], F = [1, 7, 9], C = [3, 6.5, 8];   // seaweed, scallop, starfish, snail
    const kinds = [W, S, F, C, S, W, F, S, C, W, S, F, C, W, S, F];
    let open = cols * rows;
    for (const [x0, y0, x1, y1] of avoid) open -= Math.max(0, Math.min(x1, cols) - Math.max(x0, 0)) * Math.max(0, Math.min(y1, rows) - Math.max(y0, 0));
    const want = Math.max(2, Math.min(DECO, Math.round(open / 13000)));
    const placed = [];
    for (const [kind, lo, hi] of kinds.slice(0, want)) {
      const size = lo + rnd() * (hi - lo);
      const reach = kind === 4 ? size * 0.9 : size + 1;
      // Of 30 random spots that fit, take the one furthest from everything already placed,
      // so they spread out evenly.
      let best = null, bestGap = -1;
      for (let attempt = 0; attempt < 30; attempt++) {
        const x = Math.round(reach + rnd() * (cols - 2 * reach));
        const y = Math.round(reach + rnd() * (rows - 2 * reach));
        if (avoid.some(([x0, y0, x1, y1]) => x > x0 - reach && x < x1 + reach && y > y0 - reach && y < y1 + reach)) continue;
        const gap = Math.min(1e9, ...placed.map((o) => Math.hypot(o.x - x, o.y - y) - o.reach - reach));
        if (gap > bestGap) { best = { x, y }; bestGap = gap; }
      }
      if (best && bestGap > 4) placed.push({ kind, size, reach, ...best, turn: rnd() * Math.PI * 2, colours: Math.floor(rnd() * 3), seed: rnd() });
    }
    // Seaweed last, so its blades lie over anything they reach.
    placed.sort((a, b) => (a.kind === 4) - (b.kind === 4));
    decoData.fill(0);
    deco2Data.fill(0);
    placed.forEach((d, i) => {
      decoData.set([d.x, d.y, d.turn, d.kind], i * 4);
      deco2Data.set([Math.round(d.size), d.kind === 3 || d.kind === 4 ? d.colours % 2 : d.colours, d.seed, 0], i * 4);
    });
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
    gridCols = cols + 2 * margin + 1;
    gridRows = rows + 2 * margin;
    gl.bindTexture(gl.TEXTURE_2D, light);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols * SS, rows * SS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, light, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const want = Math.max(4, Math.min(MAX - 2, Math.round(cols * rows / 13000)));
    while (fish.length < want) fish.push(makeFish(fish.length));
    fish.length = want;
    fish.sort((p, q) => p.depth - q.depth);
    placeDecos();
  }

  // Each fish wanders: drifting turns, changes of pace, steering back in from the edges.
  function swim(dt) {
    for (const f of fish) {
      f.turn += rand(-1, 1) * dt * 1.6;
      f.turn *= Math.pow(0.4, dt);
      // Near an edge, turn to face away from it (not towards the middle, where the card hides them).
      const edge = f.length * 1.2;
      const nx = (f.x < edge) - (f.x > cols - edge), ny = (f.y < edge) - (f.y > rows - edge);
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
    // Pass 1: rays onto the floor, added up in the light texture.
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, cols * SS, rows * SS);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.useProgram(rays.prog);
    gl.uniform1i(rays.loc.uCols, gridCols);
    gl.uniform2f(rays.loc.uOrigin, -margin, -margin);
    gl.uniform2f(rays.loc.uView, cols, rows);
    gl.uniform1f(rays.loc.uTime, clock);
    gl.uniform4fv(rays.loc.uWave, waves);
    gl.uniform4fv(rays.loc.uWave2, waves2);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, gridRows * (2 * gridCols + 2));
    gl.disable(gl.BLEND);

    // Pass 2: the picture.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cols, rows);
    fishData.fill(0);
    kindData.fill(0);
    fish.forEach((f, i) => {
      fishData.set([Math.round(f.x), Math.round(f.y), f.a, f.phase], i * 4);
      kindData.set([f.length, f.colours, f.depth, -f.turn * 0.12], i * 4);
    });
    gl.useProgram(final.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, light);
    gl.uniform1i(final.loc.uLight, 0);
    gl.uniform2f(final.loc.uRes, cols, rows);
    gl.uniform1f(final.loc.uTime, clock);
    gl.uniform4fv(final.loc.uFish, fishData);
    gl.uniform4fv(final.loc.uKind, kindData);
    gl.uniform4fv(final.loc.uDeco, decoData);
    gl.uniform4fv(final.loc.uDeco2, deco2Data);
    gl.uniform1f(final.loc.uCurrent, current);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - lastDraw < 1000 / FPS - 2) return;
    const dt = Math.min((now - (last || now)) / 1000, 0.25);
    last = lastDraw = now;
    clock += dt;
    swim(dt);
    draw();
  }

  function start() {
    if (running) return;
    if (!gl && !setup()) return;     // no WebGL 2: the plain turquoise background stays
    running = true;
    resize();
    // The card changes size once its font arrives: lay the floor out again then.
    document.fonts.ready.then(() => { if (gl) { placeDecos(); if (calm && running) draw(); } });
    if (calm) { draw(); return; }
    last = 0;
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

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
  canvas.addEventListener('webglcontextrestored', () => { if (root.dataset.theme === 'mermaid') start(); });

  whileTheme('mermaid', start, stop);
}
