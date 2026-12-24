import * as THREE from 'three';
import { hash } from '../city/city.ts';
import { uniforms } from './look.ts';

// ---- light and sky through the day ----------------------------------------------------------
type Hour = [hour: number, sun: string, strength: number, sky: string, ground: string, strength: number, night: number, top: string, low: string];
const HOURS: Hour[] = [       // hour, sunlight, its strength, sky light, ground light, their strength, night, sky overhead, sky at the horizon
  [0, '#a9b4f0', 1, '#6a74bc', '#4a4478', 1.35, 1, '#252a5c', '#4a4a88'],
  [5, '#a9b4f0', 1, '#6a74bc', '#4a4478', 1.35, 1, '#2d3068', '#5f5594'],
  [6.5, '#ffbfa0', 1.7, '#c0b4e6', '#8a6f86', 1.5, 0.4, '#8f9fe0', '#ffc9c4'],
  [8.5, '#fff0d6', 2.3, '#e2e8ff', '#c4bfa8', 1.75, 0, '#8fcdf5', '#e4f4fb'],
  [13, '#fff8ea', 2.45, '#e6eeff', '#cfc8b4', 1.8, 0, '#84c8f6', '#def3fc'],
  [17, '#ffeac4', 2.35, '#e6e0fb', '#ccb9a8', 1.7, 0, '#93c4f0', '#fdeadb'],
  [19, '#ffae7e', 1.9, '#c2a8dc', '#8c6a84', 1.45, 0.4, '#8b84cc', '#ffb9a6'],
  [20.5, '#a9a8ec', 1, '#7274bc', '#504478', 1.3, 0.95, '#363a78', '#79609c'],
  [24, '#a9b4f0', 1, '#6a74bc', '#4a4478', 1.35, 1, '#252a5c', '#4a4a88'],
];
export class Light {
  sun: THREE.DirectionalLight; sky: THREE.HemisphereLight; way: THREE.Vector3; top: THREE.Color; low: THREE.Color; fog: THREE.Fog;
  dome: THREE.Mesh; stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  constructor(scene: THREE.Scene) {
    this.sun = new THREE.DirectionalLight();
    this.sky = new THREE.HemisphereLight();
    this.sun.castShadow = true;
    this.sharpness(4096);
    this.sun.shadow.bias = -0.0008;
    this.way = new THREE.Vector3();
    this.top = new THREE.Color(); this.low = new THREE.Color();
    scene.fog = this.fog = new THREE.Fog(0xffffff, 1000, 5000);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: this.top }, low: { value: this.low } },
      vertexShader: 'varying float h; void main() { h = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 top; uniform vec3 low; varying float h;
        void main() { gl_FragColor = vec4(mix(low, top, smoothstep(0., .55, h)), 1.);
        #include <colorspace_fragment>
        }`,
    }));
    this.dome.renderOrder = -2; this.dome.frustumCulled = false;
    const at: number[] = [];
    for (let i = 0; i < 500; i++) { const a = hash(i, 1, 9) * 6.283, y = 0.04 + hash(i, 2, 9) * 0.94, r = Math.sqrt(1 - y * y); at.push(Math.cos(a) * r, y, Math.sin(a) * r); }
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.PointsMaterial({ color: '#fff4d8', size: 2.4, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    this.stars.renderOrder = -1; this.stars.frustumCulled = false;
    scene.add(this.sun, this.sun.target, this.sky, this.dome, this.stars);
  }
  // How many pixels across the shadows are drawn
  sharpness(n: number) { const s = this.sun.shadow; if (s.mapSize.x === n && s.map) return; s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
  // reach: how far round the target shadows are drawn
  set(hour: number, target: THREE.Vector3, reach: number, camera: THREE.PerspectiveCamera) {
    let k = 0;
    while (HOURS[k + 1][0] < hour) k++;
    const a = HOURS[k], b = HOURS[k + 1], t = (hour - a[0]) / (b[0] - a[0]), c2 = new THREE.Color();
    const mix = (i: 2 | 5 | 6) => a[i] + (b[i] - a[i]) * t, blend = (c: THREE.Color, i: 1 | 3 | 4 | 7 | 8) => c.set(a[i]).lerp(c2.set(b[i]), t);
    blend(this.sun.color, 1); this.sun.intensity = mix(2);
    blend(this.sky.color, 3); blend(this.sky.groundColor, 4); this.sky.intensity = mix(5);
    blend(this.top, 7); blend(this.low, 8); this.fog.color.copy(this.low);
    uniforms.uNight.value = mix(6);
    // Fewer windows stay lit as the night goes on.
    uniforms.uLit.value = hour > 17 ? 0.68 : hour < 5 ? 0.2 : 0.4;
    // Sun and moon each cross from east to west, leaning south.
    const dark = hour < 6 || hour > 19.5, day = dark ? ((hour + 4.5) % 24) / 10.5 : (hour - 6) / 13.5;
    const up = 0.4 + Math.sin(day * Math.PI) * 0.55, round = 0.15 + day * 2.5;
    this.way.set(Math.cos(round) * Math.cos(up), Math.sin(up), Math.sin(round) * Math.cos(up));
    const away = camera.position.distanceTo(target), size = camera.far * 0.9;
    this.fog.near = away + 900; this.fog.far = away * 1.6 + 4200;
    this.dome.position.copy(camera.position); this.dome.scale.setScalar(size);
    this.stars.position.copy(camera.position); this.stars.scale.setScalar(size * 0.98);
    this.stars.material.opacity = Math.max(0, uniforms.uNight.value * 1.6 - 0.6); this.stars.visible = this.stars.material.opacity > 0;
    // Held to a coarse grid, so shadow edges don't crawl as the camera moves.
    reach = 2 ** (Math.ceil(Math.log2(reach) * 3) / 3);
    const cam = this.sun.shadow.camera, step = reach / 16, c = target.clone();
    c.set(Math.round(c.x / step) * step, 0, Math.round(c.z / step) * step);
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(this.way, reach * 2);
    this.sun.shadow.normalBias = Math.max(0.3, reach * 2.56 / this.sun.shadow.mapSize.x);
    if (cam.right !== reach) { cam.left = cam.bottom = -reach; cam.right = cam.top = reach; cam.near = 1; cam.far = reach * 4.5; cam.updateProjectionMatrix(); }
  }
}
