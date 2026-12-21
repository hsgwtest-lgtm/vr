// さわれるもの：テーブルの上の小物、缶のタワー、紙ふぶき
import * as THREE from 'three';
import * as CANNON from '../vendor/cannon-es.js';
import { paint, merge, lowpolyMaterial, box, cyl, ball } from './geo.js';
import { ISLANDS } from './world.js';
import { sfx } from './sound.js';

const TABLE = { x: 0, z: -0.72, w: 1.5, d: 0.55 };
const CRATE = { x: 0, z: -3.3, w: 1.0, d: 0.55, h: 0.85 };
const CAN = { r: 0.075, h: 0.2 };

const star = () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.045 : 0.1, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025);
};

const ITEMS = [
  { r: 0.075, geo: () => [ball(0.075, 0, 0, 0, 0xd9534a, 1), cyl(0.008, 0.01, 0.05, 4, 0, 0.09, 0, 0x7a4b3a), box(0.05, 0.008, 0.025, 0.03, 0.1, 0, 0x2f7d6b)] }, // りんご
  { half: [0.07, 0.07, 0.07], geo: () => [box(0.14, 0.14, 0.14, 0, 0, 0, 0x4f86c6)] },                                              // つみき
  { r: 0.085, geo: () => [ball(0.085, 0, 0, 0, 0xf2c14e, 1)] },                                                                     // ボール
  { half: [0.095, 0.035, 0.095], geo: () => [paint(new THREE.TorusGeometry(0.062, 0.034, 6, 10).rotateX(Math.PI / 2), 0xe58fb0)] },    // ドーナツ
  { half: [0.085, 0.085, 0.03], geo: () => [paint(star(), 0xffe08a)] },                                                              // ほし
];

export function buildToys(scene) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -8, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.defaultContactMaterial.friction = 0.45;
  world.defaultContactMaterial.restitution = 0.25;

  const fixed = (shape, x, y, z) => {
    const b = new CANNON.Body({ mass: 0, shape, position: new CANNON.Vec3(x, y, z) });
    world.addBody(b);
    return b;
  };
  ISLANDS.forEach((i) => fixed(new CANNON.Cylinder(i.r, i.r, 1, 18), i.x, i.y - 0.5, i.z));
  fixed(new CANNON.Box(new CANNON.Vec3(CRATE.w / 2, CRATE.h / 2, CRATE.d / 2)), CRATE.x, CRATE.h / 2, CRATE.z);

  // テーブル（座っていても届くよう、頭の高さに合わせて上下する）
  let tableY = 0.82;
  const tableBody = fixed(new CANNON.Box(new CANNON.Vec3(TABLE.w / 2, 0.1, TABLE.d / 2)), TABLE.x, 0, TABLE.z);
  const legs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push(box(0.06, 1, 0.06, sx * 0.66, -0.55, sz * 0.2, 0x7a4b3a));
  const table = new THREE.Mesh(merge([box(TABLE.w, 0.05, TABLE.d, 0, -0.025, 0, 0xc98b5e), ...legs]), lowpolyMaterial());
  scene.add(table);

  const crate = [box(CRATE.w, CRATE.h, CRATE.d, 0, CRATE.h / 2, 0, 0xb87950)];
  for (const y of [0.05, CRATE.h - 0.05]) crate.push(box(CRATE.w + 0.04, 0.1, CRATE.d + 0.04, 0, y, 0, 0x8f5a40));
  const crateMesh = new THREE.Mesh(merge(crate), lowpolyMaterial());
  crateMesh.position.set(CRATE.x, 0, CRATE.z);
  scene.add(crateMesh);

  const toys = [];
  function add(kind, parts, shape, mass, radius) {
    const mesh = new THREE.Mesh(merge(parts), lowpolyMaterial());
    scene.add(mesh);
    const body = new CANNON.Body({ mass, shape, linearDamping: 0.05, angularDamping: 0.25, sleepSpeedLimit: 0.15, sleepTimeLimit: 0.5 });
    world.addBody(body);
    const toy = { kind, mesh, body, radius, home: new THREE.Vector3(), held: null, away: 0, lastHit: 0 };
    body.addEventListener('collide', (e) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      const now = performance.now();
      if (v < 0.7 || now - toy.lastHit < 90) return;
      toy.lastHit = now;
      sfx[kind === 'can' ? 'can' : 'thud'](mesh.position, v);
      if (toy.held && toy.held.pulse) toy.held.pulse(0.6, 40);
    });
    toys.push(toy);
    return toy;
  }
  const items = ITEMS.map((d) => add('item', d.geo(),
    d.r ? new CANNON.Sphere(d.r) : new CANNON.Box(new CANNON.Vec3(...d.half)), 0.5, d.r || Math.max(...d.half)));
  const cans = [];
  const canColors = [0xd9534a, 0x3f8f86, 0xf2c14e, 0x27446e];
  for (let i = 0; i < 10; i++) {
    cans.push(add('can', [
      cyl(CAN.r, CAN.r, CAN.h * 0.72, 10, 0, 0, 0, canColors[i % 4]),
      cyl(CAN.r * 0.96, CAN.r, CAN.h * 0.14, 10, 0, CAN.h * 0.43, 0, 0xe9e4da),
      cyl(CAN.r, CAN.r * 0.96, CAN.h * 0.14, 10, 0, -CAN.h * 0.43, 0, 0xe9e4da),
    ], new CANNON.Box(new CANNON.Vec3(CAN.r, CAN.h / 2, CAN.r)), 0.16, CAN.r));
  }

  // 1つ動いたら全部起こす（支えを失った缶が宙に残らないように）
  cans.forEach((c) => c.body.addEventListener('wakeup', () => cans.forEach((d) => d.body.wakeUp())));

  function place(toy) {
    const b = toy.body;
    b.type = CANNON.Body.DYNAMIC;
    b.position.copy(toy.home);
    b.quaternion.set(0, 0, 0, 1);
    b.velocity.setZero(); b.angularVelocity.setZero();
    b.wakeUp();
    toy.away = 0;
  }
  function setTableHeight(y) {
    tableY = y;
    table.position.set(TABLE.x, y, TABLE.z);
    tableBody.position.y = y - 0.1;
    tableBody.aabbNeedsUpdate = true;
    items.forEach((t, i) => {
      t.home.set(TABLE.x + (i - 2) * 0.27, y + 0.1, TABLE.z + (i % 2 ? 0.06 : -0.04));
      if (!t.held) place(t);
    });
  }
  function stackCans() {
    let n = 0;
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4 - row; k++) {
        const c = cans[n++];
        c.home.set(CRATE.x + (k - (3 - row) / 2) * (CAN.r * 2 + 0.02), CRATE.h + CAN.h / 2 + row * CAN.h + 0.001, CRATE.z);
        if (c.held) release(c, null);
        place(c);
      }
    }
    cans.forEach((c) => c.body.sleep());
  }
  setTableHeight(tableY);
  stackCans();

  // 丸い影：高さの手がかりになる。1回の描画でまとめて出す
  const shadows = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x3a2b3f, transparent: true, opacity: 0.28, depthWrite: false }), toys.length);
  shadows.frustumCulled = false;
  scene.add(shadows);
  const within = (p, b) => Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2;
  function floorAt(p) {
    if (within(p, TABLE) && p.y > tableY - 0.05) return tableY;
    if (within(p, CRATE) && p.y > CRATE.h - 0.05) return CRATE.h;
    for (const i of ISLANDS) if (Math.hypot(p.x - i.x, p.z - i.z) < i.r && p.y > i.y - 0.05) return i.y;
    return -99;
  }

  // 紙ふぶき
  const N = 90;
  const paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
  paper.frustumCulled = false; paper.visible = false;
  const bits = Array.from({ length: N }, (_, i) => {
    paper.setColorAt(i, new THREE.Color([0xd9534a, 0xf2c14e, 0x3f8f86, 0xfff3df, 0xe58fb0][i % 5]));
    return { p: new THREE.Vector3(), v: new THREE.Vector3(), s: Math.random() * 6 };
  });
  scene.add(paper);
  let party = 0;

  function grab(toy, hand) {
    if (toy.held) toy.held.toy = null;
    toy.held = hand;
    toy.body.type = CANNON.Body.KINEMATIC;
    toy.body.wakeUp();
    toy.away = 0;
    sfx.grab(toy.mesh.position);
  }
  function release(toy, velocity, spin) {
    if (toy.held) toy.held.toy = null;
    toy.held = null;
    toy.body.type = CANNON.Body.DYNAMIC;
    toy.body.wakeUp();
    if (velocity) toy.body.velocity.copy(velocity); else toy.body.velocity.setZero();
    if (spin) toy.body.angularVelocity.copy(spin); else toy.body.angularVelocity.setZero();
  }

  const state = { down: 0, clears: 0, onChange: () => {} };
  let restack = 0;
  const o = new THREE.Object3D();
  const up = new CANNON.Vec3(0, 1, 0), tmp = new CANNON.Vec3();

  function update(dt, t) {
    world.step(1 / 72, dt, 4);
    toys.forEach((toy, i) => {
      const { body, mesh } = toy;
      if (!toy.held) { mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion); }
      const p = mesh.position;
      if (toy.kind === 'item' && !toy.held) {
        toy.away = p.distanceTo(toy.home) > 0.75 ? toy.away + dt : 0;
        if (toy.away > 6 || p.y < -10) place(toy);
      }
      const y = floorAt(p), h = p.y - y;
      o.position.set(p.x, y + 0.016, p.z);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(y < -50 ? 0.0001 : toy.radius * 1.15 * Math.max(0.35, 1 - h * 0.25));
      o.updateMatrix();
      shadows.setMatrixAt(i, o.matrix);
    });
    shadows.instanceMatrix.needsUpdate = true;

    // 倒れた缶を数える
    let down = 0;
    for (const c of cans) {
      c.body.quaternion.vmult(up, tmp);
      if (c.held || tmp.y < 0.7 || c.body.position.y < CRATE.h) down++;
    }
    if (restack > 0) {
      restack -= dt;
      if (restack <= 0) { stackCans(); state.down = 0; state.onChange(state); }
    } else if (down !== state.down) {
      state.down = down;
      if (down === cans.length) {
        state.clears++;
        restack = 5; party = 4;
        paper.visible = true;
        bits.forEach((b) => {
          b.p.set(CRATE.x, CRATE.h + 0.4, CRATE.z);
          b.v.set((Math.random() - 0.5) * 3.2, 2.5 + Math.random() * 3, (Math.random() - 0.3) * 3);
        });
        sfx.clear();
      }
      state.onChange(state);
    }
    if (party > 0) {
      party -= dt;
      bits.forEach((b, i) => {
        b.v.y = Math.max(-0.9, b.v.y - 5 * dt);
        b.v.x *= 1 - dt; b.v.z *= 1 - dt;
        b.p.addScaledVector(b.v, dt);
        o.position.copy(b.p);
        o.rotation.set(t * 5 + b.s, t * 3 + b.s, 0);
        o.scale.setScalar(Math.min(1, Math.max(0.001, party)));
        o.updateMatrix();
        paper.setMatrixAt(i, o.matrix);
      });
      paper.instanceMatrix.needsUpdate = true;
      if (party <= 0) paper.visible = false;
    }
  }
  // テーブルや台の上・中には降りられないようにする
  const blocked = (p) => [TABLE, CRATE].some((b) => Math.abs(p.x - b.x) < b.w / 2 + 0.25 && Math.abs(p.z - b.z) < b.d / 2 + 0.25);
  return { toys, items, cans, blocked, grab, release, setTableHeight, stackCans, update, state };
}
