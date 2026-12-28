// モササウルスの狩り。泳ぐ・うかがう・突っこむ・かみつく・逃げる・とび出す
import * as THREE from 'three';
import { CAGE } from './cage.js';
import { sfx } from './sound.js';
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), clamp = THREE.MathUtils.clamp, R = Math.random, FAR = 56;
export function buildHunt(W) {
  const { beast: B, cage, fx, life } = W, H = { mode: 'gone', t: 0, sp: 6, res: '', onBite: null, onEnd: null, hard: 1, slow: 1, tempo: 1, near: 99, warn: 0, dir: new V3(0, 0, -1), body: 0 }, a = new V3(), b = new V3(), d = new V3(), goal = new V3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), C = cage.center, hitP = new V3();
  /* 向きを goal へ、1秒に turn ラジアンまで回す */
  function steer(dt, turn, sp) { M.lookAt(B.pos, goal, Math.abs(d.copy(goal).sub(B.pos).normalize().y) > 0.93 ? b.set(0, 1, 0).applyQuaternion(B.q) : UP); q.setFromRotationMatrix(M); const was = B.fwd(a).clone(), ang = B.q.angleTo(q); if (ang > 1e-4) B.q.slerp(q, Math.min(1, turn * dt / ang)); B.fwd(a); const yaw = was.x * a.z - was.z * a.x; B.roll += (clamp(yaw / Math.max(dt, 1e-3) * 0.55, -0.7, 0.7) - B.roll) * Math.min(1, dt * 2.5); B.pos.addScaledVector(a, sp * dt); }
  /* ケージにめりこまないよう、体を外へよける */
  function avoid(R0) { const y = C.y; for (let i = 0; i < 19; i++) { const p = i ? B.P[i] : B.pos; a.copy(p).sub(C); a.y *= 0.8; const need = R0 + B.radius(i) * 0.95, l = a.length(); if (l < need && l > 1e-3) p.addScaledVector(a.normalize(), (need - l) * (i ? 1 : 0.6)); } B.nose(b).sub(C); if (b.length() < R0 + 0.55) B.pos.addScaledVector(b.normalize(), R0 + 0.55 - B.nose(a).distanceTo(C)); return y; }
  const set = (m) => { H.mode = m; H.t = 0; }; const dirOf = (az, el, o = new V3()) => o.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));      // az 0 = 正面、右が正
  const keepUnder = () => { if (B.pos.y > -2.2) B.pos.y = -2.2; if (B.pos.y < -62.5) B.pos.y = -62.5; };
  H.gone = () => { set('gone'); B.visible = false; B.jawTo = 0; };
  /* 遠くを1周する */
  H.circle = (r, dur, h = 0, side = 1) => { if (!B.visible) { dirOf(0.9 * side, 0, a).multiplyScalar(FAR).add(C); a.y += h; B.place(a, goal.copy(C)); B.visible = true; } H.r = r; H.h = h; H.dur = dur; H.side = side; H.a = Math.atan2(B.pos.x - C.x, -(B.pos.z - C.z)); set('circle'); };
  /* すぐ横をゆっくり通りすぎる */
  H.pass = (az, side, sp = 5) => { dirOf(az, 0, H.dir); a.copy(C).addScaledVector(H.dir, 48); b.crossVectors(H.dir, UP).multiplyScalar(side * 3.1); H.off = b.clone(); a.add(b); a.y += 0.3; B.place(a, goal.copy(C).add(b)); B.visible = true; H.sp = sp; set('pass'); };
  /* 突っこむ */
  H.charge = (az, el, o = {}) => { dirOf(az, el, H.dir); a.copy(C).addScaledVector(H.dir, o.from || FAR); if (a.y > -3) a.y = -3; if (a.y < -62) a.y = -62; H.dir.copy(a).sub(C).normalize(); B.place(a, goal.copy(C)); B.visible = true; H.sp = 5; H.top = (o.speed || 12) * H.tempo; H.long = o.long || 0; H.roar = false; H.body = 0; set('charge'); sfx.far(a); };
  /* 目の前でじっと待つ → lunge() */
  H.stare = (az) => { dirOf(az, 0, H.dir); a.copy(C).addScaledVector(H.dir, 9.6); a.y -= 0.4; B.place(a, goal.copy(C)); B.visible = true; set('stare'); }; H.lunge = () => { if (H.mode !== 'stare') return; sfx.roar(B.nose(a)); B.jawSp = 3.4; B.jawTo = 0.95; H.sp = 0.4; set('lunge'); };
  /* サメを下からのみこむ */
  H.ambush = (shark) => { H.shark = shark; a.copy(shark.p).sub(C).setY(0).normalize().multiplyScalar(19).add(shark.p); a.y = Math.max(-62.5, shark.p.y - 13); B.place(a, goal.copy(shark.p)); B.visible = true; B.jawTo = 0; set('ambush'); };
  H.leave = (sp = 10) => { H.sp = sp; a.copy(B.pos).sub(C).setY(0); if (a.lengthSq() < 1) a.set(1, 0, 0); a.normalize().applyAxisAngle(UP, (R() - 0.5) * 0.7); H.out = a.clone().multiplyScalar(90).add(C).setY(C.y - 7 - R() * 8); set('leave'); };
  H.veer = () => { const s = R() < 0.5 ? 1 : -1; B.fwd(a); b.crossVectors(a, UP).normalize().multiplyScalar(s); if (b.lengthSq() < 0.5) b.set(1, 0, 0); H.veerTo = b.clone().multiplyScalar(9).addScaledVector(a, 9).add(C); H.veerTo.y += (R() - 0.6) * 5; B.jawSp = 6; B.jawTo = 0.15; B.hurt = 1; set('veer'); };
  /* 海の中から飛び出す（最後） */
  H.breach = () => { H.dir.set(0, 0, -1); B.place(a.set(0.6, -24, -11.5), goal.set(0.6, 0, -11.2), b.set(0, 0, -1)); B.visible = true; B.jawTo = 0; H.out0 = false; set('breach'); };
  const done = (r) => { H.res = r; H.onEnd?.(r); };
  H.decoy = () => W.gear.flares.find((f) => f.state === 'water' && f.burn > 0.3 && f.p.distanceTo(C) > 3.4 && f.p.y < -1);
  H.shot = (kind, p) => {      // もりが当たった。戻り値：効いたか
    B.hurt = Math.max(B.hurt, kind === 'body' ? 0.5 : 1); fx.spark(p, kind === 'body' ? 6 : 16); if (!W.air()) fx.bubble(p, kind === 'body' ? 5 : 14, 0.5, 0.05); const n = H.mode;
    if (kind === 'body') { sfx.thunk(p); if (n === 'charge' && ++H.body >= 3) { sfx.pain(p); H.veer(); done('repel'); return true; } return false; }
    sfx.zap(p); sfx.pain(p); if (n === 'breach') { if (H.fall || !H.out0) return false; H.fall = true; H.t2 = 0; H.v.set(1.5, Math.max(H.v.y, 0.5), -4.5); B.jawSp = 5; B.jawTo = 0.5; B.shake = 0.8; done('win'); return true; }
    if (n === 'bite') { H.free++; if (H.free >= (H.long ? 2 : 1)) { release(); return true; } B.shake = 1; return true; } if (n === 'charge' || n === 'lunge') { H.veer(); done('repel'); return true; } if (n === 'circle' || n === 'pass' || n === 'stare' || n === 'ambush') { H.leave(13); done('repel'); return true; } return false; };
  function release() { B.shake = 0; B.jawSp = 6; B.jawTo = 0.2; H.back = H.dir.clone(); set('back'); done('free'); }
  function bite() { set('bite'); H.free = 0; H.chomp = 0.75; H.second = 0; B.jawSp = 9; B.jawTo = 0.90; B.shake = 0.55; H.rel = B.pos.clone().sub(C); H.bq = B.q.clone(); sfx.bite(B.nose(a)); fx.bubble(C, 40, 2.4, 0.08); cage.dent(H.dir, 0.42, false); cage.hit(a.copy(H.dir).multiplyScalar(-1), 1.5); H.onBite?.(1); }
  H.update = (dt) => {
    dt *= H.slow; H.t += dt; const n = H.mode, t = H.t; B.uEye.value = 0.22; if (n === 'gone') { H.near = 99; return; } B.freq = 1.2 + Math.min(14, H.sp) * 0.42; B.amp = 1; B.flap += ((n === 'charge' ? -0.55 : 0) - B.flap) * Math.min(1, dt * 3);
    if (n === 'circle') { H.sp += (6.5 - H.sp) * dt; const s = H.side; H.a = Math.atan2(B.pos.x - C.x, -(B.pos.z - C.z)) + 0.45 * s; dirOf(H.a, 0, goal).multiplyScalar(H.r).add(C); goal.y += H.h + Math.sin(t * 0.4) * 2; steer(dt, 0.9, H.sp); B.jawTo = 0.05 + 0.05 * Math.sin(t); avoid(1.7); if (t > H.dur) { H.leave(8); done('circle'); } }
    else if (n === 'pass') { goal.copy(C).add(H.off).addScaledVector(H.dir, -40); steer(dt, 0.5, H.sp); B.jawTo = 0.10 + 0.08 * Math.sin(t * 0.8); avoid(1.55); B.freq = 1.9; if (a.copy(B.pos).sub(C).dot(H.dir) < -34) { H.leave(8); done('pass'); } }
    else if (n === 'charge') {
      const f = H.decoy(), dist = B.nose(a).distanceTo(C); if (f && dist > 5) { goal.copy(f.p); H.sp = Math.min(H.top, H.sp + dt * 9); const df = B.nose(a).distanceTo(f.p); goal.addScaledVector(b.copy(f.p).sub(B.pos).normalize(), 3); steer(dt, 1.9, H.sp); B.jawSp = 4; B.jawTo = df < 11 ? 0.9 : 0.1; if (df < 1.9 || (df < 5 && B.nose(a).sub(f.p).dot(B.fwd(b)) > 0)) { W.gear.eat(f); B.jawSp = 12; B.jawTo = 0; sfx.gulp(f.p); fx.bubble(f.p, 26, 1.4, 0.07); H.leave(12); done('decoy'); } avoid(1.5); }
      else { const rise = 0.55 * (1 - Math.abs(H.dir.y)); goal.copy(C); goal.y += rise; H.sp = Math.min(dist > 16 ? H.top : Math.min(H.top, 12.5 * H.tempo), H.sp + dt * 7); goal.addScaledVector(b.copy(C).sub(B.pos).normalize(), 5); steer(dt, 1.6, H.sp); B.jawSp = 2.6 * H.tempo; B.jawTo = dist < 17 ? 1.02 : dist < 24 ? 0.25 : 0.05; if (!H.roar && dist < 23) { H.roar = true; sfx.roar(B.nose(a)); W.life.scatter(B.pos); } if (dist < 0.75 || B.nose(a).sub(C).dot(H.dir) < 0.55) bite(); }
    }
    else if (n === 'stare') { const g = W.gear; H.lit = g && g.lampOn && a.copy(B.eye(b, 0)).sub(W.eyeW).normalize().dot(W.hands[0].d) > 0.985 ? (H.lit || 0) + dt : 0; B.amp = 0.35; B.freq = 1.1; H.sp = 0; B.pos.y += Math.sin(t * 1.1) * dt * 0.10; B.jawTo = 0.04; B.uEye.value = 0.5; if (H.decoy() && t > 1) H.leave(8); }
    else if (n === 'lunge') { H.sp = Math.min(8.5 * H.tempo, H.sp + dt * (t < 0.7 ? 0.6 : 7)); goal.copy(C); goal.y += 0.5; goal.addScaledVector(b.copy(C).sub(B.pos).normalize(), 5); steer(dt, 1.2, H.sp); const k = B.nose(a).sub(C).dot(H.dir); if (k < 0.55 || a.length() < 0.7) bite(); }
    else if (n === 'bite') {
      B.freq = 5; B.pos.copy(C).add(H.rel); const w = 0.16; B.pos.x += Math.sin(t * 9) * w; B.pos.y += Math.sin(t * 7.3) * w * 0.8; B.pos.z += Math.cos(t * 8.1) * w; B.q.copy(H.bq); H.chomp -= dt; if (H.chomp < 0) { H.chomp = 0.62 + R() * 0.3; B.jawTo = B.jawTo > 0.95 ? 0.86 : 1.04; if (B.jawTo < 0.95) { sfx.crunch(B.nose(a)); cage.hit(a.set(R() - 0.5, 0, R() - 0.5), 1.1); cage.dent(H.dir, 0.13, false); fx.bubble(B.mouth(a), 10, 1.2, 0.06); } else sfx.growl(B.mouth(a)); }
      if (t > (H.long ? 5.2 : 3.3) / H.tempo && !H.second) { H.second = 1; cage.dent(H.dir, 0.3, true); sfx.snap(C); H.onBite?.(1); } if (t > (H.long ? 6.6 : 4.4) / H.tempo) release(); }
    else if (n === 'back') { B.freq = 4; B.pos.addScaledVector(H.back, dt * Math.min(5, 1.5 + t * 4)); if (t > 1.1) H.veer(); }
    else if (n === 'veer') { goal.copy(H.veerTo); H.sp = Math.max(9, H.sp); if (B.pos.distanceTo(C) > 6) goal.addScaledVector(b.copy(H.veerTo).sub(C), 0.6); steer(dt, 2.7, H.sp); avoid(1.5); if (t > 1.5) H.leave(13); }
    else if (n === 'ambush') { const s = H.shark; goal.copy(s.p).addScaledVector(b.copy(s.p).sub(B.pos).normalize(), 4); H.sp = 12; steer(dt, 3, H.sp); const k = B.nose(a).distanceTo(s.p); B.jawSp = 4; B.jawTo = k < 11 ? 1 : 0.1; if (s.on && (k < 1.7 || t > 4)) { s.on = false; B.jaw = Math.min(B.jaw, 0.5); B.jawSp = 14; B.jawTo = 0; sfx.gulp(s.p); sfx.roar(s.p); fx.bubble(s.p, 90, 2.6, 0.10); fx.cloud(s.p, 26, 1.8, 0.7); W.life.scatter(s.p); H.out = a.set(-20, 26, -46).add(s.p).clone(); H.sp = 11; set('leave'); done('ate'); } }
    else if (n === 'leave') { goal.copy(H.out); steer(dt, 1.5, H.sp); B.jawTo = 0.05; avoid(1.55); if (B.pos.distanceTo(C) > FAR - 2 && B.P[18].distanceTo(C) > 40) H.gone(); if (t > 16) H.gone(); }
    else if (n === 'breach') breach(dt, t);
    else if (n === 'swallow') { B.pos.lerpVectors(H.from, H.into, Math.min(1, t / 0.55)); B.jawSp = 6; B.jawTo = t < 0.45 ? 1.15 : 0.0; B.shake = 0.3; }
    if (n !== 'breach' && n !== 'swallow') keepUnder(); H.near = B.nose(a).distanceTo(C); B.step(dt);
  };
  function breach(dt, t) {
    B.freq = 6; if (!H.out0) { H.sp = 15; goal.set(0.6, 30, -10.4); steer(dt, 1.2, 15); B.jawSp = 3; B.jawTo = B.pos.y > -10 ? 0.5 : 0; if (B.nose(a).y > -0.2) { H.out0 = true; H.fall = false; H.te = 0; sfx.breach(a); fx.spray(a.setY(0), 150, 10, 5); H.v = new V3(0, 10.4, 1.8); H.slowTo = 0.36; } return; }
    H.te += dt; if (!H.fall) { H.v.y -= dt * 4.6; H.v.z = 1.8 + H.te * 2.0; B.pos.addScaledVector(H.v, dt); goal.copy(C); goal.y += 0.45; M.lookAt(B.pos, goal, b.set(0, 1, -0.35)); q.setFromRotationMatrix(M); const ang = B.q.angleTo(q); B.q.slerp(q, Math.min(1, dt * 1.55 / Math.max(0.01, ang))); B.jawSp = 2.4; B.jawTo = 1.12; if (R() < dt * 40) fx.spray(a.copy(B.P[4]).setY(Math.max(0.1, a.y)), 3, 3, 2); const near = B.nose(a).distanceTo(C); if (near < 1.0 || H.te > 3.1) { sfx.bite(a); H.res = 'eaten'; H.onBite?.(99); } }
    else { H.t2 += dt; H.v.y -= dt * 8.5; B.pos.addScaledVector(H.v, dt); q.setFromAxisAngle(b.set(1, 0, 0), -0.5 * dt); B.q.premultiply(q); B.roll += dt * 0.9; if (B.pos.y < 0.8 && !H.splash) { H.splash = true; sfx.breach(B.pos); fx.spray(a.copy(B.pos).setY(0), 230, 12, 7); cage.hit(b.set(0, 0, 1), 1.2); B.shake = 0; } if (B.pos.y < -26) H.gone(); }
  }
  /* 食べられる */
  H.swallow = (eye) => { B.fwd(d); H.from = B.pos.clone(); H.into = eye.clone().addScaledVector(d, 0.85); H.into.y += 0.25; set('swallow'); };
  H.clear = () => { H.splash = false; H.slowTo = 1; H.slow = 1; H.onEnd = null; H.res = ''; B.shake = 0; B.roll = 0; B.jaw = B.jawTo = 0; H.gone(); };
  return H;
}
