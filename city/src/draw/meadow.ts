import * as THREE from 'three';
import { hash } from '../city/city.ts';
import { lampLit } from './look.ts';

// ---- the meadow -----------------------------------------------------------------------------
export function meadow() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!, greens = ['#a2d58c', '#a8da92', '#aede98', '#b5e3a0'];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const clump = hash(x >> 3, y >> 3, 51) * 0.55 + hash(x >> 1, y >> 1, 52) * 0.45;
    const r = hash(x, y, 53);
    g.fillStyle = r < 0.006 ? ['#fffaf0', '#ffe07a', '#ffb0ca'][Math.floor(r * 500)] : greens[Math.floor(clump * 4)];
    g.fillRect(x, y, 1, 1);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.NearestFilter; map.anisotropy = 8; map.repeat.set(50, 50);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(N * 100, N * 100), new THREE.MeshLambertMaterial({ map, depthWrite: false }));
  mesh.material.onBeforeCompile = lampLit;
  // Drawn first and leaving no depth behind, so the roads just above it never flicker with it from afar.
  mesh.renderOrder = -1;
  mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true;
  return mesh;
}
