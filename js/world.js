// 空に浮かぶ島と、クジラ・雲・風車など「眺めるもの」
import * as THREE from 'three';
import { rnd, paint, rough, merge, lowpolyMaterial, box, cyl, ball } from './geo.js';

export const SKY = 0xf4c9ae;

// テレポートできる地面（円盤）
export const ISLANDS = [
  { x: 0, y: 0, z: 0, r: 7 },
  { x: 11, y: 1.5, z: -9, r: 3.6 },
];

const C = {
  grass: 0x5f9e6e, grass2: 0x74b07a, rock: 0x9a6b5b, rock2: 0x7c5550,
  trunk: 0x7a4b3a, leaf: 0x2f7d6b, leaf2: 0xe8894f, cream: 0xfff3df,
  navy: 0x27446e, red: 0xd9534a, yellow: 0xf2c14e,
};

function island(i, depth) {
  const parts = [
    cyl(i.r, i.r * 0.96, 0.4, 18, i.x, i.y - 0.2, i.z, C.grass),
    paint(rough(new THREE.CylinderGeometry(i.r * 0.94, i.r * 0.6, depth * 0.45, 12, 2), 0.25)
      .translate(i.x, i.y - 0.4 - depth * 0.2, i.z), C.rock, 0.12),
    paint(rough(new THREE.CylinderGeometry(i.r * 0.62, 0.3, depth * 0.6, 9, 3), 0.3)
      .translate(i.x, i.y - 0.4 - depth * 0.68, i.z), C.rock2, 0.12),
  ];
  for (let k = 0; k < i.r * 5; k++) {
    const a = rnd(0, 6.28), d = i.r * Math.sqrt(rnd(0.08, 0.9));
    parts.push(cyl(rnd(0.2, 0.6), rnd(0.3, 0.7), 0.012, 6, i.x + Math.cos(a) * d, i.y + 0.004, i.z + Math.sin(a) * d, C.grass2));
  }
  return parts;
}

function pine(x, y, z, s) {
  return [
    cyl(0.09 * s, 0.12 * s, 0.6 * s, 5, x, y + 0.3 * s, z, C.trunk),
    cyl(0, 0.75 * s, 1.0 * s, 7, x, y + 1.0 * s, z, C.leaf),
    cyl(0, 0.58 * s, 0.9 * s, 7, x, y + 1.55 * s, z, C.leaf),
    cyl(0, 0.38 * s, 0.75 * s, 7, x, y + 2.05 * s, z, C.leaf),
  ];
}
function roundTree(x, y, z, s) {
  return [
    cyl(0.09 * s, 0.14 * s, 1.1 * s, 5, x, y + 0.55 * s, z, C.trunk),
    ball(0.75 * s, x, y + 1.6 * s, z, C.leaf2, 1),
    ball(0.45 * s, x + 0.5 * s, y + 1.35 * s, z + 0.15 * s, C.leaf2),
  ];
}

function makeWhale() {
  // 断面の輪をつないで胴体を作る [頭からの割合, 半径]
  const L = 9;
  const prof = [[0, 0.12], [0.03, 0.6], [0.1, 1.0], [0.22, 1.28], [0.36, 1.32], [0.5, 1.15], [0.64, 0.84], [0.77, 0.5], [0.88, 0.27], [0.96, 0.16]];
  const SIDES = 10;
  const pos = [], col = [];
  const navy = new THREE.Color(C.navy), cream = new THREE.Color(C.cream), tmp = new THREE.Color();
  const pt = ([s, r], k) => {
    const a = (k / SIDES) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r * 0.85, L * (0.5 - s)];
  };
  const tri = (a, b, c, base) => {
    pos.push(...a, ...b, ...c);
    tmp.copy(base).multiplyScalar(1 + rnd(-0.1, 0.1));
    for (let k = 0; k < 3; k++) col.push(tmp.r, tmp.g, tmp.b);
  };
  for (let i = 0; i < prof.length - 1; i++) {
    for (let k = 0; k < SIDES; k++) {
      const a = pt(prof[i], k), b = pt(prof[i], k + 1), c = pt(prof[i + 1], k), d = pt(prof[i + 1], k + 1);
      const mid = Math.sin(((k + 0.5) / SIDES) * Math.PI * 2);
      const base = mid < -0.5 && i < 7 ? cream : navy;
      tri(a, c, b, base); tri(b, c, d, base);
    }
  }
  for (const s of [-1, 1]) {
    tri([0, 0.05, -4.0], [s * 1.9, 0.05, -5.3], [0, 0.05, -4.75], navy);              // 尾びれ
    tri([s * 1.05, -0.45, 2.0], [s * 3.2, -0.7, 0.3], [s * 1.1, -0.45, 0.9], navy);   // 胸びれ
  }
  tri([0, 1.0, -0.9], [0, 1.45, -1.9], [0, 0.75, -2.0], navy);                        // 背びれ
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const base = Float32Array.from(pos);
  const mat = lowpolyMaterial();
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  const eyes = [];
  for (const s of [-1, 1]) {
    eyes.push(ball(0.15, s * 1.17, -0.12, 2.7, C.cream, 1), ball(0.09, s * 1.29, -0.12, 2.75, 0x14202f, 1));
  }
  mesh.add(new THREE.Mesh(merge(eyes), lowpolyMaterial()));
  mesh.userData.swim = (t) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      const tail = Math.max(0, 1.5 - z) / 6;
      const fin = Math.max(0, Math.abs(x) - 1.35);
      p.setY(i, y + Math.sin(t * 1.5 + z * 0.35) * tail * tail * 1.1 + (z > -1 ? Math.sin(t * 1.5) * fin * 0.35 : 0));
    }
    p.needsUpdate = true;
  };
  return mesh;
}

export function buildWorld(scene) {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 22, 75);
  scene.add(new THREE.HemisphereLight(0xfff1e2, 0x8a7f9c, 2.1));
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.3);
  sun.position.set(-6, 9, 5);
  scene.add(sun);

  // 動かないものは1つのメッシュにまとめて描画を軽くする
  const s = [...island(ISLANDS[0], 8), ...island(ISLANDS[1], 5)];
  const spots = [[-5.4, -2.4, 1.1], [-4.6, -4.2, 1.35], [-6, 0.6, 0.9], [5.9, -1.5, 1.2], [5.9, 1.2, 1], [-3.6, 5, 1.15], [4.2, 4.6, 0.95]];
  spots.forEach(([x, z, k], n) => s.push(...(n % 3 === 1 ? roundTree(x, 0, z, k) : pine(x, 0, z, k))));
  s.push(...roundTree(12.2, 1.5, -10.4, 1.3), ...pine(9.6, 1.5, -10.8, 0.9));
  for (let k = 0; k < 14; k++) {
    const a = rnd(0, 6.28), d = rnd(4.6, 6.4);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (k % 2) s.push(ball(rnd(0.12, 0.32), x, 0.05, z, 0xb9a79c));
    else s.push(cyl(0.012, 0.012, 0.22, 4, x, 0.11, z, C.leaf), ball(0.06, x, 0.24, z, k % 4 ? C.yellow : C.red));
  }
  // 奥の島のベンチ
  s.push(box(1.3, 0.07, 0.4, 11, 1.95, -8.6, C.trunk), box(0.08, 0.45, 0.35, 10.5, 1.72, -8.6, C.trunk), box(0.08, 0.45, 0.35, 11.5, 1.72, -8.6, C.trunk));
  // 風車の塔（ふりかえると見える）
  const mill = [0.6, 5.2];
  s.push(cyl(0.55, 0.85, 2.6, 8, mill[0], 1.3, mill[1], C.cream), cyl(0, 0.75, 0.8, 8, mill[0], 3.0, mill[1], C.red),
    box(0.45, 0.85, 0.1, mill[0], 0.45, mill[1] - 0.79, C.trunk));
  scene.add(new THREE.Mesh(merge(s), lowpolyMaterial()));

  const blades = [cyl(0.1, 0.1, 0.2, 6, 0, 0, 0, C.trunk).rotateX(Math.PI / 2)];
  for (let k = 0; k < 4; k++) blades.push(box(0.3, 1.25, 0.04, 0.12, 0.8, 0, C.cream).rotateZ((k * Math.PI) / 2));
  const wheel = new THREE.Mesh(merge(blades), lowpolyMaterial());
  wheel.position.set(mill[0], 2.55, mill[1] - 0.72);
  scene.add(wheel);

  // 雲
  const clouds = [];
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2 + rnd(-0.1, 0.1), d = rnd(18, 44), y = k % 3 ? rnd(-13, -6) : rnd(6, 15);
    const size = rnd(1.4, 3);
    for (let j = 0; j < 4; j++) {
      clouds.push(ball(size * rnd(0.6, 1), Math.cos(a) * d + (j - 1.5) * size, y + rnd(-0.3, 0.4), Math.sin(a) * d + rnd(-1, 1), 0xfff6ec, 1));
    }
  }
  const cloudMesh = new THREE.Mesh(merge(clouds), lowpolyMaterial());
  scene.add(cloudMesh);

  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(7, 24), new THREE.MeshBasicMaterial({ color: 0xfff0cf, fog: false }));
  sunDisc.position.set(-34, 20, -52);
  sunDisc.lookAt(0, 1.6, 0);
  scene.add(sunDisc);

  const whale = makeWhale();
  scene.add(whale);
  const birdGeo = paint(new THREE.BufferGeometry().setFromPoints(
    [[0, 0, 0.25], [0.55, 0.18, -0.1], [0, 0, -0.12], [0, 0, 0.25], [0, 0, -0.12], [-0.55, 0.18, -0.1]].map((v) => new THREE.Vector3(...v))), C.cream);
  birdGeo.computeVertexNormals();
  const birdMat = lowpolyMaterial(); birdMat.side = THREE.DoubleSide;
  const birds = new THREE.InstancedMesh(birdGeo, birdMat, 9);
  birds.frustumCulled = false;
  scene.add(birds);

  const pathAt = (a, out) => out.set(Math.cos(a) * 14, 7.6 + Math.sin(a * 2 + 1.2) * 1.6, -3 + Math.sin(a) * 11);
  const next = new THREE.Vector3(), o = new THREE.Object3D();
  function update(t) {
    const a = -2.35 + t * 0.075;
    pathAt(a, whale.position);
    whale.lookAt(pathAt(a + 0.05, next));
    whale.userData.swim(t);
    for (let i = 0; i < 9; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      pathAt(a + 0.52 - row * 0.05, o.position);
      pathAt(a + 0.6 - row * 0.05, next);
      const lift = 1 + Math.sin(t * 0.8 + i) * 0.2 + (side * row) * 0.35;
      o.position.y += lift; next.y += lift;
      o.lookAt(next);
      o.scale.set(1, Math.sin(t * 7 + i * 1.3) * 2.2, 1);
      o.updateMatrix();
      birds.setMatrixAt(i, o.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
    wheel.rotation.z = t * 0.6;
    cloudMesh.rotation.y = t * 0.004;
  }
  return { whale, update };
}
