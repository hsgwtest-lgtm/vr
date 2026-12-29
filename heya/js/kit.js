// 色つきの箱と円柱を1つの形にまとめる道具
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
export class Kit {
  constructor() { this.g = []; }
  add(g, color) { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this; }
  // 大きさ・底面の中心・色（m）
  box(w, h, d, x, y, z, c, rx = 0, ry = 0) { const g = new THREE.BoxGeometry(Math.max(w, 0.002), Math.max(h, 0.002), Math.max(d, 0.002)); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); return this.add(g.translate(x, y + h / 2, z), c); }
  cyl(r0, r1, h, x, y, z, c, seg = 14, ax = '') { const g = new THREE.CylinderGeometry(r1, r0, h, seg); if (ax === 'x') g.rotateZ(Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); return this.add(g.translate(x, ax ? y : y + h / 2, z), c); }
  ball(r, x, y, z, c) { return this.add(new THREE.SphereGeometry(r, 14, 10).translate(x, y, z), c); }
  geo() { return this.g.length ? mergeGeometries(this.g) : new THREE.BufferGeometry(); }
  mesh(mat, cast = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}
