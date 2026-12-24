import * as THREE from 'three';
import { model } from '../models/models.ts';
import { O, drop } from './batches.ts';
import type { ModelName } from '../models/models.ts';
import type { Lot } from '../city/city.ts';
import type { Ride, Seen, Stop } from '../city/town.ts';

// Anybody the pointer can be on: a resident (Cat, in city/town.ts) or a visitor (Guest, in play/looks.ts).
export interface Somebody {
  id: number; name: string; look: ModelName; ride: Ride; sc: number; x: number; y: number; z: number; seen: Seen; doing?: string; hop?: number;
  car?: { edge?: unknown; grow: number } | null; at?: Stop | null; inside?: boolean; asleep?: boolean; driving?: boolean; visitor?: number;
}
// What to pick out: a model, how fine it is drawn and where. A resident's changes as it comes and goes; no name means out of sight.
export interface Part { name?: ModelName | null; level?: number; m?: ArrayLike<number> }
// What the pointer is on: somebody, a building, or a model in the viewer.
export interface Thing { id?: number; item?: Somebody; lot?: Lot; name?: ModelName; parts: Part[] }

// ---- what the pointer is on -----------------------------------------------------------------
// A pale glow over some instances and an outline round them, the same width however far away.
export class Highlight {
  scene: THREE.Scene; shown: THREE.Mesh[][]; parts: Part[]; glow: THREE.MeshBasicMaterial; edge: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene, colour: string, glow: number) {
    this.scene = scene; this.shown = []; this.parts = [];
    this.glow = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: glow, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false });
    this.edge = new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { colour: { value: new THREE.Color(colour) }, wide: { value: 1 } },
      vertexShader: 'attribute vec3 out_; uniform float wide; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + out_ * wide, 1.); }',
      fragmentShader: 'uniform vec3 colour; void main() { gl_FragColor = vec4(colour, 1.);\n#include <colorspace_fragment>\n}',
    });
  }
  set(parts: Part[] = []) {
    for (const pair of this.shown) for (const m of pair ?? []) { this.scene.remove(m); drop(m); }
    this.parts = parts; this.shown = [];
  }
  dress(k: number, name: ModelName, level: number) {
    for (const m of this.shown[k] ?? []) { this.scene.remove(m); drop(m); }
    const src = model(name).lod(level);
    this.shown[k] = [this.glow, this.edge].map((look) => {
      const g = new THREE.BufferGeometry().setIndex(src.index);
      g.setAttribute('position', src.attributes.position);
      if (look === this.edge) g.setAttribute('out_', src.attributes.out);
      const m = new THREE.Mesh(g, look);
      m.matrixAutoUpdate = false; m.frustumCulled = false; m.name = name + level; this.scene.add(m);
      return m;
    });
  }
  tick(camera: THREE.PerspectiveCamera, pixels: number) {
    let e: number[] | undefined;
    this.parts.forEach(({ name, level = 0, m: at }, k) => {
      if (name && this.shown[k]?.[0].name !== name + level) this.dress(k, name, level);
      for (const m of this.shown[k] ?? []) { m.visible = !!name; if (name) { m.matrix.fromArray(at!); m.matrixWorldNeedsUpdate = true; e ??= m.matrix.elements; } }
    });
    if (!e) return;
    const away = camera.position.distanceTo(O.position.set(e[12], e[13], e[14]));
    this.edge.uniforms.wide.value = pixels * away * 2 * Math.tan(camera.fov * Math.PI / 360) / innerHeight / Math.max(0.01, Math.hypot(e[0], e[1], e[2]));
  }
}
export const same = (a: Thing | null, b: Thing | null) => (a?.id ?? a?.lot?.id ?? a?.name) === (b?.id ?? b?.lot?.id ?? b?.name) && !a?.id === !b?.id;
