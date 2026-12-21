// 敵：ドローン（撃つ）・トビウオ（突っこむ）・ダルマ（固い）・ボス
import * as THREE from 'three';
import { paint, merge, lowpolyMaterial, box, cyl, ball } from './geo.js';
import { sfx } from './sound.js';

const CREAM = 0xf6e6cc, CORAL = 0xe4572e, GOLD = 0xffc857, INK = 0x24303f, MINT = 0x76c7b0;
const tri = (a, b, c, color) => {
  const g = new THREE.BufferGeometry().setFromPoints([a, b, c].map((p) => new THREE.Vector3(...p)));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  return paint(g, color);
};
// どれも +Z が前（プレイヤーの方を向く）
const GEO = {
  drone: merge([ball(0.34, 0, 0, 0, CREAM, 1), cyl(0.36, 0.36, 0.1, 8, 0, 0.02, 0, CORAL), box(1.15, 0.06, 0.1, 0, 0.12, 0, INK), cyl(0.05, 0.05, 0.2, 5, 0.55, 0.2, 0, INK), cyl(0.05, 0.05, 0.2, 5, -0.55, 0.2, 0, INK), cyl(0.09, 0.02, 0.22, 5, 0, -0.4, 0, INK)]),
  rotor: merge([box(0.62, 0.02, 0.07, 0.55, 0.31, 0, MINT), box(0.62, 0.02, 0.07, -0.55, 0.31, 0, MINT)]),
  dart: merge([paint(new THREE.ConeGeometry(0.2, 1.1, 5).rotateX(Math.PI / 2), CORAL), tri([0.08, 0.03, 0.15], [0.85, 0.14, -0.45], [0.08, 0.03, -0.35], GOLD), tri([-0.08, 0.03, 0.15], [-0.08, 0.03, -0.35], [-0.85, 0.14, -0.45], GOLD), tri([0, 0, -0.35], [0, 0.4, -0.75], [0, -0.3, -0.7], GOLD)]),
  heavy: merge([ball(0.62, 0, 0, 0, GOLD, 1), box(1.0, 0.16, 0.5, 0, 0.42, 0.2, INK), cyl(0.7, 0.7, 0.14, 9, 0, -0.18, 0, INK), cyl(0.12, 0.16, 0.5, 6, 0.62, -0.05, 0.25, CORAL).rotateX(0.01), cyl(0.12, 0.16, 0.5, 6, -0.62, -0.05, 0.25, CORAL)]),
  pod: merge([ball(0.62, 0, 0, 0, CREAM, 1), cyl(0.66, 0.66, 0.16, 8, 0, 0, 0, CORAL)]),
  core: merge([ball(1.55, 0, 0, 0, INK, 1), cyl(1.72, 1.72, 0.3, 10, 0, 0, 0, CORAL), cyl(0, 0.5, 0.9, 6, 0, 1.85, 0, GOLD), cyl(0.5, 0, 0.9, 6, 0, -1.85, 0, GOLD)]),
  ring: merge([paint(new THREE.TorusGeometry(2.9, 0.12, 5, 24), GOLD)]),
};
const EYE = new THREE.IcosahedronGeometry(1, 1);
const INFO = {
  drone: { r: 0.58, hp: 1, score: 100, eye: [0.17, 0.27], colors: [CREAM, CORAL, MINT] },
  dart: { r: 0.42, hp: 1, score: 150, eye: null, colors: [CORAL, GOLD] },
  heavy: { r: 0.8, hp: 4, score: 400, eye: [0.24, 0.5], colors: [GOLD, INK, CORAL] },
  pod: { r: 0.75, hp: 4, score: 300, eye: [0.27, 0.48], colors: [CREAM, CORAL] },
  core: { r: 1.8, hp: 40, score: 3000, eye: [0.72, 1.2], colors: [INK, CORAL, GOLD, CREAM] },
};

export function buildFoes(scene, fx, head) {
  let foes = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  function make(kind, pos) {
    const d = INFO[kind], g = new THREE.Group();
    const mat = lowpolyMaterial(); mat.side = kind === 'dart' ? THREE.DoubleSide : THREE.FrontSide;
    mat.emissive.setHex(0x1c1814);
    g.add(new THREE.Mesh(GEO[kind], mat));
    const f = { kind, g, mat, r: d.r, hp: d.hp, max: d.hp, score: d.score, colors: d.colors, p: g.position, t: 0, flash: 0, charge: 0, cool: 2.4 + Math.random() * 2.2, seed: Math.random() * 6.28, vuln: true };
    if (d.eye) {
      f.eye = new THREE.Mesh(EYE, new THREE.MeshBasicMaterial({ color: 0x76f0d0, fog: false }));
      f.eye.scale.setScalar(d.eye[0]); f.eye.position.z = d.eye[1]; g.add(f.eye);
    }
    if (kind === 'drone') { f.rotor = new THREE.Mesh(GEO.rotor, mat); g.add(f.rotor); }
    g.scale.setScalar({ drone: 1.3, dart: 1.2, heavy: 1.15 }[kind] || 1);
    g.position.copy(pos);
    scene.add(g); foes.push(f);
    return f;
  }

  // 角度(度, 0=正面, 右が+)・高さ・距離から場所を決める
  const spot = (deg, y, dist, out) => { const r = (deg * Math.PI) / 180; return out.set(Math.sin(r) * dist, y, -Math.cos(r) * dist); };

  function spawn(kind, deg, h = 1, dist = 9) {
    spot(deg, head.y + h + 5, 26, a);
    const f = make(kind, a);
    f.deg = deg; f.h = h; f.dist = dist; f.from = a.clone();
    (kind === 'dart' ? sfx.dart : sfx.appear)(f.p);
    return f;
  }

  function shoot(from, speed, spread = 0, lift = 0, big = 1) {
    b.copy(head); b.y -= 0.12;
    b.sub(from).normalize();
    if (spread) b.applyAxisAngle(UP, spread);
    b.y += lift; b.normalize();
    fx.orbs.spawn(c.copy(from).addScaledVector(b, 0.5), b.multiplyScalar(speed), { big });
  }

  // 目が赤くなって0.5秒後に撃つ。気づいてからよけられるように必ず予告する
  function trigger(f, dt, every, fire) {
    f.cool -= dt;
    if (f.cool < 0.5 && !f.charge) { f.charge = 1; f.eye?.material.color.setHex(0xff4a2a); sfx.charge(f.p); }
    if (f.cool <= 0) { fire(); sfx.spit(f.p); f.charge = 0; f.eye?.material.color.setHex(0x76f0d0); f.cool = every * (0.8 + Math.random() * 0.4); }
  }

  let boss = null;
  function spawnBoss() {
    spot(0, -16, 13, a);
    const core = make('core', a);
    core.vuln = false; core.ring = new THREE.Mesh(GEO.ring, core.mat); core.g.add(core.ring);
    core.pods = Array.from({ length: 6 }, (_, i) => { const p = make('pod', a); p.slot = i; p.cool = 5 + i * 1.25; p.vuln = false; return p; });
    core.cool = 4; core.volley = 0;
    boss = core;
    sfx.rumble(core.p);
    return core;
  }

  function moveBoss(f, dt, helpers) {
    const inT = Math.min(1, f.t / 4), ease = 1 - (1 - inT) ** 3;
    const angry = f.pods.length === 0;
    f.p.set(Math.sin(f.t * (angry ? 0.75 : 0.35)) * (angry ? 4.5 : 2.2), -16 + ease * (head.y + 3.4 + 16) + Math.sin(f.t * 0.9) * 0.5, -13);
    f.g.lookAt(head);
    f.ring.rotation.z = f.t * 0.7; f.ring.rotation.x = angry ? Math.sin(f.t * 2) * 0.6 : 0;
    f.vuln = angry && inT >= 1;
    for (const p of f.pods) {
      const k = (p.slot / 6) * 6.283 + f.t * 0.6;
      p.p.set(Math.cos(k) * 2.9, Math.sin(k) * 2.9, 0.2).applyQuaternion(f.g.quaternion).add(f.p);
      p.vuln = inT >= 1;
    }
    if (!angry || inT < 1) { f.eye.material.color.setHex(0x4a6472); return; }
    trigger(f, dt, 2.2, () => {
      const n = f.volley++ % 3;
      if (n === 0) for (let i = -2; i <= 2; i++) shoot(f.p, 4.2, i * 0.13);                     // 横に広がる
      else if (n === 1) for (let i = 0; i < 9; i++) shoot(f.p, 3.8, Math.cos(i * 0.698) * 0.1, Math.sin(i * 0.698) * 0.1); // 輪。動かなければ当たらない
      else { shoot(f.p, 5, 0, 0, 1.6); helpers(); }
    });
  }

  function update(dt, onRam) {
    for (const f of [...foes]) {
      f.t += dt;
      f.flash = Math.max(0, f.flash - dt * 7);
      f.mat.emissive.setRGB(0.012 + f.flash, 0.01 + f.flash * 0.9, 0.008 + f.flash * 0.7);
      if (f.kind === 'core') { moveBoss(f, dt, () => { if (foes.length < 5) { const s = Math.random() < 0.5 ? -1 : 1; spawn('dart', s * 60, 1.5); if (Math.random() < 0.5) spawn('dart', s * -120, 1.2); }; }); continue; }
      if (f.kind === 'pod') {
        f.g.lookAt(head);
        if (f.vuln) trigger(f, dt, 6, () => shoot(f.p, 4.5));
        continue;
      }
      if (f.kind === 'dart') {
        // 一拍おいて、らせんを描きながら突っこむ
        if (f.t < 1.3) { spot(f.deg, head.y + f.h + 1, 14, a); f.p.lerp(a, 1 - Math.exp(-dt * 4)); f.g.lookAt(head); continue; }
        if (!f.dive) { f.dive = 1; sfx.dart(f.p); }
        b.copy(head); b.y -= 0.15;
        a.copy(b).sub(f.p);
        const d = a.length(), sp = 6.3;
        a.divideScalar(d);
        c.crossVectors(a, UP).normalize();
        const w = Math.min(1, d / 6) * 3.2;
        f.p.addScaledVector(a, sp * dt).addScaledVector(c, Math.cos(f.t * 5 + f.seed) * w * dt);
        f.p.y += Math.sin(f.t * 5 + f.seed) * w * dt;
        f.g.lookAt(b); f.g.rotateZ(f.t * 7);
        if (d < 0.5) { onRam(f); }
        continue;
      }
      const inT = Math.min(1, f.t / 1.7), e = 1 - (1 - inT) ** 3;
      const sway = f.kind === 'heavy' ? 5 : 13;
      spot(f.deg + Math.sin(f.t * 0.7 + f.seed) * sway, head.y + f.h + Math.sin(f.t * 1.3 + f.seed) * 0.45, f.dist, a);
      f.p.lerpVectors(f.from, a, e);
      f.g.lookAt(head);
      f.g.rotateZ(Math.cos(f.t * 0.7 + f.seed) * 0.25);
      if (f.rotor) f.rotor.rotation.x = Math.sin(f.t * 60) * 0.25;
      if (inT < 1) continue;
      if (f.kind === 'heavy') trigger(f, dt, 4.2, () => [-0.18, 0, 0.18].forEach((s) => shoot(f.p, 4, s)));
      else trigger(f, dt, 4.6, () => shoot(f.p, 4.3));
    }
  }

  function remove(f) {
    scene.remove(f.g); f.mat.dispose(); f.eye?.material.dispose();
    foes = foes.filter((x) => x !== f);
    if (boss) boss.pods = boss.pods.filter((x) => x !== f);
    if (f === boss) boss = null;
  }
  return { get list() { return foes; }, get boss() { return boss; }, spawn, spawnBoss, update, remove, clear: () => [...foes].forEach(remove) };
}
