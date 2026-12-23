// 巨大ロボ。体・足・腕の動き、歩行、ガード、ビーム
import * as THREE from 'three';
import { merge, lowpolyMaterial, box, ball, paint } from './geo.js';
import { buildCockpit } from './cockpit.js';
import { sfx, setServo } from './sound.js';

export const EYE = 20;
const U = 8.2, F = 9, REACH = U + F - 0.15, CREAM = 0xf3e3c8, NAVY = 0x2f4a72, CORAL = 0xe4572e, GOLD = 0xffc857, GREY = 0x6a7080;
const Z = new THREE.Vector3(0, 0, 1);

function fistGeo(side, closed) {
  const p = [box(2.0, 1.1, 2.0, 0, 0, 0, CREAM), box(2.1, 0.5, 0.6, 0, 0.45, 0.6, CORAL)];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.48;
    if (closed) p.push(box(0.44, 0.5, 0.7, x, 0.05, -1.25, CREAM), box(0.44, 0.7, 0.45, x, -0.45, -1.1, GREY));
    else p.push(box(0.42, 0.42, 1.5, x, 0.05, -1.7, CREAM), box(0.44, 0.44, 0.3, x, 0.05, -1.05, GREY));
  }
  p.push(box(0.5, 0.5, closed ? 0.9 : 1.3, side * -1.15, -0.2, closed ? -0.7 : -0.9, CREAM).rotateY(side * (closed ? 0.35 : 0.6)));
  return merge(p);
}

export function buildRobot(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const mat = lowpolyMaterial();
  // 胴体は操縦席より後ろに置き、前と下の見通しを残す
  root.add(new THREE.Mesh(merge([
    box(6, 5, 4, 0, EYE - 5.6, 2.4, NAVY), box(6.4, 0.6, 4.4, 0, EYE - 3.2, 2.4, CORAL), box(3, 2.2, 0.4, 0, EYE - 5.4, 0.35, GOLD),
    box(5, 2.2, 3.4, 0, 11.4, 2.2, GREY), box(2.4, 3, 2.2, 0, EYE - 8.6, 2.4, GREY),
    box(2.6, 2.6, 2.6, -4.0, EYE - 4.2, 0.6, CREAM), box(2.6, 2.6, 2.6, 4.0, EYE - 4.2, 0.6, CREAM),
    box(3.0, 0.5, 3.0, -4.0, EYE - 2.8, 0.6, CORAL), box(3.0, 0.5, 3.0, 4.0, EYE - 2.8, 0.6, CORAL),
  ]), mat));

  // 足：太もも・すね・足先。歩くと交互に振る
  const legs = [-1, 1].map((side) => {
    const hip = new THREE.Group(); hip.position.set(side * 1.9, 10.6, 2.2); root.add(hip);
    hip.add(new THREE.Mesh(merge([box(2.2, 5.2, 2.2, 0, -2.6, 0, CREAM), ball(1.3, 0, 0, 0, GREY)]), mat));
    const knee = new THREE.Group(); knee.position.y = -5.2; hip.add(knee);
    knee.add(new THREE.Mesh(merge([box(2.5, 5, 2.7, 0, -2.5, 0, NAVY), box(2.6, 1.2, 0.5, 0, -1, -1.4, CORAL), ball(1.2, 0, 0, 0, GREY)]), mat));
    const foot = new THREE.Mesh(merge([box(3, 1, 4.6, 0, -0.5, -0.8, GREY), box(3.1, 0.4, 1.4, 0, -0.2, -2.6, GOLD)]), mat);
    foot.position.y = -5; knee.add(foot);
    return { hip, knee, foot, side, world: new THREE.Vector3() };
  });

  const eye = new THREE.Group(); eye.position.y = EYE; root.add(eye);
  const cockpit = buildCockpit(eye);

  const shield = new THREE.Group();
  const hexes = [];
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
    if (Math.abs(q + r) > 2) continue;
    hexes.push(paint(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 6).rotateX(Math.PI / 2).translate((q + r / 2) * 1.75, r * 1.52, 0), 0xffffff));
  }
  const hexGeo = merge(hexes);
  shield.add(new THREE.Mesh(hexGeo, new THREE.MeshBasicMaterial({ color: 0x76f0ff, transparent: true, opacity: 0.28, depthWrite: false, fog: false, side: THREE.DoubleSide })));
  shield.position.set(0, EYE - 2.6, -8); shield.scale.setScalar(0.001); root.add(shield);

  const fists = [-1, 1].map((side) => {
    const S = new THREE.Vector3(side * 4.0, EYE - 4.6, 0.6);
    const upper = new THREE.Mesh(merge([box(1.9, 1.9, U, 0, 0, U / 2, CREAM), box(2.0, 0.5, 2.2, 0, 0.9, U * 0.6, CORAL)]), mat);
    const fore = new THREE.Mesh(merge([box(1.7, 1.7, F, 0, 0, F / 2, NAVY), box(1.8, 1.8, 1.2, 0, 0, F - 0.6, GOLD), ball(1.25, 0, 0, 0, GREY)]), mat);
    const hand = new THREE.Group();
    const open = new THREE.Mesh(fistGeo(side, false), mat), closed = new THREE.Mesh(fistGeo(side, true), mat);
    closed.visible = false; hand.add(open, closed);
    const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x9ff6ff, fog: false }));
    glow.position.z = -1.8; glow.scale.setScalar(0.001); hand.add(glow);
    root.add(upper, fore, hand);
    const rest = S.clone().add(new THREE.Vector3(side * 1, -11.5, -5));
    return {
      side, S, upper, fore, hand, open, closed, glow, rest,
      P: rest.clone(), V: new THREE.Vector3(), T: rest.clone(), Q: new THREE.Quaternion(),
      world: new THREE.Vector3(), worldVel: new THREE.Vector3(), speed: 0, grip: false, held: null, charge: 0, charging: false, aim: new THREE.Vector3(0, 0, -1),
    };
  });

  const R = {
    root, eye, cockpit, legs, fists, shield, pos: root.position, yaw: 0, speed: 0, turnV: 0, kick: new THREE.Vector3(),
    hp: 100, energy: 100, guard: false, guardK: 0, phase: 0, lastStepSide: 0, accel: new THREE.Vector3(), velW: new THREE.Vector3(),
    onFire: null, onStep: null, onSlam: null, locked: false,
  };
  const quat = new THREE.Quaternion(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), head = new THREE.Vector3();
  const prevVel = new THREE.Vector3(), elbow = new THREE.Vector3(), pole = new THREE.Vector3();

  R.forward = (out) => out.set(-Math.sin(R.yaw), 0, -Math.cos(R.yaw));
  R.reset = (x, z, yaw) => {
    R.pos.set(x, 0, z); R.yaw = yaw; R.speed = 0; R.turnV = 0; R.kick.set(0, 0, 0);
    R.hp = 100; R.energy = 100; R.guard = false;
    fists.forEach((f) => { f.P.copy(f.rest); f.V.set(0, 0, 0); f.held = null; f.charge = 0; f.charging = false; });
    root.rotation.y = yaw; root.updateMatrixWorld(true);
  };
  R.hit = (dmg, from) => {
    R.hp = Math.max(0, R.hp - dmg);
    cockpit.hurt();
    if (from) { tmp.copy(R.pos).sub(from).setY(0).normalize().multiplyScalar(Math.min(4, dmg * 0.3)); R.kick.add(tmp); }
    sfx.hurt();
  };
  R.toLocal = (world, out) => root.worldToLocal(out.copy(world));
  R.startCharge = (i) => { const f = fists[i]; f.charging = true; f.charge = 0; };
  R.release = (i) => {
    const f = fists[i];
    if (!f.charging) return;
    f.charging = false;
    const big = f.charge >= 1 && R.energy >= 35;
    if (!big && R.energy < 6) { sfx.click(); f.charge = 0; return; }
    R.energy -= big ? 35 : 6;
    tmp.set(0, 0, -2.4).applyQuaternion(f.hand.quaternion).add(f.P);
    R.onFire?.(root.localToWorld(tmp.clone()), f.aim.clone(), big, f);
    f.charge = 0;
  };

  function solveArm(f) {
    tmp.copy(f.P).sub(f.S);
    const d = THREE.MathUtils.clamp(tmp.length(), 2, REACH), dir = tmp.normalize();
    const cosA = (U * U + d * d - F * F) / (2 * U * d), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    pole.set(f.side * 1, -0.9, 0.5);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    elbow.copy(f.S).addScaledVector(dir, U * cosA).addScaledVector(pole, U * sinA);
    f.upper.position.copy(f.S); f.upper.quaternion.setFromUnitVectors(Z, tmp2.copy(elbow).sub(f.S).normalize());
    f.fore.position.copy(elbow); f.fore.quaternion.setFromUnitVectors(Z, tmp2.copy(f.P).sub(elbow).normalize());
    f.hand.position.copy(f.P);
  }

  // input: { move, turn, headL, hands:[{present,posL,quatL,aimL,grip}] }  …L はロボから見た座標
  R.update = (dt, input) => {
    const move = R.locked ? 0 : input.move, turn = R.locked ? 0 : input.turn;
    R.speed += THREE.MathUtils.clamp(move * 9 - R.speed, -6 * dt, 6 * dt);
    R.turnV += THREE.MathUtils.clamp(-turn * 0.6 - R.turnV, -1.6 * dt, 1.6 * dt);
    R.yaw += R.turnV * dt;
    // 一歩ごとに少しだけ速さが波打つ（お守りが揺れて重さが伝わる）
    const surge = 0.9 + 0.2 * Math.abs(Math.sin(R.phase));
    R.forward(tmp).multiplyScalar(R.speed * surge);
    R.kick.multiplyScalar(Math.exp(-dt * 3));
    R.velW.copy(tmp).add(R.kick);
    R.pos.addScaledVector(R.velW, dt);
    root.rotation.y = R.yaw;
    root.updateMatrixWorld(true);
    // 操縦席から見た加速（お守り用）
    quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -R.yaw);
    R.accel.copy(R.velW).sub(prevVel).divideScalar(Math.max(dt, 1e-3)).applyQuaternion(quat);
    prevVel.copy(R.velW);

    // 歩行の足ふみ
    const before = Math.sin(R.phase);
    R.phase += (Math.abs(R.speed) / 8 + Math.abs(R.turnV) * 1.4) * Math.PI * dt;
    const amp = Math.min(1, Math.abs(R.speed) / 4 + Math.abs(R.turnV) * 2);
    for (const l of legs) {
      const s = Math.sin(R.phase + (l.side > 0 ? Math.PI : 0));
      l.hip.rotation.x = s * 0.42 * amp * Math.sign(R.speed || 1);
      l.knee.rotation.x = -Math.max(0, Math.cos(R.phase + (l.side > 0 ? Math.PI : 0))) * 0.7 * amp;
      l.foot.rotation.x = -l.hip.rotation.x - l.knee.rotation.x;
    }
    if (amp > 0.2 && Math.sign(before) !== Math.sign(Math.sin(R.phase))) {
      const l = legs[Math.sin(R.phase) > 0 ? 0 : 1];
      l.foot.getWorldPosition(l.world); l.world.y = 0.3;
      sfx.step(l.world); cockpit.stepKick(amp); R.onStep?.(l.world, amp);
    }

    // 腕：自分の手の動きを約20倍にして、ばねで少し遅れて追いかける
    head.copy(input.headL);
    let fastest = 0;
    const handsUp = [];
    fists.forEach((f, i) => {
      const h = input.hands[i];
      if (h && h.present) {
        tmp.copy(h.posL);
        const sh = tmp2.set(f.side * 0.19, -0.24, 0.06).add(head);
        tmp.sub(sh).divideScalar(0.62);
        if (tmp.length() > 1) tmp.normalize();
        f.T.copy(f.S).addScaledVector(tmp, REACH);
        f.Q.copy(h.quatL);
        f.aim.copy(h.aimL).applyQuaternion(root.quaternion);
        f.grip = h.grip;
        handsUp[i] = h.posL.clone().sub(head);
      } else { f.T.copy(f.rest); f.Q.identity(); R.forward(f.aim); f.grip = false; }
      // 操縦席に拳が入らないように
      tmp.copy(f.T).sub(R.eye.position);
      if (tmp.length() < 7.5) f.T.copy(R.eye.position).addScaledVector(tmp.normalize(), 7.5);
      const k = 170, c = 22;
      f.V.addScaledVector(tmp.copy(f.T).sub(f.P), k * dt).multiplyScalar(Math.exp(-c * dt));
      if (f.V.length() > 60) f.V.setLength(60);
      tmp2.copy(f.P);
      f.P.addScaledVector(f.V, dt);
      tmp.copy(f.P).sub(f.S);
      if (tmp.length() > REACH) f.P.copy(f.S).addScaledVector(tmp.normalize(), REACH);
      f.world.copy(f.P); root.localToWorld(f.world);
      if (f.world.y < 1.4) {
        if (f.V.y < -10) R.onSlam?.(f.world.clone().setY(0.2), -f.V.y, f);
        f.world.y = 1.4; root.worldToLocal(f.P.copy(f.world)); f.V.y = Math.max(0, f.V.y);
      }
      f.worldVel.copy(f.P).sub(tmp2).divideScalar(Math.max(dt, 1e-3)).applyQuaternion(root.quaternion).add(R.velW);
      f.speed = f.worldVel.length();
      fastest = Math.max(fastest, f.V.length());
      f.hand.quaternion.slerp(f.Q, Math.min(1, dt * 14));
      const shut = f.grip || !!f.held || f.speed > 14;
      f.open.visible = !shut; f.closed.visible = shut;
      if (f.charging) f.charge = Math.min(1, f.charge + dt / 0.9);
      f.glow.visible = f.charging;
      f.glow.scale.setScalar(f.charging ? 0.25 + f.charge * (f.charge >= 1 ? 1.1 + Math.sin(performance.now() / 40) * 0.15 : 0.7) : 0.001);
      solveArm(f);
    });
    setServo(fastest);

    // ガード：両手を顔の前にそろえる
    const [a, b] = handsUp;
    R.guard = !R.locked && !!a && !!b && a.y > -0.28 && b.y > -0.28 && a.z < -0.12 && b.z < -0.12 && Math.abs(a.x - b.x) < 0.45;
    R.guardK += ((R.guard ? 1 : 0) - R.guardK) * Math.min(1, dt * 14);
    shield.scale.setScalar(Math.max(0.001, R.guardK)); shield.visible = R.guardK > 0.02;
    shield.rotation.z += dt * 0.6;
    R.energy = Math.min(100, R.energy + dt * 10);
    cockpit.setAlarm(R.hp < 30 && R.hp > 0);
  };
  return R;
}
