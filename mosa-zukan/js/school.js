// 小魚の群れ
import * as THREE from 'three';
import { build } from './kit.js';
import { solid } from './sea.js';
const V3 = THREE.Vector3, R = Math.random, UP = new V3(0, 1, 0);
export function buildSchool(scene) {
  const N = 90, mesh = new THREE.InstancedMesh(build((k) => { const c = ['#c9d6d2', '#5e8187']; k.add(new THREE.SphereGeometry(1, 7, 6), c[0], k.mat(0, -0.004, 0.12, { s: [0.022, 0.045, 0.12] }), { g: 0.9 }); k.add(new THREE.SphereGeometry(1, 7, 6), c[1], k.mat(0, 0.014, 0.12, { s: [0.024, 0.036, 0.118] }), { g: 0.7 }); for (const s of [-1, 1]) k.box(0.004, 0.062, 0.03, 0, s * 0.026, 0.255, c[1], { rx: s * 0.7 }); }), solid({ WIGGLE: '11.', LENG: '.28' }), N); mesh.frustumCulled = false; scene.add(mesh);
  const f = Array.from({ length: N }, () => ({ o: new V3((R() - 0.5) * 3, (R() - 0.5) * 1.6, (R() - 0.5) * 3), p: new V3(), v: new V3(0, 0, 1), k: 1 + R() * 0.8, on: true })), M = new THREE.Matrix4(), a = new V3(), sc = new V3(), X = { mesh, f, c: new V3() };
  X.set = (c) => { X.c.copy(c); f.forEach((q) => { q.on = true; q.p.copy(c).add(q.o); q.v.set(0, 0, 0.3); }); }; X.scatter = (p, k) => f.forEach((q) => { a.copy(q.p).sub(p); const l = a.length(); if (l < 6) q.v.addScaledVector(a.normalize(), k * (1.4 - l / 6)); }); X.eat = (p, r) => { let n = 0; f.forEach((q) => { if (q.on && q.p.distanceTo(p) < r) { q.on = false; n++; } }); return n; };
  X.update = (dt, t) => { if (!mesh.visible) return; f.forEach((q, i) => { a.copy(X.c).add(q.o); a.x += Math.sin(t * 0.8 + i) * 0.3; a.sub(q.p); const d = a.length(); q.v.addScaledVector(a.normalize(), dt * Math.min(4, d * 1.4)).multiplyScalar(Math.exp(-dt * 0.9)); q.p.addScaledVector(q.v, dt); M.lookAt(sc.set(0, 0, 0), q.v, UP); M.scale(sc.setScalar(q.on ? q.k : 0)); M.setPosition(q.p); mesh.setMatrixAt(i, M); }); mesh.instanceMatrix.needsUpdate = true; }; return X;
}
