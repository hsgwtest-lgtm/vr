// 6軸ロボット。手前の1台は本物の動き、奥の2台は決まった動きをくり返す
import * as THREE from 'three';
import { Kit, C, lathe, link } from './kit.js';
import { ROBOT } from './layout.js';
import { ARM as R, ik, HOME } from './plant.js';
import { ease } from './vec.js';

const YS = R.ped + R.d1, GAP = 0.0454;
export const BACK = [[-1.9, -5.6, 1.25], [0.6, -5.6, 1.25]];
/* 動かない台座 */
export function pedestal(k, x, z, s) {
  k.push(x, 0, z, 0, 0, 0, s); k.box(0.46, 0.03, 0.46, 0, 0.015, 0, C.graph); k.box(0.3, R.ped - 0.05, 0.3, 0, R.ped / 2, 0, C.dark, { m: 'paint' }); k.box(0.36, 0.025, 0.36, 0, R.ped - 0.012, 0, C.graph);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.014, 0.02, a * 0.19, 0.036, b * 0.19, C.steel, { seg: 6, m: 'metal', c: 0 });
  k.rev([[0, 0], [0.155, 0], [0.155, 0.03], [0.135, 0.05], [0.135, 0.1], [0, 0.1]], 0, R.ped, 0, C.graph, { seg: 24 }); k.label(0.22, 0.07, 0, 0.19, 0.1505, 'ロボット架台', { dpm: 500, under: C.dark }); k.pop();
}
const P = 'paint', ME = 'metal';
const J = [
  (q) => { q.rev([[0, 0], [0.135, 0], [0.135, 0.035], [0.12, 0.05], [0.12, 0.15], [0, 0.15]], 0, R.ped + 0.1, 0, C.orange, { seg: 24, m: P }); q.ext([[-0.15, 0], [0.09, 0], [0.205, 0.16], [0.205, 0.27], [0.13, 0.32], [0.02, 0.3], [-0.15, 0.16]], 0.13, 0, R.ped + 0.2, 0.025, C.orange, { c: 0.016, m: P }); q.cyl(0.1, 0.1, R.a1, YS, 0.135, C.graph, { ax: 'z', seg: 22 }); q.cyl(0.055, 0.03, R.a1, YS, 0.195, C.dark, { ax: 'z', seg: 16 }); q.box(0.12, 0.11, 0.15, -0.1, R.ped + 0.36, 0, C.graph, { c: 0.012 }); },
  (q) => { q.ext(link(R.l2, 0.098, 0.078), 0.085, 0, 0, -0.088, C.orange, { c: 0.012, m: P }); q.ext(link(R.l2 * 0.62, 0.044, 0.036), 0.012, R.l2 * 0.2, 0, -0.1325, C.orange2, { c: 0.003, m: P }); q.cyl(0.088, 0.06, 0, 0, -0.02, C.graph, { ax: 'z', seg: 22 }); q.cyl(0.05, 0.016, 0, 0, -0.137, C.graph, { ax: 'z', seg: 16 }); q.cyl(0.042, 0.016, R.l2, 0, -0.137, C.graph, { ax: 'z', seg: 16 }); q.label(0.2, 0.056, R.l2 * 0.5, 0, -0.1395, 'LAB-6', { bg: 'none', fg: '#fff', size: 0.95, ry: Math.PI, dpm: 700, under: C.orange2 }); q.label(0.2, 0.056, R.l2 * 0.5, 0, -0.0445, 'LAB-6', { bg: 'none', fg: '#fff', size: 0.95, dpm: 700, under: C.orange }); q.pipe([[0.05, 0.1, -0.06], [0.16, 0.115, -0.05], [0.36, 0.105, -0.05], [0.5, 0.09, -0.04]], 0.013, C.black, { m: 'rubber' }); },
  (q) => { q.cyl(0.074, 0.15, 0, 0, 0.022, C.graph, { ax: 'z', seg: 22 }); q.cyl(0.04, 0.02, 0, 0, 0.105, C.dark, { ax: 'z', seg: 14 }); q.ext([[-0.13, -0.04], [-0.09, -0.065], [0.1, -0.065], [0.34, -0.046], [0.34, 0.046], [0.1, 0.072], [-0.09, 0.072], [-0.13, 0.045]], 0.12, 0, 0, 0.018, C.orange, { c: 0.014, m: P }); q.box(0.05, 0.075, 0.085, -0.14, 0.003, 0.018, C.graph, { c: 0.008 }); q.pipe([[-0.05, 0.085, 0], [0.06, 0.115, 0], [0.22, 0.1, 0], [0.36, 0.068, 0]], 0.012, C.black, { m: 'rubber' });
    q.cyl(0.046, 0.03, 0.355, 0, 0.004, C.graph, { ax: 'x', seg: 18 }); for (const z of [-0.05, 0.05]) q.ext([[0.365, -0.036], [0.5, -0.036], [0.565, -0.012], [0.565, 0.012], [0.5, 0.036], [0.365, 0.036]], 0.03, 0, 0, z, C.orange, { c: 0.007, m: P }); q.box(0.05, 0.07, 0.11, 0.395, 0, 0, C.orange, { c: 0.01, m: P }); },
  (q) => { q.cyl(0.042, 0.066, 0, 0, 0, C.graph, { ax: 'z', seg: 20 }); q.cyl(0.022, 0.14, 0, 0, 0, C.steel, { ax: 'z', seg: 12, m: ME }); q.cyl(0.034, 0.05, 0.04, 0, 0, C.graph, { ax: 'x', seg: 18 }); },
  (q) => { q.cyl(0.038, 0.016, 0.072, 0, 0, C.steel, { ax: 'x', seg: 20, m: ME }); q.box(0.05, 0.075, 0.15, 0.105, 0, 0, C.dark, { c: 0.008 }); q.box(0.012, 0.05, 0.19, 0.134, 0, 0, C.steel, { m: ME, c: 0.002 }); q.box(0.02, 0.012, 0.04, 0.105, 0.043, 0, C.blue); },
  (q) => { q.box(0.1, 0.05, 0.012, 0.185, 0, 0.0105, C.steel, { m: ME, c: 0.003 }); q.box(0.03, 0.05, 0.03, 0.145, 0, 0.018, C.graph, { c: 0.004 }); q.box(0.07, 0.044, 0.005, 0.198, 0, 0.0025, C.black, { m: 'rubber', c: 0 }); },
];
export class Robots {
  constructor(scene, mat, shadow) {
    this.g = J.map((f, i) => { const q = new Kit(); f(q); const m = new THREE.InstancedMesh(q.geo(), mat, i === 5 ? 6 : 3); m.frustumCulled = false; scene.add(m); shadow.add(m); return m; });
    const o = () => new THREE.Object3D(); this.root = o(); this.j = [o(), o(), o(), o(), o()]; const [a, b, c, d, e] = this.j; this.root.add(a); a.add(b); b.add(c); c.add(d); d.add(e); b.position.set(R.a1, YS, 0); c.position.set(R.l2, 0, 0); d.position.set(R.l3, 0, 0); this.f = [o(), o()]; this.f.forEach((f, i) => { e.add(f); f.rotation.x = i ? Math.PI : 0; });
    this.tip = new THREE.Vector3(); this.t = 0; this.phase = BACK.map(() => 0);
  }
  pose(n, x, z, s, q, grip) {
    const [a, b, c, d, e] = this.j; this.root.position.set(x, 0, z); this.root.scale.setScalar(s); a.rotation.y = q[0]; b.rotation.z = q[1]; c.rotation.z = q[2]; d.rotation.z = q[4]; e.rotation.x = q[5]; const g = 0.082 + (GAP - 0.082) * grip; this.f[0].position.z = g; this.f[1].position.z = -g; this.root.updateMatrixWorld(true);
    [a, b, c, d, e].forEach((o, i) => this.g[i].setMatrixAt(n, o.matrixWorld)); this.f.forEach((o, i) => this.g[5].setMatrixAt(n * 2 + i, o.matrixWorld));
  }
  sync(rb, dt) {
    this.pose(0, ROBOT.x, ROBOT.z, ROBOT.k, rb.q, rb.grip); this.t += dt;
    BACK.forEach(([x, z, s], i) => {                                 // 奥の2台：つかんで運ぶ動きを、時間で決めた形で
      const T = 6.4, u = ((this.t + i * 2.7) % T) / T, W = (dx, y, dz) => ik(ROBOT.x + dx, y, ROBOT.z + dz), K = [[0, W(0.55, 1.35, 0.72)], [0.16, W(0.55, 1.0, 0.78)], [0.26, W(0.55, 1.4, 0.72)], [0.5, W(-0.75, 1.45, 0.1)], [0.62, W(-0.8, 1.05, -0.1)], [0.74, W(-0.75, 1.45, 0.1)], [1, W(0.55, 1.35, 0.72)]];
      let k = 0; while (k < K.length - 2 && u > K[k + 1][0]) k++; const e = ease(Math.min(1, (u - K[k][0]) / (K[k + 1][0] - K[k][0]))), q = K[k][1].map((v, n) => v + (K[k + 1][1][n] - v) * e); this.pose(i + 1, x, z, s, q, u > 0.16 && u < 0.64 ? 1 : 0);
    });
    for (const m of this.g) m.instanceMatrix.needsUpdate = true;
  }
}
export { HOME };
