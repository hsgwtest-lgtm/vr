// 怪獣の形。どれも +Z が前、足もとが y=0
import * as THREE from 'three';
import { merge, paint, box, cyl, ball } from './geo.js';

const P = (geo, color) => paint(geo, color);
const cone = (r, h, x, y, z, rx, color, seg = 5) => P(new THREE.ConeGeometry(r, h, seg).rotateX(rx).translate(x, y, z), color);

function kit() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x000000 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xfff07a, fog: false });
  const g = new THREE.Group();
  const mesh = (parts, parent = g) => { const m = new THREE.Mesh(merge(parts), mat); parent.add(m); return m; };
  const pivot = (x, y, z, parent = g) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };
  return { g, mat, glow, mesh, pivot };
}

export function crabModel(gray = false) {
  const k = kit(), C = gray ? 0x9a9aa6 : 0xe4572e, D = gray ? 0x6e6e7a : 0xb53c30, L = gray ? 0x5a5a66 : 0x8a3330;
  const parts = [box(3, 1.2, 2.4, 0, 1.6, 0, C), box(2.5, 0.6, 2, 0, 2.4, -0.1, D), cyl(0.12, 0.12, 0.8, 4, 0.6, 2.6, 1.0, D), cyl(0.12, 0.12, 0.8, 4, -0.6, 2.6, 1.0, D),
    ball(0.28, 0.6, 3.05, 1.0, 0xf3e3c8), ball(0.28, -0.6, 3.05, 1.0, 0xf3e3c8), ball(0.13, 0.6, 3.1, 1.25, 0x1b1b24), ball(0.13, -0.6, 3.1, 1.25, 0x1b1b24)];
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) parts.push(P(new THREE.BoxGeometry(0.28, 2.1, 0.28).rotateZ(s * 0.8).translate(s * 2.1, 0.85, (j - 1) * 0.75), L));
  k.mesh(parts);
  k.claws = [-1, 1].map((s) => {
    const p = k.pivot(s * 1.3, 1.8, 1.1);
    k.mesh([box(0.9, 0.7, 1.4, 0, 0, 0.7, C), box(0.35, 0.5, 0.9, s * 0.25, 0.25, 1.75, D), box(0.35, 0.35, 0.8, s * -0.2, -0.2, 1.7, D)], p);
    return p;
  });
  k.spheres = [{ o: new THREE.Vector3(0, 1.8, 0.3), r: 2.0 }];
  return k;
}

export function birdModel() {
  const k = kit();
  k.mesh([P(new THREE.IcosahedronGeometry(1.2, 1).scale(1, 0.8, 1.8), 0x3f9e8e), ball(0.8, 0, 0.5, 1.7, 0x3f9e8e), cone(0.35, 1.2, 0, 0.35, 2.8, Math.PI / 2, 0xffc857, 4),
    P(new THREE.BoxGeometry(1.6, 0.12, 1.4).translate(0, 0.2, -2.3), 0xe4572e)]);
  const eyes = new THREE.Mesh(merge([ball(0.2, 0.42, 0.8, 2.1, 0xffffff), ball(0.2, -0.42, 0.8, 2.1, 0xffffff)]), k.glow);
  k.g.add(eyes); k.glow.color.set(0xf3e3c8);
  k.wings = [-1, 1].map((s) => {
    const p = k.pivot(s * 0.7, 0.35, 0.2);
    k.mesh([P(new THREE.BoxGeometry(3.6, 0.14, 1.8).translate(s * 1.8, 0, 0), 0x2f7d6b), P(new THREE.BoxGeometry(1.4, 0.16, 1.2).translate(s * 3.9, 0, -0.3), 0xe4572e)], p);
    return p;
  });
  k.spheres = [{ o: new THREE.Vector3(0, 0.2, 0.6), r: 2.6 }];
  return k;
}

// ドスン（中型）とヌシ（大型）。ヌシは結晶と胸のコアを持つ
export function dosunModel(boss = false) {
  const k = kit();
  const B = boss ? 0x2f4a72 : 0x6e4a8e, BELLY = boss ? 0xd9c4ad : 0xf3e3c8, SP = boss ? 0xe4572e : 0xffc857, DK = boss ? 0x22365a : 0x523670;
  k.legs = [-1, 1].map((s) => { const p = k.pivot(s * 2.4, 5.6, 0); k.mesh([box(2.7, 5.6, 3.1, 0, -2.8, 0, DK), box(3.2, 1.1, 4.4, 0, -5.05, 0.7, DK), cone(0.4, 1, s * 0.9, -5.2, 3.2, Math.PI / 2, 0xf3e3c8, 4), cone(0.4, 1, s * -0.6, -5.2, 3.2, Math.PI / 2, 0xf3e3c8, 4)], p); return p; });
  const body = [box(7, 8, 5.6, 0, 9.6, -0.4, B), box(6, 2.2, 5, 0, 5.8, -0.4, DK), box(4.6, 6.2, 0.6, 0, 9.2, 2.5, BELLY),
    box(2.6, 2.6, 4.2, 0, 5.4, -4.6, B), box(1.8, 1.8, 4, 0, 3.8, -8.2, B), box(1.1, 1.1, 3.2, 0, 2.6, -11.3, DK)];
  for (const [y, z, h] of [[13, -3.0, 2.4], [10.4, -3.4, 2.8], [7.8, -3.4, 2.4], [5.8, -6.2, 1.8], [4.2, -9.4, 1.4]]) body.push(cone(0.9, h, 0, y, z - h / 2, -Math.PI / 2, SP, 4));
  k.mesh(body);
  k.head = k.pivot(0, 13.6, 0.8);
  k.mesh([box(4.4, 3.2, 4.6, 0, 0.9, 1.4, B), box(3.2, 1.4, 2.6, 0, 0.4, 4.4, B), cone(0.5, 1.8, 1.6, 2.9, 0.4, -0.5, SP, 4), cone(0.5, 1.8, -1.6, 2.9, 0.4, -0.5, SP, 4)], k.head);
  const eyes = new THREE.Mesh(merge([ball(0.45, 1.3, 1.5, 3.5, 0xffffff), ball(0.45, -1.3, 1.5, 3.5, 0xffffff)]), k.glow);
  k.head.add(eyes);
  k.jaw = k.pivot(0, -0.3, 0.6, k.head);
  k.mesh([box(3.0, 0.9, 4.2, 0, -0.5, 2.6, BELLY), cone(0.2, 0.6, 0.9, 0.1, 4.2, Math.PI, 0xffffff, 4), cone(0.2, 0.6, -0.9, 0.1, 4.2, Math.PI, 0xffffff, 4)], k.jaw);
  k.mouth = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: boss ? 0x9ff6ff : 0xffb35a, fog: false }));
  k.mouth.position.set(0, 0.1, 4.6); k.mouth.scale.setScalar(0.001); k.head.add(k.mouth);
  k.arms = [-1, 1].map((s) => {
    const p = k.pivot(s * 4.3, 11.6, 0.6);
    k.mesh([box(1.9, 1.9, 5, 0, 0, 2.4, B), ball(1.3, 0, 0, 0, DK), cone(0.35, 1.6, s * 0.6, 0, 5.4, Math.PI / 2, 0xf3e3c8, 4), cone(0.35, 1.6, 0, 0.6, 5.4, Math.PI / 2, 0xf3e3c8, 4), cone(0.35, 1.6, s * -0.6, 0, 5.4, Math.PI / 2, 0xf3e3c8, 4)], p);
    p.rotation.x = 0.7;
    return p;
  });
  k.spheres = [{ o: new THREE.Vector3(0, 9.6, 0), r: 4.6 }, { o: new THREE.Vector3(0, 14.6, 3), r: 2.9, weak: true }];
  if (boss) {
    const crystalMat = new THREE.MeshLambertMaterial({ color: 0x9ff6ff, emissive: 0x2a8fa0, flatShading: true });
    k.crystals = [[-4.3, 13.4, 1.0], [4.3, 13.4, 1.0], [-2.1, 11.4, 2.9], [2.1, 11.4, 2.9]].map(([x, y, z]) => {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.1).scale(1, 1.5, 1), crystalMat.clone());
      m.position.set(x, y, z); k.g.add(m);
      k.spheres.push({ o: m.position.clone(), r: 1.6, crystal: m, hp: 5 });
      return m;
    });
    k.door = new THREE.Mesh(merge([box(2.4, 2.4, 0.5, 0, 0, 0, 0x8a7a6a), box(2.6, 0.3, 0.6, 0, 0, 0, SP)]), k.mat);
    k.door.position.set(0, 8.4, 2.9); k.g.add(k.door);
    k.core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), new THREE.MeshBasicMaterial({ color: 0xff6a3a, fog: false }));
    k.core.position.set(0, 8.4, 2.7); k.g.add(k.core);
    k.spheres.push({ o: k.core.position.clone(), r: 1.9, core: true });
    k.spheres[0].armor = true; k.spheres[1].armor = true; k.spheres[1].weak = false;
  }
  return k;
}

export function balloonModel() {
  const k = kit();
  k.mesh([ball(1.7, 0, 0, 0, 0xffc857, 1), cone(0.4, 0.6, 0, -1.8, 0, Math.PI, 0xe4572e, 5), box(0.08, 5, 0.08, 0, -4.4, 0, 0xf3e3c8), box(1, 0.8, 1, 0, -7, 0, 0x7a4b3a)]);
  k.spheres = [{ o: new THREE.Vector3(0, 0, 0), r: 2.3 }];
  return k;
}

export function turretModel() {
  const k = kit();
  k.mesh([cyl(2.6, 3.2, 2, 8, 0, 1, 0, 0x6a7080), cyl(2.8, 2.8, 0.3, 8, 0, 2.1, 0, 0xe4572e)]);
  k.head = k.pivot(0, 3, 0);
  k.mesh([ball(1.8, 0, 0, 0, 0x9aa0ad, 1), box(0.9, 0.9, 4, 0, 0, 2.4, 0x2f3340), box(1.3, 1.3, 0.5, 0, 0, 4.4, 0xe4572e)], k.head);
  k.spheres = [{ o: new THREE.Vector3(0, 2.5, 0), r: 3 }];
  return k;
}
