// ロボの動き：歩く足、自分の手についてくる腕、曲がる指、ガード、ビーム、ロケットパンチ
import * as THREE from 'three';
import { robotGeos, cuffGeo } from './robot-model.js';
import { sfx, setServo } from './sound.js';

export const EYE = 20, TOP = 13;          // 目の高さ（m）と、歩く速さ（m/秒）
export const UP_LEN = 8.2, FO_LEN = 9.0, REACH = UP_LEN + FO_LEN - 0.12, WRIST = 1.45;
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, Y = new V3(0, 1, 0), ONE = new V3(1, 1, 1);
const HIP = { x: 2.1, y: 9.3, z: 2.5 }, LEG = 4.62;

/* コントローラーの「にぎり」の向き → 手の向き（指 -Z・手の甲 +Y）。仕様では -Z が親指側、±X が手の甲、+Y が腕の側 */
const TILT = 0.26, GRIP = [-1, 1].map((s) => {
  const f = new V3(0, -Math.cos(TILT), -Math.sin(TILT)), t = new V3(0, Math.sin(TILT), -Math.cos(TILT)), b = new V3(s, 0, 0);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(t.multiplyScalar(-s), b, f.negate()));
});
export const handQuat = (grip, i, out) => out.copy(grip).multiply(GRIP[i]);

/* 指の曲がり。c = [人さし, 中, 薬, 小, 親]（0=のばす 1=にぎる） */
const FX = [-0.84, -0.28, 0.28, 0.84], F0 = new THREE.Matrix4(), F1 = new THREE.Matrix4(), FE = new THREE.Euler(), FQ = new THREE.Quaternion(), FP = new V3(), FS = new V3();
export function drawHand(bank, pre, i, M, curl, flash, dim, em) {
  const s = i ? 1 : -1; bank.put(pre + (i ? 'palmR' : 'palmL'), M, flash, dim, em);
  for (let f = 0; f < 5; f++) {
    const th = f === 4, c = curl[f], l = th ? 0.84 : f === 3 ? 0.86 : 0.98;
    if (th) { FP.set(-1.22 * s, -0.16, -0.12); FE.set(-0.25 - c * 0.5, s * (0.75 - c * 1.15), s * (0.2 + c * 0.75), 'YXZ'); FS.set(1.02, 1, 0.95); } else { FP.set(FX[f] * s, 0.12, -1.12); FE.set(-0.10 - c * 1.45, -FX[f] * s * 0.10 * (1 - c), 0, 'YXZ'); FS.set(1, 1, l); }
    F0.compose(FP, FQ.setFromEuler(FE), FS).premultiply(M); bank.put(pre + 'fingerA', F0, flash, dim, em);
    FP.set(0, 0, -1.0); FE.set(th ? -0.15 - c * 0.95 : -0.16 - c * 1.62, 0, 0); FS.set(1, 1, 1); F1.compose(FP, FQ.setFromEuler(FE), FS).premultiply(F0); bank.put(pre + 'fingerB', F1, flash, dim, em);
  }
}

export function buildRobot(scene, bank, mat, cabMat) {
  const root = new THREE.Group(); scene.add(root);
  const geo = robotGeos(), cap = { fingerA: 24, fingerB: 24 };
  for (const k in geo) bank.add(k, geo[k], cap[k] || 2, mat, { cast: true });
  for (const k of ['palmL', 'palmR', 'fingerA', 'fingerB']) bank.add('g_' + k, geo[k], k[0] === 'f' ? 10 : 1, cabMat); geo.cuff = cuffGeo(); bank.add('g_cuff', geo.cuff, 2, cabMat);

  const eye = new THREE.Group(); eye.position.y = EYE; root.add(eye);
  const fists = [-1, 1].map((side, i) => {
    const S = new V3(side * 4.0, EYE - 4.6, 0.6), rest = S.clone().add(new V3(side * 1.6, -11.2, -4.6));
    return {
      i, side, S, rest, P: rest.clone(), V: new V3(), T: rest.clone(), Q: new THREE.Quaternion(), q: new THREE.Quaternion(), elbow: new V3(), wrist: new V3(), world: rest.clone(), worldVel: new V3(), speed: 0, lag: 0,
      grip: false, trig: false, held: null, charge: 0, charging: false, aim: new V3(0, 0, -1), curl: [0.2, 0.2, 0.2, 0.2, 0.2], away: null, dock: 0, len: 0.56, hitT: 9, M: new THREE.Matrix4(),
    };
  });
  const feet = [-1, 1].map((side) => ({ side, p: new V3(side * HIP.x, 0, HIP.z), yaw: 0, from: new V3(), y0: 0, t: -1, T: 0.5, hold: 0 }));
  const R = {
    root, eye, fists, feet, geo, pos: root.position, yaw: 0, speed: 0, turnV: 0, kick: new V3(), hp: 100, energy: 100, guard: false, guardK: 0, guardT: 9, accel: new V3(), velW: new V3(), locked: false, inside: true,
    ground: () => 0, onStep: null, onSlam: null, onFire: null, onLaunch: null, onDock: null, gaze: new V3(0, 0, -1), blink: 1, shake: 0,
  };
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = new V3(), b = new V3(), c = new V3(), d = new V3(), pole = new V3(), prev = new V3(), M = new THREE.Matrix4(), W = new THREE.Matrix4(), X = new V3(), Yv = new V3(), Zv = new V3(), S1 = new V3();
  const guardQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.12, Math.PI, 0, 'YXZ'));

  R.forward = (o) => o.set(-Math.sin(R.yaw), 0, -Math.cos(R.yaw));
  R.toLocal = (w, o) => root.worldToLocal(o.copy(w));
  R.reset = (x, z, yaw) => {
    R.pos.set(x, R.ground(x, z), z); R.yaw = yaw; R.speed = R.turnV = 0; R.kick.set(0, 0, 0); prev.set(0, 0, 0); R.velW.set(0, 0, 0); R.hp = R.energy = 100; R.guard = false; R.guardK = 0; root.rotation.y = yaw; root.updateMatrixWorld(true);
    for (const f of fists) { f.P.copy(f.rest); f.V.set(0, 0, 0); f.held = null; f.charge = 0; f.charging = false; f.away = null; f.dock = 0; f.world.copy(f.P); root.localToWorld(f.world); }
    for (const o of feet) { neutral(o, o.p); o.yaw = yaw; o.t = -1; }
  };
  const neutral = (o, out) => { out.set(o.side * HIP.x, 0, HIP.z - 0.4).applyAxisAngle(Y, R.yaw).add(R.pos); out.y = R.ground(out.x, out.z); return out; };

  /* ---- 足：地面に置いた足は動かさず、遅れたほうを1歩ずつ運ぶ ---- */
  function walk(dt) {
    const moving = Math.abs(R.speed) > 0.3 || Math.abs(R.turnV) > 0.05; let busy = false;
    for (const o of feet) {
      o.hold += dt; if (o.t < 0) continue; busy = true; o.t += dt / o.T; neutral(o, a); a.addScaledVector(R.velW, o.T * 0.62); a.y = R.ground(a.x, a.z); const k = Math.min(1, o.t), e = k * k * (3 - 2 * k);
      o.p.lerpVectors(o.from, a, e); o.p.y = o.from.y + (a.y - o.from.y) * e + Math.sin(k * Math.PI) * (1.1 + Math.min(1.4, Math.abs(R.speed) * 0.16)); o.yaw = o.y0 + (R.yaw + R.turnV * 0.25 - o.y0) * e;
      if (o.t >= 1) { o.t = -1; o.hold = 0; o.p.copy(a); const w = Math.min(1, 0.45 + Math.abs(R.speed) / 9); R.shake = w; sfx.step(o.p, w); R.onStep?.(o.p, w); }
    }
    if (busy) return;
    let best = null, bd = moving ? 1.1 : 0.55; for (const o of feet) { neutral(o, a).addScaledVector(R.velW, 0.22); const e = Math.hypot(a.x - o.p.x, a.z - o.p.z) + Math.abs(R.yaw - o.yaw) * 2.2 - (o.hold < 0.12 ? 9 : 0); if (e > bd) { bd = e; best = o; } }
    if (best) { best.t = 0; best.from.copy(best.p); best.y0 = best.yaw; best.T = clamp(0.62 - Math.abs(R.speed) * 0.022, 0.4, 0.62); sfx.hiss(best.p); }
  }

  /* ---- からだ全体 ---- */
  R.move = (dt, input) => {
    const mv = R.locked ? 0 : input.move, tn = R.locked ? 0 : input.turn;
    R.speed += clamp(mv * (mv < 0 ? 7 : TOP) - R.speed, -11 * dt, 8 * dt); R.turnV += clamp(-tn * 0.88 - R.turnV, -2.6 * dt, 2.6 * dt); R.yaw += R.turnV * dt;
    R.kick.multiplyScalar(Math.exp(-dt * 3.2)); R.forward(R.velW).multiplyScalar(R.speed).add(R.kick); R.pos.addScaledVector(R.velW, dt); R.pos.y += (R.ground(R.pos.x, R.pos.z) - R.pos.y) * Math.min(1, dt * 5);
    R.accel.copy(R.velW).sub(prev).divideScalar(Math.max(dt, 1e-3)).applyAxisAngle(Y, -R.yaw); prev.copy(R.velW); R.shake = Math.max(0, R.shake - dt * 3);
  };
  R.settle = () => { root.rotation.y = R.yaw; root.updateMatrixWorld(true); };   // 建物から押し出したあとに呼ぶ

  /* ---- 腕：自分の手を約28倍にして、重さのぶん少し遅れて追いかける ---- */
  R.arms = (dt, input, world) => {
    let fast = 0; const up = [null, null], H = input.headL;
    fists.forEach((f, i) => {
      const h = input.hands[i];
      if (h?.present) {
        a.copy(h.posL).sub(b.set(f.side * 0.175, -0.235, 0.04).add(H)); const l = a.length(); if (l > f.len && l < 0.85) f.len += (Math.min(l, 0.78) - f.len) * Math.min(1, dt * 6);   // うでの長さは、のばした分だけ覚える
        a.divideScalar(f.len); if (a.length() > 1) a.normalize(); f.T.copy(f.S).addScaledVector(a, REACH); handQuat(h.quatL, i, f.Q); f.aim.copy(h.aimL).applyQuaternion(root.quaternion); f.grip = h.grip; f.trig = h.trig; up[i] = c.copy(h.posL).sub(H).clone();
      } else { f.T.copy(f.rest); f.Q.identity(); R.forward(f.aim); f.grip = f.trig = false; }
      a.copy(f.T).sub(eye.position); const near = a.length(); if (near < 7.2) f.T.copy(eye.position).addScaledVector(a.divideScalar(near || 1), 7.2);   // 窓をふさがない
      if (R.guardK > 0.01) { f.T.lerp(a.set(f.side * 4.7, EYE - 1.0, -7.4), R.guardK); f.Q.slerp(guardQ, R.guardK); }
    });
    const [l, r] = up, on = !R.locked && l && r && !fists[0].held && !fists[1].held && l.y > -0.30 && r.y > -0.30 && l.z < -0.10 && r.z < -0.10 && l.z > -0.52 && r.z > -0.52 && Math.abs(l.x - r.x) < (R.guard ? 0.62 : 0.46);
    if (on && !R.guard) { R.guardT = 0; sfx.shield(); } R.guard = on; R.guardT += dt; R.guardK += ((on ? 1 : 0) - R.guardK) * Math.min(1, dt * 13);
    fists.forEach((f) => {
      f.lag = f.T.distanceTo(f.P); f.V.addScaledVector(a.copy(f.T).sub(f.P), 150 * dt).multiplyScalar(Math.exp(-19 * dt)); if (f.V.length() > 52) f.V.setLength(52);
      b.copy(f.P); f.P.addScaledVector(f.V, dt); a.copy(f.P).sub(f.S); if (a.length() > REACH) f.P.copy(f.S).addScaledVector(a.normalize(), REACH);
      f.world.copy(f.P); root.localToWorld(f.world); const g = R.ground(f.world.x, f.world.z) + 1.25;
      if (f.world.y < g) { if (f.V.y < -9 && !f.away) R.onSlam?.(f.world.clone().setY(g - 1.05), -f.V.y, f); f.world.y = g; R.toLocal(f.world, f.P); f.V.y = Math.max(0, f.V.y); }
      f.worldVel.copy(f.P).sub(b).divideScalar(Math.max(dt, 1e-3)).applyQuaternion(root.quaternion).add(R.velW); f.speed = f.away ? 0 : f.worldVel.length(); fast = Math.max(fast, f.V.length()); f.hitT += dt; f.dock = Math.max(0, f.dock - dt * 3);
      f.q.slerp(f.Q, Math.min(1, dt * 13)); if (f.charging) f.charge = Math.min(1, f.charge + dt / 0.85);
      const shut = f.grip || f.held ? 1 : f.charging || f.fired > 0 ? -0.12 : R.guardK > 0.5 || f.speed > 11 ? 1 : 0.24, T = f.held ? 0.52 : shut; f.fired = Math.max(0, (f.fired || 0) - dt); for (let k = 0; k < 5; k++) f.curl[k] += (T - f.curl[k]) * Math.min(1, dt * (11 - k));
    });
    setServo(fast); R.energy = Math.min(100, R.energy + dt * 11);
  };
  /* 当たった物の表面でこぶしを止める。n は外向き、depth はめりこみ */
  R.push = (f, n, depth, bounce) => { f.world.addScaledVector(n, depth); R.toLocal(f.world, f.P); q.copy(root.quaternion).invert(); a.copy(n).applyQuaternion(q); const v = f.V.dot(a); if (v < 0) f.V.addScaledVector(a, -v * (1 + bounce)); };
  R.hit = (dmg, from) => { R.hp = Math.max(0, R.hp - dmg); if (from) R.kick.add(a.copy(R.pos).sub(from).setY(0).normalize().multiplyScalar(Math.min(4, 0.8 + dmg * 0.22))); };

  /* ---- 描く位置を決める ---- */
  const basis = (z, x) => { Zv.copy(z).normalize(); X.copy(x).addScaledVector(Zv, -x.dot(Zv)).normalize(); Yv.crossVectors(Zv, X); return M.makeBasis(X, Yv, Zv); };
  const put = (key, pos, mat4, f = 0, dim = 1, em = 1) => { W.copy(mat4).setPosition(pos).premultiply(root.matrixWorld); bank.put(key, W, f, dim, em); };
  R.pose = (t) => {
    const br = R.inside ? 0 : Math.sin(t * 1.5) * 0.07; M.identity(); put('torso', a.set(0, br, 0), M);
    M.identity(); put('head', a.set(0, EYE + br * 1.4, 0), M); if (!R.inside) for (const s of [-1, 1]) { M.makeScale(1, Math.max(0.06, R.blink), 1); put('eyeLamp', a.set(s * 0.92 + R.gaze.x * 0.3, EYE + 0.28 + br * 1.4 + R.gaze.y * 0.12, -1.8), M, 0, 1, 1.5); }
    for (const f of fists) {
      d.set(0, 0, WRIST).applyQuaternion(f.q); f.wrist.copy(f.P).add(d); a.copy(f.wrist).sub(f.S); const D = clamp(a.length(), 2.2, REACH); a.normalize(); f.wrist.copy(f.S).addScaledVector(a, D);
      const cosA = clamp((UP_LEN ** 2 + D * D - FO_LEN ** 2) / (2 * UP_LEN * D), -1, 1), sinA = Math.sqrt(1 - cosA * cosA); pole.set(f.side * 1.0, -0.95, 0.35).addScaledVector(d.normalize(), 0.55); pole.addScaledVector(a, -pole.dot(a)).normalize();
      f.elbow.copy(f.S).addScaledVector(a, UP_LEN * cosA).addScaledVector(pole, UP_LEN * sinA); c.crossVectors(a, pole);   // 曲げる軸
      b.copy(f.elbow).sub(f.S); const mu = basis(b, c).clone(); put('upper', f.S, mu); b.copy(f.wrist).sub(f.elbow); const mf = basis(b, c).clone(), lit = 0.35 + f.charge * 2.4 + f.dock * 2; put('forearm', f.elbow, mf, 0, 1, lit);
      /* 油圧シリンダー：上腕と前腕の間で伸び縮みする */
      const p0 = S1.set(0, -1.5, 4.6).applyMatrix4(mu).add(f.S).clone(), p1 = d.set(0, -1.15, 3.0).applyMatrix4(mf).add(f.elbow).clone(); b.copy(p1).sub(p0); put('barrel', p0, basis(b, c)); b.negate(); put('rod', p1, basis(b, c));
      q.identity().slerp(q2.setFromUnitVectors(a.set(0, 0, -1), b.copy(f.elbow).sub(f.S).normalize()), 0.22); M.makeRotationFromQuaternion(q); put(f.i ? 'pauldronR' : 'pauldronL', b.copy(f.S).add(d.set(0, br, 0)), M);
      f.M.compose(f.away ? f.away.p : f.world, q.copy(f.away ? f.away.q : f.q), ONE); if (!f.away) { f.M.compose(b.copy(f.wrist).add(d.set(0, 0, -WRIST).applyQuaternion(f.q)), f.q, ONE).premultiply(root.matrixWorld); }
      drawHand(bank, '', f.i, f.M, f.curl, f.dock * 0.5, 1, 0.6 + f.charge * 2.6);
    }
    for (const o of feet) {
      c.set(o.p.x, o.p.y + 1.05, o.p.z); R.toLocal(c, c); a.set(o.side * HIP.x, HIP.y + br, HIP.z); b.copy(c).sub(a); const D = clamp(b.length(), 2, LEG * 2 - 0.03); b.normalize(); c.copy(a).addScaledVector(b, D);
      const h = Math.sqrt(Math.max(0, LEG * LEG - D * D / 4)); pole.set(o.side * 0.18, 0, -1).addScaledVector(b, -pole.dot(b)).normalize(); d.copy(a).addScaledVector(b, D / 2).addScaledVector(pole, h);
      X.set(1, 0, 0); const leg = (p, e) => { Yv.copy(p).sub(e).normalize(); Zv.crossVectors(X.set(1, 0, 0), Yv).normalize(); X.crossVectors(Yv, Zv); return M.makeBasis(X, Yv, Zv); };
      put('thigh', a, leg(a, d)); put('shin', d, leg(d, c)); M.makeRotationY(o.yaw - R.yaw); if (o.t >= 0) M.multiply(W.makeRotationX(Math.sin(o.t * Math.PI) * -0.25)); put('foot', c, M.clone());
    }
  };
  return R;
}
