// 夕暮れのあとの空。月・雲海・遠くの島と、足場
import * as THREE from 'three';
import { rnd, paint, rough, merge, lowpolyMaterial, box, cyl, ball } from './geo.js';

export const SKY = 0x24495c;

export function buildWorld(scene) {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 26, 85);
  scene.add(new THREE.HemisphereLight(0xcfe6ee, 0x4a4058, 2.0));
  const key = new THREE.DirectionalLight(0xffe7c2, 2.4);
  key.position.set(5, 8, 7);
  scene.add(key);

  const s = [];
  // 足場：8角の石床。ふちの柱が「前」と距離の目印になる
  s.push(cyl(2.3, 2.2, 0.3, 8, 0, -0.15, 0, 0xb9a48e), cyl(1.75, 1.75, 0.02, 8, 0, 0.005, 0, 0xcdb99f),
    paint(rough(new THREE.CylinderGeometry(2.15, 0.4, 3.6, 8, 3), 0.2).translate(0, -2.1, 0), 0x5b4a5e, 0.12));
  s.push(box(0.5, 0.015, 0.1, 0, 0.022, -1.3, 0xe4572e), box(0.1, 0.015, 0.5, 0, 0.022, -1.2, 0xe4572e));
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2, x = Math.cos(a) * 2.05, z = Math.sin(a) * 2.05;
    s.push(cyl(0.09, 0.13, 0.55, 5, x, 0.27, z, 0x8a7568), ball(0.11, x, 0.62, z, 0xffc857));
  }
  // 遠くの島
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.35, d = rnd(27, 42), r = rnd(3, 6), y = rnd(-7, 3);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    s.push(cyl(r, r * 0.95, 0.6, 9, x, y, z, 0x4c8577),
      paint(rough(new THREE.CylinderGeometry(r * 0.93, 0.4, r * 1.9, 8, 3), 0.5).translate(x, y - r * 0.95 - 0.3, z), 0x5b4a5e, 0.12));
    for (let j = 0; j < 5; j++) {
      const px = x + rnd(-0.6, 0.6) * r, pz = z + rnd(-0.6, 0.6) * r, h = rnd(1.4, 2.8);
      s.push(cyl(0, h * 0.42, h, 6, px, y + 0.3 + h / 2, pz, 0x2f6f68));
    }
    if (k % 3 === 0) {
      s.push(cyl(0.45, 0.65, 3.6, 7, x, y + 2, z, 0xf3e3c8), cyl(0, 0.75, 0.9, 7, x, y + 4.7, z, 0xe4572e), cyl(0.4, 0.4, 0.5, 7, x, y + 4, z, 0xffc857));
    }
  }
  scene.add(new THREE.Mesh(merge(s), lowpolyMaterial()));

  // 足もとに広がる雲海
  const c = [];
  for (let k = 0; k < 60; k++) {
    const a = rnd(0, 6.28), d = rnd(7, 60), r = rnd(2, 4.5);
    c.push(paint(new THREE.IcosahedronGeometry(r, 1).scale(1.5, 0.5, 1.1).translate(Math.cos(a) * d, rnd(-13, -10.5), Math.sin(a) * d), 0x6f95a3));
  }
  const clouds = new THREE.Mesh(merge(c), lowpolyMaterial());
  scene.add(clouds);

  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 2), new THREE.MeshBasicMaterial({ color: 0xffe9c4, fog: false }));
  moon.position.set(-22, 25, -68);
  scene.add(moon);

  const pts = [];
  for (let k = 0; k < 260; k++) {
    const a = rnd(0, 6.28), e = Math.asin(rnd(0.08, 1));
    pts.push(new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(95));
  }
  scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), new THREE.PointsMaterial({ color: 0xdfeff2, size: 0.45, fog: false })));
  return { update: (t) => { clouds.rotation.y = t * 0.006; } };
}
