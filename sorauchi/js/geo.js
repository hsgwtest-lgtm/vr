// ローポリ部品を作る小さな道具箱
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

let seed = 7;
export function rnd(a = 0, b = 1) {
  seed = (seed * 16807) % 2147483647;
  return a + (b - a) * (seed / 2147483647);
}

// 面ごとに少しだけ明るさを変えて塗る（ローポリの「紙細工」感）
export function paint(geometry, color, jitter = 0.07) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    c.set(color).multiplyScalar(1 + rnd(-jitter, jitter));
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}

// 頂点をランダムにずらす。同じ位置の頂点は同じだけ動かして穴を防ぐ
export function rough(geometry, amount) {
  const p = geometry.attributes.position;
  const moved = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!moved.has(key)) moved.set(key, [rnd(-amount, amount), rnd(-amount, amount), rnd(-amount, amount)]);
    const d = moved.get(key);
    p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
  }
  return geometry;
}

export const merge = (list) => {
  const m = mergeGeometries(list);
  m.computeVertexNormals();
  return m;
};

export const lowpolyMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

export const box = (w, h, d, x, y, z, color) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
export const cyl = (rt, rb, h, seg, x, y, z, color) =>
  paint(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), color);
export const ball = (r, x, y, z, color, detail = 0) =>
  paint(new THREE.IcosahedronGeometry(r, detail).translate(x, y, z), color);
