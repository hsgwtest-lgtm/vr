// 戦い：照準、こぶしの当たり、つかむ・投げる、ビーム、ロケットパンチ、ガード、怪獣からの攻撃
import * as THREE from 'three';
import { sfx } from './sound.js';
import { SEA_Z, SEA_Y, ground } from './city.js';

const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, ENEMY = new Set(['crab', 'bird', 'dosun', 'nushi']), CYAN = '#7ff0ff', G = 22;
export const hostile = (k) => k.alive && ENEMY.has(k.type) && k.state !== 'flee' && k.state !== 'down';

export function buildCombat(W) {
  const { R, K, city, town, fx, cockpit, pulse, S } = W, v = new V3(), w = new V3(), u = new V3(), n = new V3(), q = new THREE.Quaternion(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let time = 0, slow = 0; const aims = [0, 1].map(() => ({ p: new V3(0, 0, -99), k: null, s: null, on: false, t: 99, show: 0 }));
  R.fists.forEach((f) => { f.cool = new Map(); f.slamT = -9; f.was = false; }); const cooled = (f, o, t) => { if (time - (f.cool.get(o) ?? -9) < t) return false; f.cool.set(o, time); return true; };
  const live = (k) => k.alive && !k.held && !k.fly && k.state !== 'down' && k.state !== 'flee', part = (k, s) => !(s.tag === 'crystal' && s.hp <= 0) && !(s.tag === 'core' && k.open < 0.5), stop = (t) => { slow = Math.max(slow, t); };
  const sphere = (o, d, c, r) => { const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z, b = x * d.x + y * d.y + z * d.z, e = x * x + y * y + z * z - r * r; if (e > 0 && b > 0) return null; const h = b * b - e; return h < 0 ? null : Math.max(0, -b - Math.sqrt(h)); };
  /* o から d の向きに見て、最初に当たる物。hit に結果を入れる */
  const hit = { t: 0, k: null, s: null };
  function trace(o, d, far, fat, assist) {
    hit.t = far; hit.k = hit.s = null; for (const k of K.list) if (live(k)) for (const s of k.ws) { if (!part(k, s)) continue; const t = sphere(o, d, s.c, s.r + fat); if (t !== null && t < hit.t - (s.tag === 'armor' ? 0 : 1.5)) { hit.t = t; hit.k = k; hit.s = s; } }
    if (assist && (!hit.k || hit.s.tag === 'armor')) { let best = assist; for (const k of K.list) if (live(k) && k.type !== 'turret') for (const s of k.ws) { if (!part(k, s) || s.tag === 'armor') continue; w.copy(s.c).sub(o); const l = w.length(), a = w.angleTo(d) - Math.min(0.05, s.r / l * 0.5); if (a < best && l < far) { best = a; hit.k = k; hit.s = s; hit.t = l - s.r * 0.7; hit.snap = 1; } } }
    const tc = city.ray(o, d, hit.t); if (tc < hit.t - 0.5 && !hit.snap) { hit.t = tc; hit.k = hit.s = null; } hit.snap = 0; if (d.y < -1e-3) { const g = o.z + d.z * hit.t < SEA_Z ? SEA_Y : 0.3, t = (g - o.y) / d.y; if (t < hit.t) { hit.t = t; hit.k = hit.s = null; } } return hit;
  }
  /* 照準：自分の手から見た先に置く。ビームは、ロボの手からその点へ飛ぶ */
  function aim(dt) {
    R.fists.forEach((f, i) => {
      const a = aims[i], h = W.hands[i]; a.on = false; a.show = Math.max(0, a.show - dt * 5); if (!h.on || S.mode !== 'play' || R.locked || R.guardK > 0.3 || f.held || f.away) { a.k = null; return; }
      trace(h.o, h.d, 170, 0.2, 0.075); const lock = hit.k && hit.k !== a.k; if (lock && hostile(hit.k)) pulse(i, 0.18, 12); a.k = hit.k; a.s = hit.s; a.t = hit.t; if (hit.s) v.copy(hit.s.c); else v.copy(h.o).addScaledVector(h.d, hit.t);
      if (a.p.distanceTo(v) > 40) a.p.copy(v); else a.p.lerp(v, 1 - Math.exp(-dt * 26)); a.on = true; R.forward(u); a.show = Math.min(1, a.show + dt * 10 * (f.charging || h.d.dot(u) > 0.25 ? 1 : 0));
    });
  }
  const muzzle = (f, o) => o.set(0, 0, -2.6).applyQuaternion(q.copy(R.root.quaternion).multiply(f.q)).add(f.world);
  const water = (p) => p.z < SEA_Z - 1 && p.y < 1.5;

  /* ---- ビーム ---- */
  function shoot(i, big) {
    const f = R.fists[i], a = aims[i], from = muzzle(f, new V3()), cost = big ? 28 : 5; if (R.energy < cost) { if (big && R.energy >= 5) return shoot(i, false); sfx.empty(); W.tip('empty', 8); return; } R.energy -= cost;
    v.copy(a.on ? a.p : W.hands[i].d).sub(a.on ? from : u.set(0, 0, 0)).normalize(); const d = v.clone(); trace(from, d, 190, big ? 2 : 0.7, a.on ? 0 : 0.06); let { k, s, t } = hit; if (!k && a.k && live(a.k)) { k = a.k; s = a.s; t = from.distanceTo(s.c) - s.r * 0.6; d.copy(s.c).sub(from).normalize(); }
    const end = from.clone().addScaledVector(d, Math.max(3, t)); fx.beam(from, end, big ? 1.7 : 0.36, CYAN, big ? 0.4 : 0.13); fx.hit(from, big ? 0.35 : 0, null, '#bff6ff'); (big ? sfx.beam : sfx.shot)(from); pulse(i, big ? 1 : 0.4, big ? 150 : 26); f.fired = big ? 0.5 : 0.22; f.V.addScaledVector(w.copy(d).applyQuaternion(q.copy(R.root.quaternion).invert()), big ? -30 : -9);
    if (water(end)) fx.splash(end, big ? 10 : 3, big ? 2 : 1); else fx.sparks(end, big ? 22 : 6, big ? 22 : 10, '#c8faff');
    if (k) { const r = K.hit(k, s, big ? 7 : 1, big ? d : null, big ? 'beam' : 'shot'); after(end, big ? 0.8 : 0.12, r, big ? 'big' : null, -1); }
    if (big) { fx.ring(v.copy(end).setY(Math.max(end.y, 0.6)), 8, '#9ff6ff', 0.4); fx.puff(end, 5, 3, '#dffbff'); stop(0.05); for (const o of [...K.list]) if (o !== k && live(o) && o.type !== 'turret' && o.mid.distanceTo(end) < 8 + o.ws[0].r) K.hit(o, o.ws[0], 2, null, 'beam'); }
  }
  /* ---- ロケットパンチ ---- */
  function rocket(i) {
    const f = R.fists[i], a = aims[i]; if (R.energy < 15) { sfx.empty(); W.tip('empty', 8); return; } R.energy -= 15; const p = f.world.clone(), d = v.copy(a.on ? a.p : W.hands[i].d).sub(a.on ? p : u.set(0, 0, 0)).normalize().clone();
    f.away = { p, d, q: new THREE.Quaternion(), t: 0, back: false, k: a.k, s: a.s, from: p.clone(), sp: 34, spin: 0 }; f.charging = false; f.charge = 0; S.stats.rocket++; fx.puff(p, 5, 2.6); fx.sparks(p, 14, 16, '#ffb347'); sfx.rocket(p); pulse(i, 1, 200); f.V.addScaledVector(w.copy(d).applyQuaternion(q.copy(R.root.quaternion).invert()), -34); cockpit.kickChick(0.5);
  }
  const Z = new V3(0, 0, -1);
  function fly(f, i, dt) {
    const a = f.away, home = R.root.localToWorld(w.copy(f.wrist)); a.t += dt; a.spin += dt * 9;
    if (!a.back) {
      a.sp = Math.min(88, a.sp + dt * 260); if (a.k && live(a.k) && part(a.k, a.s)) { u.copy(a.s.c).sub(a.p).normalize(); a.d.lerp(u, Math.min(1, dt * 7)).normalize(); } a.p.addScaledVector(a.d, a.sp * dt); a.q.setFromUnitVectors(Z, a.d); a.q.multiply(q.setFromAxisAngle(Z, a.spin)); if (Math.random() < dt * 60) fx.steam(v.copy(a.p).addScaledVector(a.d, -2.6), 1.05); fx.sparks(v.copy(a.p).addScaledVector(a.d, -2.2), 1, 6, '#ff9a3c');
      for (const k of [...K.list]) if (live(k)) for (const s of k.ws) if (part(k, s) && s.c.distanceTo(a.p) < s.r + 2.2 && !(s.tag === 'armor' && a.k === k && a.s !== s && a.p.distanceTo(a.s.c) < 14)) { const r = K.hit(k, s, 5.5, a.d, 'rocket'); after(v.copy(a.p).lerp(s.c, 0.3).clone(), 1, r, 'rocket', i); stop(0.09); a.back = true; break; }
      if (!a.back) { const b = city.touching(a.p, 1.4)[0]; if (b) { city.damage(b, 5, a.p); fx.hit(a.p, 0.6, 'bash'); sfx.punch(a.p, 0.8); a.back = true; } else if (a.p.y < ground(a.p.x, a.p.z) + 1) { if (water(a.p)) fx.splash(a.p, 12, 2); else { fx.dust(a.p, 6, 2.6, 6); sfx.thud(a.p); } a.back = true; } else if (a.p.distanceTo(a.from) > 150) a.back = true; }
    } else { a.sp = Math.min(95, Math.max(30, a.sp * (1 - dt * 4) + dt * 330)); u.copy(home).sub(a.p); const l = u.length(); a.d.copy(u.divideScalar(l || 1)); a.p.addScaledVector(a.d, Math.min(l, a.sp * dt)); q.copy(R.root.quaternion).multiply(f.q); a.q.slerp(q, Math.min(1, dt * 6)); if (l < 2.6) { f.away = null; f.dock = 1; sfx.dock(f.world); pulse(i, 1, 90); fx.sparks(home, 10, 9, '#ffe08a'); } }
  }

  /* ---- 当たったあとの手ごたえ ---- */
  function after(p, power, r, word, i) {
    if (r.blocked) { sfx.guard(p); fx.hit(p, 0.25, 'clang', '#bfe9ff'); fx.sparks(p, 8, 12, '#cfe6ff'); if (i >= 0) pulse(i, 0.6, 40); return; }
    if (r.dmg === undefined && !r.killed) return; const strong = power > 0.72; if (word !== null) sfx.punch(p, 0.55 + power * 0.75); fx.hit(p, power, r.crystal ? 'bash' : word); fx.sparks(p, 6 + Math.round(power * 12), 14 + power * 12); if (strong) { fx.ring(p, 5 + power * 3, '#fff3cf', 0.28, 0.6); fx.puff(p, 4, 2.2); }
    if (i >= 0) { pulse(i, 0.7 + power * 0.3, 45 + power * 80); stop(0.045 + power * 0.06); cockpit.kickChick(power * 0.6); } if (S.mode === 'play') S.score += Math.round((r.dmg || 1) * 20);
  }
  /* ---- こぶし：当たった面で止まる。速く当てるほど強い ---- */
  function strike(f, i) {
    if (f.away || R.guardK > 0.3) return;
    let bk = null, bs = null, bd = 0; for (const k of K.list) { if (!live(k) || k === f.held || (k.boss && k.state === 'rise')) continue; for (const s of k.ws) { if (!part(k, s)) continue; const d = s.c.distanceTo(f.world) - s.r - 2.0 - (s.tag && s.tag !== 'armor' ? 1.4 : 0); if (d < bd) { bd = d; bk = k; bs = s; } } }
    if (bk) {
      n.copy(f.world).sub(bs.c).normalize(); const into = -f.worldVel.dot(n), sp = into + (bk.state === 'dive' || bk.state === 'rush' ? 14 : 0), solid = bk.boss || bk.type === 'turret' || bk.type === 'target', deep = bs.r + 2.0 - bs.c.distanceTo(f.world);
      if (sp > 7 && cooled(f, bk, 0.3)) { const p = clamp((sp - 7) / 24, 0, 1), dir = v.copy(n).negate().clone(), at = bs.c.clone().addScaledVector(n, bs.r * 0.9), r = K.hit(bk, bs, (1 + p * 3) * (f.held ? 1.4 : 1), dir, 'punch'); after(at, p, r, p > 0.7 ? 'big' : p > 0.3 ? 'hit' : 'bash', i); if (solid && deep > 0) R.push(f, n, deep, r.blocked ? 0.55 : 0.22); return; }
      if (solid && deep > 0) R.push(f, n, deep, 0.05); return;
    }
    for (const b of city.touching(f.world, 1.7)) {
      n.set(clamp(f.world.x, b.x - b.w / 2, b.x + b.w / 2), clamp(f.world.y, 0, b.h), clamp(f.world.z, b.z - b.d / 2, b.z + b.d / 2)); v.copy(n); n.sub(f.world).negate(); let l = n.length(); if (l < 0.05) { n.set(f.world.x - b.x, 0, f.world.z - b.z); l = 0; } n.normalize(); const into = -f.worldVel.dot(n);
      if (into > 10 && cooled(f, b, 0.4)) { city.damage(b, (into - 8) * (K.list.some((k) => hostile(k) && flat(k.p, f.world) < 17) ? 0.045 : 0.16), f.world);      // 怪獣と戦っているときの巻きぞえは、軽くすませる
        sfx.punch(f.world, 0.5); pulse(i, 0.6, 50); fx.hit(v, 0.2, 'bash'); fx.debris(v, [b.col, '#9d968c'], 7, 8, 0.7); fx.dust(v, 3, 2, 4); if (S.mode === 'play') W.tip('bldg', 25); } if (b.alive) R.push(f, n, Math.max(0, 1.7 - l), 0.1); break;
    }
  }
  /* ---- つかむ・投げる ---- */
  function hands(f, i) {
    f.gripT = f.grip ? (f.was ? f.gripT + 1 / 72 : 0) : 9; if (f.gripT < 0.35 && !f.held && !f.away) {      // にぎってから少しの間は、近くに来た物もつかめる
      let best = null, bd = 3.4; for (const k of K.list) { if (!live(k) || !k.grab) continue; const d = k.mid.distanceTo(f.world) - k.ws[0].r; if (d < bd) { bd = d; best = k; } } if (best) { f.held = best; best.held = f; best.fly = null; f.charging = false; fx.word('wrap', f.world, 2); sfx.grab(f.world); pulse(i, 0.8, 70); } }
    if (f.held && (!f.held.alive || f.held.held !== f)) f.held = null; if (f.held && !f.grip) throwIt(f, i, false); f.was = f.grip;
  }
  function throwIt(f, i, at) {
    const k = f.held; f.held = null; k.held = null; v.copy(f.worldVel).multiplyScalar(1.3); let sp = v.length(); if (sp > 54) v.setLength(sp = 54);
    if (at) { sp = 46; u.copy(aims[i].on ? aims[i].p : W.hands[i].d); if (aims[i].on) v.copy(u).sub(k.p); else v.copy(u).multiplyScalar(60); arc(v, sp); } else if (sp > 9) { let best = null, ba = 0.62; for (const o of K.list) { if (o === k || !live(o) || o.type === 'turret') continue; w.copy(o.mid).sub(k.p); const a = w.angleTo(v) + (o.type === 'crab' ? 0.2 : 0); if (a < ba && w.length() < 120) { ba = a; best = o; } } if (best) { sp = Math.max(sp, 28); u.copy(target(best)).sub(k.p); arc(u, sp); v.lerp(u, 0.85); } sfx.swoop(k.p); }
    k.fly = { v: v.clone() }; pulse(i, 0.5, 40);
  }
  const target = (o) => (o.ws.find((s) => (s.tag === 'crystal' && s.hp > 0) || s.tag === 'weak') || o.ws[0]).c, arc = (d, sp) => { const t = d.length() / sp; d.divideScalar(t || 1); d.y += 0.5 * G * t; return d; };

  /* ---- 引き金 ---- */
  function press(i) { const f = R.fists[i]; if (S.mode !== 'play' || R.locked || f.away) return; if (f.held) { aimHeld(i); throwIt(f, i, true); f.was = true; return; } if (f.grip) return rocket(i); f.charging = true; f.charge = 0; f.full = false; sfx.hum(i, 0.01); }
  const aimHeld = (i) => { const h = W.hands[i], a = aims[i]; trace(h.o, h.d, 170, 0.5, 0.14); a.p.copy(hit.s ? hit.s.c : v.copy(h.o).addScaledVector(h.d, hit.t)); a.on = true; };
  function release(i) { const f = R.fists[i]; sfx.hum(i, 0); if (!f.charging) return; const big = f.charge >= 1; f.charging = false; f.charge = 0; if (S.mode === 'play' && !R.locked && !f.away) shoot(i, big); }

  /* ---- 足とじめんたたき ---- */
  R.onSlam = (p, sp, f) => {
    if (time - f.slamT < 0.35) return; f.slamT = time; const i = f.i; if (water(p)) { fx.splash(p, 9, 1.6 + sp * 0.03); sfx.splash(p); pulse(i, 0.5, 60); return; } if (sp < 15) { fx.dust(p, 3, 1.8, 3); sfx.thud(p); pulse(i, 0.4, 35); return; }
    fx.ring(p, 13, '#fff1c8', 0.55); fx.dust(p, 11, 3.2, 14); fx.hit(p, 0.8, 'step'); sfx.slam(p, 1); pulse(0, 1, 130); pulse(1, 1, 130); town.thump(p, 1.5); stop(0.05); cockpit.kickChick(0.8);
    for (const k of [...K.list]) if (live(k) && flat(k.p, p) < 12.5 && k.p.y < 5 && ['crab', 'dummy', 'bird'].includes(k.type)) K.hit(k, k.ws[0], 3, null, 'slam');
  };
  R.onStep = (p, k) => {
    if (S.mode === 'menu') return; if (water(p)) { fx.splash(p, 5, 1.7); sfx.splash(p); } else fx.dust(p, 4, 2.4, 5.5); town.thump(p, 0.55 + k * 0.5); pulse(0, 0.16 + 0.16 * k, 34); pulse(1, 0.16 + 0.16 * k, 34);
    for (const o of [...K.list]) if (live(o) && (o.type === 'crab' || o.type === 'dummy') && flat(o.p, p) < 4.6) { fx.word('squash', v.copy(o.mid), 2.6); K.hit(o, o.ws[0], 3, null, 'stomp'); }
  };

  /* ---- 怪獣から呼ばれるもの ---- */
  const ctx = {
    robot: R, eye: new V3(), fwd: new V3(), most: 1,
    warn(k, s) { R.toLocal(k.p, v); cockpit.warn(Math.atan2(v.x, -v.z), clamp(s, 0.25, 1)); if (Math.abs(Math.atan2(v.x, -v.z)) > 1.7) W.tip('behind', 14); },
    attack(k, dmg, from, kind) {
      if (S.mode !== 'play') return 'hit'; w.copy(from).sub(R.pos).setY(0).normalize(); const front = R.forward(u).dot(w) > 0.12;
      if (R.guard && front) {
        const just = R.guardT < 0.36; S.stats.blocks++; fx.shieldHit(from, just); v.copy(ctx.eye).addScaledVector(n.copy(from).sub(ctx.eye).normalize(), 10.4); fx.sparks(v, just ? 26 : 12, 20, just ? '#ffe08a' : '#a8f4ff'); sfx.guard(v, just); R.kick.addScaledVector(w, -Math.min(5, dmg * (kind === 'beam' ? 0.25 : 0.32)));
        if (just) { S.stats.just++; S.score += 200; R.energy = Math.min(100, R.energy + 40); stop(0.16); fx.word('just', v, 3.6, 0.6); fx.hit(v, 0.7, null, '#ffe9a8'); pulse(0, 1, 160); pulse(1, 1, 160); W.tip('just', 9); } else { if (kind !== 'beam') fx.hit(v, 0.3, 'clang', '#bfe9ff'); pulse(0, 0.7, 70); pulse(1, 0.7, 70); } return just ? 'just' : 'blocked';
      }
      R.hit(dmg, from); S.stats.hits++; S.combo = 0; cockpit.hurt(clamp(dmg / 9, 0.4, 1.4)); sfx.hurt(); pulse(0, 1, 60 + dmg * 14); pulse(1, 1, 60 + dmg * 14); R.eye.localToWorld(v.set(Math.random() < 0.5 ? -0.55 : 0.55, -0.25, -0.85)); fx.sparks(v, 12, 2.2, '#ffd36a', 0.035); return 'hit';
    },
    quake(p, k) { const d = p.distanceTo(R.pos), a = k * clamp(1.25 - d / 110, 0, 1); town.thump(p, k); if (a < 0.05) return; cockpit.kickChick(a * 0.7); pulse(0, Math.min(1, a * 0.7), 90); pulse(1, Math.min(1, a * 0.7), 90); },
    onKill(k, how) {
      if (S.mode !== 'play') return; if (!k.score) { if (k.type !== 'turret') sfx.ding(); return; } S.combo = S.comboT < 5.5 ? S.combo + 1 : 1; S.comboT = 0; S.stats.chain = Math.max(S.stats.chain, S.combo); if (k.type !== 'balloon') S.stats.kills++; const x = Math.min(5, S.combo), pts = k.score * x + ({ throw: 300, stomp: 150, slam: 100, rocket: 200 }[how] || 0); S.score += pts; fx.score(v.copy(k.mid).setY(k.mid.y + k.ws[0].r + 1.5), pts, x); sfx.ding(S.combo); if (S.combo === 5 || S.combo === 10) W.tip('combo', 20);
    },
    onThrowHit(k, o, s) { const r = K.hit(o, s, 5, k.fly.v.clone().normalize(), 'throw'); after(s.c.clone(), 1, r, 'big', -1); stop(0.09); if (!r.blocked) fx.word('nice', v.copy(s.c).setY(s.c.y + 4), 2.6); k.fly = null; K.kill(k, 'throw'); },
    onThrowGround(k, b) { const p = k.p.clone(); k.fly = null; if (b) city.damage(b, 4, p); if (water(p)) { p.y = 0; fx.splash(p, 14, 2.4); fx.word('sea', v.copy(p).setY(4), 3); sfx.splash(p); } else { p.y = Math.max(0.6, p.y); fx.dust(p, 7, 2.6, 7); fx.ring(p, 7, '#fff1c8', 0.35); sfx.thud(p); } K.kill(k, 'throw'); for (const o of [...K.list]) if (live(o) && o !== k && (o.type === 'crab' || o.type === 'dummy') && flat(o.p, p) < 7) K.hit(o, o.ws[0], 3, null, 'throw'); },
    onSwat(p) { S.stats.blocks++; S.score += 100; fx.hit(p, 0.4, 'bash'); sfx.punch(p, 0.6); pulse(0, 0.6, 50); pulse(1, 0.6, 50); }, onFelled(k) { W.felled?.(k); },
    event(name, k, arg) {
      if (S.mode !== 'play') return;
      if (name === 'stun') { stop(0.12); if (arg === 'counter') fx.word('counter', v.copy(k.ws[1]?.c || k.mid).setY((k.ws[1]?.c || k.mid).y + 5), 3.4); if (k.type === 'nushi') W.nushi?.(arg, k); else W.tip('now', 10); }
      if (name === 'crystal') { stop(0.12); fx.ring(k.mid, 12, '#9ff6ff', 0.6); W.crystal?.(arg); } if (name === 'birdAim' || (name === 'ready' && ['windup', 'rush', 'paw', 'raise', 'rear'].includes(arg))) W.tip('guard', 24);
    },
  };

  function update(dt) {
    time += dt; slow = Math.max(0, slow - dt); const kdt = slow > 0 ? dt * 0.08 : dt; ctx.eye.copy(R.pos); ctx.eye.y += 20; R.forward(ctx.fwd); ctx.most = S.most || 1;
    if (S.mode !== 'menu') { aim(dt); R.fists.forEach((f, i) => { if (f.away) fly(f, i, kdt); hands(f, i); strike(f, i); if (f.charging) { muzzle(f, v); if (Math.random() < dt * 40) fx.gather(v, CYAN, 5); sfx.hum(i, f.charge); if (f.charge >= 1 && !f.full) { f.full = true; sfx.full(); pulse(i, 0.8, 60); fx.hit(v, 0.2, null, '#bff6ff'); } if (f.charge >= 1) pulse(i, 0.15, 20); } }); K.update(kdt, ctx); }
    fx.update(kdt, R.guardK); return kdt;
  }
  const m4 = new THREE.Matrix4();
  function draw(bank, t) { R.fists.forEach((f, i) => { const a = aims[i]; if (a.on && a.show > 0.05) fx.reticle(i, a.p, a.k && a.k.type !== 'turret', f.charge >= 1, f.charge); if (f.charging) { muzzle(f, v); const s = 0.35 + f.charge * 1.05 + Math.sin(t * 40) * 0.07; bank.put('orb', m4.makeScale(s, s, s).setPosition(v), 0.62, 1, 1); } }); }
  function clear() { slow = 0; R.fists.forEach((f) => { if (f.held) f.held.held = null; f.held = null; f.away = null; f.charging = false; f.charge = 0; f.cool.clear(); f.was = false; }); sfx.hum(0, 0); sfx.hum(1, 0); }
  return { ctx, aims, press, release, update, draw, clear, trace, get slow() { return slow; } };
}
