// The one material everything is made of, which knows about tints, windows, lamps and the light on the ground.
import * as THREE from 'three';
import { KERB } from '../city/town.ts';

export const uniforms = { uNight: { value: 0 }, uLit: { value: 0 }, uLamps: { value: 0 }, uPools: { value: null as THREE.Texture | null }, uPeek: { value: new THREE.Vector4() }, uPoolBox: { value: new THREE.Vector4(0, 0, 1, 1) } };

// The light of street lamps and vehicles, read from a map of it drawn from above (LightMap). It lies on the
// ground, and warms the lower parts of whatever stands or drives there.
export function lampLit(s: THREE.WebGLProgramParametersWithUniforms) {
  Object.assign(s.uniforms, uniforms);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPlace; varying float vUp;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 placed = vec4(transformed, 1.); vec3 turned = objectNormal;
      #ifdef USE_INSTANCING
        placed = instanceMatrix * placed; turned = mat3(instanceMatrix) * turned;
      #endif
      vPlace = (modelMatrix * placed).xyz; vUp = normalize(mat3(modelMatrix) * turned).y;`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uLamps; uniform sampler2D uPools; uniform vec4 uPoolBox; varying vec3 vPlace; varying float vUp;')
    .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (uLamps > .01) {
        vec3 pool = texture2D(uPools, (vPlace.xz - uPoolBox.xy) * uPoolBox.zw).rgb * uLamps;
        bool ground = vUp > .9 && vPlace.y < ${(KERB + 0.4).toFixed(2)};
        gl_FragColor.rgb += ground ? pool : pool * sqrt(diffuseColor.rgb) * .55 * (1. - smoothstep(4., 24., vPlace.y));
      }`);
}
export const material = new THREE.MeshLambertMaterial({ vertexColors: true });
// Cuts a soft-edged hole through whatever stands between the camera and somebody: at is their middle, and
// room how far in front of it to stop. Compiled in only while it is wanted, as it slows drawing a little.
export function peek(at: { x: number; y: number; z: number } | null, room = 4) {
  const on = !!at; if (on) uniforms.uPeek.value.set(at.x, at.y, at.z, room);
  if (!!material.defines!.PEEK === on) return;
  if (on) material.defines!.PEEK = 1; else delete material.defines!.PEEK;
  material.needsUpdate = true;
}
material.defines = {};
material.onBeforeCompile = (s) => {
  lampLit(s);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>
      attribute float kind; attribute vec3 iA; attribute vec3 iB; attribute float iSeed;
      uniform float uLit; varying vec3 vGlow;`)
    .replace('#include <color_vertex>', `#include <color_vertex>
      vGlow = vec3(0.);
      if (kind > .5 && kind < 1.5) vColor.rgb *= iA;
      else if (kind > 1.5 && kind < 2.5) vColor.rgb *= iB;
      else if (kind > 2.5 && kind < 4.) vGlow = vec3(1., .66, .27) * step(fract(sin((fract(kind) * 91.7 + iSeed * 57.3) * 43.17) * 437.5), uLit);
      else if (kind > 5.5) vGlow = vec3(1.1, .05, .09);
      else if (kind > 4.5) vGlow = vec3(1.3, .86, .35);`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uNight; varying vec3 vGlow; uniform vec4 uPeek;')
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      #ifdef PEEK
        vec3 look = uPeek.xyz - cameraPosition, here = vPlace - cameraPosition; float far = length(look), along = dot(here, look / far);
        if (vPlace.y > 2.5 && along < far - uPeek.w) {
          float wide = 1.5 + 4.5 * along / far, off = length(here - look / far * along);
          vec2 cell = mod(floor(gl_FragCoord.xy), 4.); float grain = fract(dot(vec2(cell.x + 2. * cell.y, cell.y), vec2(.3125, .5625)));
          if (smoothstep(wide * .75, wide * 1.15, off) <= grain * .98 + .01) discard;
        }
      #endif`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vGlow * uNight;`);
};
