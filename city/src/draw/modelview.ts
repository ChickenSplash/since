import * as THREE from 'three';
import { MODELS, model, WHEEL } from '../models/models.ts';
import { hash } from '../city/city.ts';
import { PAINT } from '../city/town.ts';
import { batch, drop } from './batches.ts';
import { uniforms } from './look.ts';
import { Light } from './light.ts';
import type { Group, ModelName } from '../models/models.ts';
import type { Item } from './batches.ts';
import type { Thing } from './highlight.ts';

const TURN = Math.PI / 2;

// ---- the model viewer -----------------------------------------------------------------------
const ROWS: Group[][] = [['Landmarks'], ['Bigger homes'], ['Homes for 3 to 5'], ['Homes for 1 or 2'], ['Shops'], ['Parks', 'Building sites'], ['Vehicles', 'Street and meadow'], ['Residents']];
interface Label { name: ModelName; title: string; at: THREE.Vector3; tag?: HTMLElement }
export class ModelView {
  scene: THREE.Scene; light: Light; labels: Label[]; group?: THREE.Group; many?: boolean; frame!: { w: number; d: number; h: number };
  constructor() {
    this.scene = new THREE.Scene();
    this.light = new Light(this.scene);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshLambertMaterial({ color: '#ffe3ea' }));
    floor.rotation.x = -TURN; floor.receiveShadow = true;
    this.scene.add(floor);
    this.labels = [];
  }
  show(names: ModelName[], roll = 0) {
    if (this.group) { this.scene.remove(this.group); for (const o of this.group.children) drop(o as THREE.Mesh); }
    uniforms.uLamps.value = 0;                    // no street lamps here
    const g = this.group = new THREE.Group(), many = names.length > 1;
    this.labels = [];
    const paint = (list: string[], k: number) => list[Math.floor(hash(k, roll, 5) * list.length)];
    const cells = names.map((name) => ({ name, w: Math.max(model(name).width, 7), tall: name === 'ferrisWheel' ? WHEEL.y + WHEEL.r + 4 : model(name).height, group: MODELS[name][0] })) as { name: ModelName; w: number; tall: number; group: Group | null; x: number; z: number }[];
    let z = 0, wide = 0;
    if (many) for (const groups of ROWS) {     // the tall ones at the back
      const row = groups.flatMap((g) => cells.filter((c) => c.group === g)), deep = Math.max(...row.map((c) => c.w)), gap = 14, room = (c: typeof cells[number]) => Math.max(c.w * 1.25, 38, MODELS[c.name][1].length * 3.7);
      const length = row.reduce((n, c) => n + room(c) + gap, -gap);
      let x = -length / 2;
      for (const c of row) { c.x = x + room(c) / 2; c.z = z + deep - c.w / 2; x += room(c) + gap; }
      z += deep + (groups[0] === 'Landmarks' ? 130 : groups[0] === 'Homes for 3 to 5' ? 44 : deep > 60 ? 60 : deep > 30 ? 46 : 26); wide = Math.max(wide, length);
    } else { cells[0].x = cells[0].z = 0; }
    this.frame = many ? { w: wide, d: z, h: 0 } : { w: cells[0].w, d: cells[0].w, h: cells[0].tall };
    cells.forEach((c, k) => {
      const moves = c.group === 'Vehicles' || c.group === 'Residents';
      const it: Item & { r: number } = { x: c.x, y: 0, z: c.z - (many ? z / 2 : 0), r: many ? 0.35 : 0, a: moves ? paint(PAINT, k) : paint(['#fff3e2', '#ffdcd6', '#ffecb0', '#d3f0e0', '#d3e6fa', '#e9dbf8'], k), b: paint(['#f28ba8', '#e8736f', '#a98bd6', '#6fb6d6', '#f3a65e', '#74c2a4'], k + 50), seed: hash(k, roll) };
      g.add(batch(c.name, [it]));
      if (c.name === 'ferrisWheel') {
        g.add(batch('ferrisRim', [{ ...it, y: WHEEL.y - WHEEL.half }]));
        g.add(batch('ferrisCabin', PAINT.map((a, n) => { const o = Math.cos(n * TURN / 2) * WHEEL.r; return { x: it.x + o * Math.cos(it.r), y: WHEEL.y + Math.sin(n * TURN / 2) * WHEEL.r - 14, z: it.z - o * Math.sin(it.r), r: it.r, a, seed: n / 8 }; })));
      }
      for (const m of g.children) m.userData.owner ??= c.name;
      this.labels.push({ name: c.name, title: MODELS[c.name][1], at: new THREE.Vector3(it.x, 0, it.z + c.w * 0.62 + 1) });
    });
    this.scene.add(g); this.many = many;
  }
  find(ray: THREE.Raycaster): Thing | null {
    const name = this.many && ray.intersectObjects(this.group!.children, false)[0]?.object.userData.owner;
    return name ? { name, parts: (this.group!.children as THREE.InstancedMesh[]).filter((m) => m.userData.owner === name).flatMap((mesh) => mesh.userData.items.map((_: Item, i: number) => ({ name: mesh.userData.name, m: mesh.instanceMatrix.array.subarray(i * 16, i * 16 + 16) }))) } : null;
  }
}
