// 怪獣の頭脳。攻撃の前には必ず「ため」を見せる。いちどに攻めてくるのは決まった数だけで、正面から来る
import * as THREE from 'three';
import { INFO, loadParts, bakeParts, rig } from './kaiju-rig.js';
import { sfx } from './sound.js';
import { SEA_Z, SEA_Y, ground } from './city.js';

const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, UP = THREE.Object3D.DEFAULT_UP, YEL = [1, 0.85, 0.22], REDC = [1, 0.12, 0.04], ICE = [0.45, 0.95, 1], rand = (a, b) => a + Math.random() * (b - a);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function buildKaiju(bank, mat, fx, city) {
  const G = loadParts(bank, mat), list = [], orbs = [], v = new V3(), w = new V3(), u = new V3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(); let C = null, T = 0;

  function spawn(type, x, z, o = {}) {
    const I = INFO[type], n = rig(type), k = { type, n, g: n.g, p: n.g.position, yaw: o.yaw ?? 0, hp: I.hp, max: I.hp, score: I.score, colors: I.colors, name: I.name, boss: !!I.boss, grab: !!I.grab, scale: I.scale, alive: true, state: 'walk', st: 0, t: rand(0, 9), flash: 0, cool: rand(2.2, 4), stag: 0, held: null, fly: null, eye: YEL, tl: { x: 0, z: 0, vx: 0, vz: 0, s: 0, vs: 0 }, em: 1, foot: 0, side: Math.random() < 0.5 ? 0 : 1 };
    k.g.scale.setScalar(k.scale); k.p.set(x, o.y ?? ground(x, z), z); k.g.rotation.order = 'YXZ'; k.g.rotation.y = k.yaw; k.ws = I.s.map(([a, b, c, r, tag]) => ({ o: new V3(a, b, c), c: new V3(), r: r * k.scale, tag, hp: 9 })); k.mid = k.ws[0].c;
    if (type === 'crab') { if (!o.fly) { k.state = 'rise'; k.y0 = -4.5; } k.bite = rand(0, 1); }
    if (type === 'bird') { k.state = 'enter'; k.p.y = o.y ?? 34; k.ang = Math.atan2(x, -z); k.alt = rand(5, 13); k.rad = rand(30, 44); k.dir = Math.random() < 0.5 ? 1 : -1; k.dur = rand(2.5, 5); }
    if (type === 'balloon') k.base = k.p.y;
    if (type === 'dosun') { k.state = z < SEA_Z ? 'rise' : 'walk'; k.y0 = -20; k.beam = fx.beam3(); k.rage = 1; }
    if (type === 'nushi') { k.state = 'rise'; k.phase = 1; k.broken = 0; k.open = 0; k.beam = fx.beam3(); k.home = new V3(x, -5.2, z); k.rage = 1; k.y0 = -40; k.eye = ICE; }
    list.push(k); place(k); return k;
  }
  function remove(k) { k.alive = false; k.beam?.free(); if (k.held) { k.held.held = null; k.held = null; } const i = list.indexOf(k); if (i >= 0) list.splice(i, 1); }
  function clear() { [...list].forEach(remove); orbs.length = 0; }
  const to = (k, s) => { k.state = s; k.st = 0; k.did = 0; }, face = (k, x, z, rate, dt) => { const d = wrapA(Math.atan2(x - k.p.x, z - k.p.z) - k.yaw); k.yaw += clamp(d, -rate * dt, rate * dt); k.g.rotation.y = k.yaw; return Math.abs(d); };
  /* いま攻めている数。じゅんばんを待たせる */
  const busy = () => list.filter((k) => k.alive && ['aim', 'dive', 'windup', 'swipe', 'charge', 'breath', 'paw', 'rush', 'raise', 'slam', 'rear', 'lunge'].includes(k.state)).length;
  function place(k) { k.g.updateMatrixWorld(true); for (const s of k.ws) s.c.copy(s.o).applyMatrix4(k.g.matrixWorld); }
  function shove(k, dir, power) { q.setFromAxisAngle(UP, -k.yaw); u.copy(dir).setY(0).normalize().applyQuaternion(q); k.tl.vx += u.z * power; k.tl.vz -= u.x * power; k.tl.vs += power * 0.5; }
  function stun(k, dur, msg) { to(k, 'stun'); k.dur = dur; k.stag = 0; k.beam?.hide(); fx.stars(k, dur); C?.event('stun', k, msg); }
  function kill(k, how) {
    if (!k.alive || k.state === 'down' || k.state === 'flee') return; C?.onKill(k, how); k.beam?.hide(); if (k.boss) { to(k, 'down'); sfx.roar(k.mid, 0.8); return; }
    fx.debris(k.mid, k.colors, k.type === 'balloon' ? 12 : 18, 11, 0.75); fx.puff(k.mid, 3); if (k.type === 'crab' && k.n.hat) fx.hat(k); sfx.pop(k.mid); remove(k);
  }
  /* 当たり。s は当たった球、dir は押された向き。戻り値で手ごたえを決める */
  function hit(k, s, dmg, dir, how) {
    if (!k.alive || k.state === 'down' || k.state === 'flee' || k.state === 'rise' && k.boss) return {}; if (k.type === 'turret') { k.flash = 0.4; return { blocked: true }; } if (k.type === 'target') { k.hp -= dmg; k.flash = 1; if (dir) shove(k, dir, 2.2); if (k.hp > 0) return { dmg }; kill(k, how); return { killed: true, dmg }; }
    const open = k.state === 'stun'; let m = open ? 1.5 : 1, counter = false;
    if (k.type === 'nushi') {
      if (s?.tag === 'crystal' && s.hp > 0) { s.hp -= dmg; s.fl = 1; shove(k, dir || v.set(0, 0, -1), 0.25); if (s.hp > 0) return { dmg }; k.broken++; fx.debris(s.c, ['#8df4ff', '#ffffff', '#c9fbff'], 26, 15, 1.1); sfx.crystal(s.c); C?.event('crystal', k, k.broken); if (k.broken >= 4) k.phase = 2; stun(k, k.broken >= 4 ? 5 : 2.6, k.broken >= 4 ? 'core' : ''); return { dmg, crystal: true }; }
      if (s?.tag === 'head' && ['rear', 'charge'].includes(k.state) && dmg >= 2) { shove(k, dir || v.set(0, 0, -1), 1.4); stun(k, 4.2, 'counter'); return { dmg, counter: true }; }
      if (!(s?.tag === 'core' && k.open > 0.5)) { k.flash = 0.3; return { blocked: true }; }
    } else if (k.boss && ['windup', 'paw', 'rush', 'charge'].includes(k.state) && dmg >= 2 && how !== 'shot') { k.stag += dmg * (s?.tag === 'weak' ? 1.7 : 1); if (k.stag >= (k.state === 'rush' ? 2 : 5)) { counter = true; m *= 1.4; } }
    if (s?.tag === 'weak') m *= 1.4; if (k.type === 'bird' && k.state === 'dive' && how === 'punch') { m *= 3; counter = true; }
    const d = dmg * m; k.hp -= d; k.flash = 1; if (dir) shove(k, dir, Math.min(2.4, 0.35 + d * 0.32)); if (dir && k.type !== 'nushi' && how !== 'shot') k.p.addScaledVector(v.copy(dir).setY(0), k.boss ? 0.12 : 0.5);
    if (k.hp <= 0) { kill(k, how); return { killed: true, open, counter, dmg: d }; }
    if (counter) stun(k, 3, 'counter'); else if (k.type === 'dosun' && !open && d >= 2.2 && ['walk', 'recover', 'hurt'].includes(k.state)) { to(k, 'hurt'); } if (k.type === 'bird' && k.state !== 'fall') { to(k, 'fall'); k.vy = 3; } return { open, counter, dmg: d };
  }

  /* ---- つかまれている・投げられている ---- */
  function held(k) { const f = k.held; q.copy(C.robot.root.quaternion).multiply(f.q); v.set(0, -0.9, -2.1).applyQuaternion(q); k.p.copy(f.world).add(v); k.p.y -= k.type === 'bird' ? 0.8 : 2.6; k.g.rotation.set(Math.sin(k.t * 19) * 0.16, k.yaw, Math.sin(k.t * 23) * 0.24); if (k.n.claws) k.n.claws.forEach((c, i) => { c.rotation.y = Math.sin(k.t * 26 + i * 2) * 0.6; }); if (k.n.legs) k.n.legs.forEach((c, i) => { c.rotation.z = Math.sin(k.t * 30 + i * 3) * 0.3; }); if (k.n.wings) flap(k, 26, 0.9); }
  function flying(k, dt) {
    const f = k.fly; f.v.y -= 22 * dt; k.p.addScaledVector(f.v, dt); k.g.rotation.x += dt * 9; k.g.rotation.z += dt * 6; const gy = ground(k.p.x, k.p.z);
    if (f.spit) { if (k.p.y <= gy && f.v.y < 0) { k.p.y = gy; k.fly = null; k.g.rotation.set(0, k.yaw, 0); to(k, 'walk'); fx.dust(k.p, 5, 2, 4); sfx.thud(k.p); } return; }
    place(k); for (const o of list) { if (o === k || !o.alive || o.held || o.state === 'down' || o.state === 'flee') continue; for (const s of o.ws) if ((s.tag !== 'crystal' || s.hp > 0) && s.c.distanceTo(k.mid) < s.r + 2.2) { C.onThrowHit(k, o, s); return; } }
    const b = city.touching(k.p, 1.8)[0]; if (b) { C.onThrowGround(k, b); return; } if (k.p.y < gy + 0.6) C.onThrowGround(k, null);
  }

  /* ---- カニ：横歩きで近くのビルへ行き、大きなはさみでたたく ---- */
  function crab(k, dt) {
    const N = k.n; if (k.state === 'rise') { const e = clamp(k.st / 1.1, 0, 1); k.p.y = ground(k.p.x, k.p.z) + k.y0 * (1 - e) * (1 - e); if (!k.did) { k.did = 1; k.p.z < SEA_Z - 2 ? fx.splash(k.p, 10, 1.1) : fx.dust(k.p, 9, 2.6, 5); sfx.dig(k.p); } if (e >= 1) to(k, 'walk'); return; }
    if (k.state === 'panic') { k.p.y = ground(k.p.x, k.p.z) + Math.abs(Math.sin(k.st * 9)) * 1.1 * Math.max(0, 1 - k.st / 2.4); N.claws.forEach((c, i) => { c.rotation.x = -1.3 + Math.sin(k.t * 22 + i) * 0.2; }); if (k.st > 2.6) to(k, 'walk'); return; }
    if (!k.aimB?.alive) k.aimB = city.nearest(k.p, 400); const b = k.aimB; if (!b) return; const ex = Math.max(0, Math.abs(k.p.x - b.x) - b.w / 2), ez = Math.max(0, Math.abs(k.p.z - b.z) - b.d / 2);
    if (Math.hypot(ex, ez) > 3.9) {
      const dx = b.x - k.p.x, dz = b.z - k.p.z, l = Math.hypot(dx, dz) || 1, go = Math.atan2(dx, dz); k.yaw += clamp(wrapA(go + (k.side ? 1.35 : -1.35) - k.yaw), -4 * dt, 4 * dt); k.g.rotation.y = k.yaw; const sp = 5.2; k.p.x += dx / l * sp * dt; k.p.z += dz / l * sp * dt; const h = city.push(k.p, 3.5); if (h && h !== b && h.alive) k.aimB = h; k.p.y = ground(k.p.x, k.p.z) + Math.abs(Math.sin(k.t * 13)) * 0.22;
      N.legs.forEach((c, i) => { const s = Math.sin(k.t * 13 + i * Math.PI); c.rotation.z = s * 0.1; c.position.set(Math.cos(k.t * 13 + i * Math.PI) * 0.32, Math.max(0, s) * 0.36, 0); }); N.claws.forEach((c, i) => { c.rotation.x = -0.12 + Math.sin(k.t * 6 + i) * 0.1; c.rotation.y = 0; }); N.b.rotation.z = Math.sin(k.t * 13) * 0.05;
    } else {
      face(k, b.x, b.z, 4, dt); k.bite += dt; const p = k.bite % 1, a = p < 0.62 ? -1.25 * (p / 0.62) : p < 0.72 ? -1.25 + 1.75 * ((p - 0.62) / 0.1) : 0.5 * (1 - (p - 0.72) / 0.28); N.claws[0].rotation.x = a; N.claws[1].rotation.y = Math.sin(k.t * 9) * 0.25; N.b.rotation.x = -a * 0.12; N.legs.forEach((c) => c.position.set(0, 0, 0));
      if (p >= 0.70 && !k.hitB) { k.hitB = 1; city.damage(b, 0.95, k.p); v.set(k.p.x + (b.x - k.p.x) * 0.42, 2.4, k.p.z + (b.z - k.p.z) * 0.42); fx.debris(v, ['#' + b.col.getHexString(), '#9d968c'], 4, 5, 0.42); fx.dust(v, 2, 1.4, 2.5); sfx.knock(v); } if (p < 0.6) k.hitB = 0;
    }
  }
  /* ---- 鳥：正面にまわりこんでから、目を赤くして突っこむ ---- */
  function flap(k, sp, amp, glide = 0) { k.fl = (k.fl || 0) + sp * k.dt; const s = Math.sin(k.fl); k.n.wings.forEach(([a, b], i) => { const m = i ? 1 : -1; a.rotation.z = m * (s * amp * 0.62 + 0.12 - glide * 0.1); b.rotation.z = m * (Math.sin(k.fl - 0.9) * amp * 0.7 - glide * 0.25); a.rotation.y = m * glide * 0.75; }); }
  function bird(k, dt) {
    const E = C.eye, F = C.fwd; k.dt = dt; const fly = (x, y, z, sp) => { w.set(x, y, z).sub(k.p); const d = w.length(); if (d > 0.01) k.p.addScaledVector(w.divideScalar(d), Math.min(d, sp * dt)); return d; }, front = Math.atan2(F.x, F.z);
    k.eye = ['aim', 'dive'].includes(k.state) ? REDC : YEL; let bank = 0;
    if (k.state === 'enter' || k.state === 'circle') {
      if (k.state === 'circle') k.ang += dt * 0.36 * k.dir; v.set(E.x + Math.sin(k.ang) * k.rad, E.y + k.alt + Math.sin(k.t * 0.8) * 1.6, E.z + Math.cos(k.ang) * k.rad); const d = fly(v.x, v.y, v.z, 22); face(k, v.x + Math.cos(k.ang) * 9 * k.dir, v.z - Math.sin(k.ang) * 9 * k.dir, 3, dt); bank = -k.dir * 0.3; flap(k, 8, 0.75); if (k.state === 'enter' && (d < 6 || k.st > 7)) to(k, 'circle'); if (k.state === 'circle' && k.st > k.dur && busy() < C.most) { to(k, 'set'); k.off = rand(-0.42, 0.42); }
    } else if (k.state === 'set') { const a = front + k.off; const d = fly(E.x + Math.sin(a) * 34, E.y + 4.5, E.z + Math.cos(a) * 34, 25); face(k, E.x, E.z, 4, dt); flap(k, 11, 0.8); if (d < 4 || k.st > 4.5) { if (busy() >= C.most) { to(k, 'circle'); k.dur = 1.5; } else { to(k, 'aim'); sfx.screech(k.p); C.event('birdAim', k); } }
    } else if (k.state === 'aim') { face(k, E.x, E.z, 6, dt); k.p.y += Math.sin(k.t * 7) * dt * 2; flap(k, 17, 0.95); k.n.jaw.rotation.x = 0.6; C.warn(k, k.st / 1.15); if (k.st > 1.15) { to(k, 'dive'); sfx.swoop(k.p); }
    } else if (k.state === 'dive') { const d = fly(E.x, E.y - 0.6, E.z, 25 + k.st * 10); face(k, E.x, E.z, 9, dt); flap(k, 3, 0.1, 1); k.g.rotation.x = 0.28; C.warn(k, 1); if (d < 7.5) { const r = C.attack(k, 7, k.p); if (r === 'just' || r === 'blocked') { to(k, 'fall'); k.vy = 7; k.kb = v.copy(k.p).sub(E).setY(0).normalize().multiplyScalar(r === 'just' ? 12 : 8).clone(); if (r === 'just') k.long = 1; } else to(k, 'back'); }
    } else if (k.state === 'back') { w.copy(k.p).sub(E).setY(0).normalize(); k.p.addScaledVector(w, 20 * dt); k.p.y += 9 * dt; k.g.rotation.x *= 0.9; flap(k, 13, 0.9); face(k, k.p.x + w.x, k.p.z + w.z, 4, dt); if (k.st > 1.7) { to(k, 'circle'); k.dur = rand(2, 4); k.ang = Math.atan2(k.p.x - E.x, k.p.z - E.z); }
    } else if (k.state === 'fall') { const g = ground(k.p.x, k.p.z) + 1.9; k.vy -= 20 * dt; k.p.y += k.vy * dt; if (k.kb) { k.p.addScaledVector(k.kb, dt); k.kb.multiplyScalar(1 - dt * 1.4); } if (k.p.y <= g) { if (k.vy < -5) { fx.dust(k.p, 6, 2.4, 5); sfx.thud(k.p); fx.stars(k, 3); } k.p.y = g; k.vy = 0; } k.g.rotation.x += (0.12 - k.g.rotation.x) * dt * 5; bank = Math.sin(k.t * 9) * 0.22; flap(k, 6, 0.3); k.n.wings.forEach(([a], i) => { a.rotation.z += (i ? -1 : 1) * 0.35; }); if (k.st > (k.long ? 5.5 : 3.8)) { k.long = 0; k.kb = null; to(k, 'back'); } }
    k.n.jaw.rotation.x *= 0.94; k.g.rotation.z += (bank - k.g.rotation.z) * Math.min(1, dt * 6);
  }

  /* ---- 大きな怪獣の共通部分 ---- */
  function stomp(k, moving, dt, sp) { const N = k.n; if (N.legs) { if (moving) { const a = k.foot; k.foot += dt * sp; N.legs.forEach((l, i) => { const s = Math.sin(k.foot + i * Math.PI); l.rotation.x = -s * 0.42; l.position.y = 4.85 + Math.max(0, Math.cos(k.foot + i * Math.PI)) * 0.9; }); N.b.position.y = Math.abs(Math.cos(k.foot)) * 0.3; N.b.rotation.z = Math.sin(k.foot) * 0.06; if (Math.floor(a / Math.PI) !== Math.floor(k.foot / Math.PI)) { sfx.step(k.p, 0.8); fx.dust(v.copy(k.p).setY(ground(k.p.x, k.p.z) + 0.5), 5, 3, 6); C.quake(k.p, 0.7); } } else N.legs.forEach((l) => { l.rotation.x *= 1 - dt * 6; l.position.y += (4.85 - l.position.y) * Math.min(1, dt * 6); }); } }
  const ease = (o, k, v0, r, dt) => { o[k] += (v0 - o[k]) * Math.min(1, r * dt); };
  function dosun(k, dt) {
    const R = C.robot, N = k.n, d = flat(k.p, R.pos), H = N.head.rotation, A = N.arms, near = 15.2, s = k.side; let mv = false; k.eye = YEL; k.beam.hide(); const jaw = (x, r = 8) => ease(N.jaw.rotation, 'x', x, r, dt), arm = (i, x, y = 0, r = 6) => { ease(A[i].rotation, 'x', x, r, dt); ease(A[i].rotation, 'y', y, r, dt); }, head = (x, y = 0, r = 6) => { ease(H, 'x', x, r, dt); ease(H, 'y', y, r, dt); };
    N.tail.rotation.y = Math.sin(k.t * 1.7) * 0.3; N.mouth.s = (N.mouth.s || 0) * 0.86; k.rage = k.hp < k.max * 0.42 ? 1.4 : 1; if (k.rage > 1 && Math.random() < dt * 5) fx.steam(N.mouth.getWorldPosition(w), 1.1);
    switch (k.state) {
      case 'rise': { const e = clamp(k.st / 3.4, 0, 1), g = ground(k.p.x, k.p.z); if (!k.did) { k.did = 1; sfx.rumble(k.p); C.event('rise', k); } k.p.y = g + k.y0 * (1 - e) ** 1.6; face(k, R.pos.x, R.pos.z, 1, dt); if (Math.random() < dt * 22 * (1 - e)) fx.splash(v.set(k.p.x + rand(-5, 5), 0, k.p.z + rand(-4, 5)), 5, 1.7); if (e > 0.72) { jaw(0.62); head(-0.42); if (k.did === 1) { k.did = 2; sfx.roar(k.mid, 1.2); C.quake(k.p, 1.4); } } if (k.st > 4.6) to(k, 'walk'); break; }
      case 'walk': case 'recover': {
        jaw(0.06); head(0.02 + Math.sin(k.t * 1.4) * 0.03, clamp(wrapA(Math.atan2(R.pos.x - k.p.x, R.pos.z - k.p.z) - k.yaw), -0.6, 0.6) * 0.6); arm(0, 0.75 + Math.sin(k.t * 2) * 0.06); arm(1, 0.75 + Math.cos(k.t * 2) * 0.06); const off = face(k, R.pos.x, R.pos.z, 0.95, dt);
        if (d > near && k.state === 'walk') { const sp = d > 58 ? 8.4 : 4.4; k.p.x += Math.sin(k.yaw) * sp * dt; k.p.z += Math.cos(k.yaw) * sp * dt; mv = true; for (const b of city.touching(v.set(k.p.x, 5, k.p.z), 5.2)) city.damage(b, 34 * dt, v); }
        k.cool -= dt * k.rage * (d < near + 4 ? 1.55 : 1); if (k.state === 'recover' && k.st > 0.8 / k.rage) to(k, 'walk');
        if (k.state === 'walk' && k.cool <= 0 && off < 0.5 && busy() < C.most) { k.cool = rand(2.0, 3.4); k.stag = 0; k.side = 1 - k.side; if (d < near + 3.4) { to(k, 'windup'); sfx.growl(k.mid); } else if (d < 46 && Math.random() < 0.5) { to(k, 'paw'); sfx.growl(k.mid); } else if (d < 95) { to(k, 'charge'); sfx.charge(k.mid, 1.5); } C.event('ready', k, k.state); } break;
      }
      case 'hurt': head(-0.4, (s ? 1 : -1) * 0.5, 14); jaw(0.5, 14); if (k.st > 0.34) to(k, 'recover'); break;
      case 'windup': { k.eye = REDC; C.warn(k, k.st / 1.05); arm(s, -1.75, (s ? -1 : 1) * 0.5, 6); arm(1 - s, 0.9); head(-0.12, (s ? 1 : -1) * 0.32); jaw(0.35); N.b.rotation.y = (s ? 1 : -1) * Math.min(0.42, k.st * 0.5); face(k, R.pos.x, R.pos.z, 1.3, dt); if (k.st > 1.05 / Math.sqrt(k.rage)) { to(k, 'swipe'); sfx.swoop(k.mid); } break; }
      case 'swipe': { k.eye = REDC; arm(s, 1.15, (s ? 1 : -1) * 0.6, 24); N.b.rotation.y += ((s ? -1 : 1) * 0.5 - N.b.rotation.y) * Math.min(1, dt * 18); if (k.st > 0.13 && !k.did) { k.did = 1; if (d < near + 6) { A[s].getWorldPosition(w).lerp(C.eye, 0.55); const r = C.attack(k, 11, w); if (r === 'just') { shove(k, v.copy(k.p).sub(R.pos), 2.4); stun(k, 3.6, 'just'); break; } if (r === 'blocked') { shove(k, v.copy(k.p).sub(R.pos), 1.4); stun(k, 2.2, 'block'); break; } } } if (k.st > 0.5) to(k, 'recover'); break; }
      case 'paw': { k.eye = REDC; C.warn(k, k.st / 1.5); head(0.55); jaw(0.1); arm(0, 1.35); arm(1, 1.35); N.b.rotation.x = 0.22; face(k, R.pos.x, R.pos.z, 1.6, dt); N.legs[s].rotation.x = Math.sin(k.st * 13) * 0.4; if (Math.random() < dt * 14) fx.dust(v.copy(k.p).setY(1), 1, 2.4, 7); if (k.st > 1.5) { to(k, 'rush'); sfx.roar(k.mid, 1); } break; }
      case 'rush': { k.eye = REDC; C.warn(k, 1); head(0.6); N.b.rotation.x = 0.3; face(k, R.pos.x, R.pos.z, 0.7, dt); const sp = 21; k.p.x += Math.sin(k.yaw) * sp * dt; k.p.z += Math.cos(k.yaw) * sp * dt; mv = true; for (const b of city.touching(v.set(k.p.x, 5, k.p.z), 5.6)) city.damage(b, 160 * dt, v); if (d < near - 1.5) { const r = C.attack(k, 15, k.ws[1].c); if (r === 'hit') to(k, 'recover'); else { shove(k, v.copy(k.p).sub(R.pos), 3); k.p.addScaledVector(v.copy(k.p).sub(R.pos).setY(0).normalize(), 2.5); stun(k, r === 'just' ? 4.6 : 3.2, r === 'just' ? 'just' : 'block'); } } else if (k.st > 3) to(k, 'recover'); break; }
      case 'charge': { k.eye = REDC; C.warn(k, k.st / 1.5); jaw(Math.min(0.7, k.st * 0.62)); head(-0.2); N.mouth.s = 0.2 + k.st * 0.6; face(k, R.pos.x, R.pos.z, 1.3, dt); if (k.st > 1.5) { to(k, 'breath'); sfx.zap(k.mid); k.tick = 0; k.aimP = C.eye.clone(); } break; }
      case 'breath': breath(k, dt, 1.25, 3, 1.15); jaw(0.7); head(-0.04); if (k.st > 1.15) to(k, 'recover'); break;
      case 'stun': stunned(k, dt, head, arm, jaw); break;
      case 'down': case 'flee': down(k, dt); break;
    }
    if (!['paw', 'rush', 'down', 'flee'].includes(k.state)) N.b.rotation.x *= 1 - dt * 6; if (!['windup', 'swipe'].includes(k.state)) N.b.rotation.y *= 1 - dt * 6; if (k.state !== 'down' && k.state !== 'flee') { stomp(k, mv, dt, k.state === 'rush' ? 15 : k.p.z < SEA_Z ? 5 : 7.4); if (k.state !== 'rise') k.p.y += (ground(k.p.x, k.p.z) - k.p.y) * Math.min(1, dt * 4); keep(k, d, 13.2); }
  }
  function breath(k, dt, wide, dmg, dur) { const m = k.n.mouth.getWorldPosition(w); k.eye = REDC; k.n.mouth.s = 1.15; e3.copy(C.eye).y -= wide > 1.5 ? 4.6 : 3.6; k.aimP.lerp(e3, Math.min(1, dt * 2.6)); if (k.sweep) { u.copy(C.eye).sub(m); v.set(u.z, 0, -u.x).normalize().multiplyScalar(Math.cos((k.st / dur) * Math.PI) * 13 * k.sweep); v.add(e3); } else v.copy(k.aimP);
    /* 光線は胸に当たる。ガード中は、盾の所で止まる */
    u.copy(v).sub(m); const L = u.length(); u.divideScalar(L || 1); v.copy(m).addScaledVector(u, Math.max(4, L - (C.robot.guard ? 11 : 2.2))); if (Math.random() < dt * 40) fx.sparks(v, 3, 17, k.type === 'nushi' ? '#9ff6ff' : '#ffb347'); k.beam.set(m, v, wide * (0.85 + Math.sin(k.t * 60) * 0.12), k.type === 'nushi' ? '#6fe9ff' : '#ff9a3c'); k.tick -= dt; if (k.tick <= 0) { k.tick = 0.22; if (flat(v, C.eye) < 13.5 && Math.abs(Math.sin(Math.atan2(C.eye.x - m.x, C.eye.z - m.z) - Math.atan2(v.x - m.x, v.z - m.z))) * flat(m, C.eye) < 4.4) { const r = C.attack(k, dmg, m, 'beam'); if (r === 'just') { stun(k, 3, 'just'); } } } }
  function stunned(k, dt, head, arm, jaw) { head(0.42 + Math.sin(k.t * 5) * 0.08, Math.sin(k.t * 2.6) * 0.3); arm?.(0, 1.25); arm?.(1, 1.25); jaw(0.3); k.eye = Math.sin(k.t * 16) > 0 ? [1, 1, 1] : [0.35, 0.33, 0.4]; if (k.st > k.dur) to(k, 'recover'); }
  /* 倒れる → 小さくなって海へ逃げる */
  function down(k, dt) {
    const N = k.n; if (k.state === 'down') { const e = clamp(k.st / 1.25, 0, 1), f = e * e; k.g.rotation.x = -f * 1.32; k.p.y = ground(k.p.x, k.p.z) + (k.type === 'nushi' ? -f * 4 : f * 1.4); k.eye = [0.3, 0.28, 0.34]; N.jaw.rotation.x = 0.5; N.arms.forEach((a, i) => { a.rotation.x = 0.4 - f * 1.6; a.rotation.y = (i ? 1 : -1) * f * 0.5; }); if (e >= 1 && !k.did) { k.did = 1; sfx.slam(k.p, 1.6); fx.ring(v.copy(k.p).setY(1), 26, '#fff1c8', 0.9); fx.dust(v, 20, 7, 24); C.quake(k.p, 2); fx.stars(k, 2, 1); } if (k.st > (k.type === 'nushi' ? 3 : 2.3)) { v.copy(k.p).setY(4); fx.puff(v, 14, 6); fx.debris(v, k.colors, 40, 18, 1.5); sfx.poof(v); C.onFelled(k); if (k.type === 'nushi') { remove(k); return; } to(k, 'flee'); k.g.rotation.set(0, k.yaw, 0); k.scale *= 0.17; k.g.scale.setScalar(k.scale); k.boss = false; k.gone = true; N.b.rotation.set(0, 0, 0); N.arms.forEach((a) => a.rotation.set(-1.9, 0, 0)); } return; }
    k.eye = [0.6, 0.85, 1]; const z = SEA_Z - 14; face(k, k.p.x * 0.6, z, 6, dt); k.p.x += Math.sin(k.yaw) * 13 * dt; k.p.z += Math.cos(k.yaw) * 13 * dt; city.push(k.p, 1.6); k.p.y = ground(k.p.x, k.p.z) + Math.abs(Math.sin(k.t * 14)) * 0.7; N.legs.forEach((l, i) => { l.rotation.x = Math.sin(k.t * 22 + i * Math.PI) * 0.8; }); N.head.rotation.y = Math.sin(k.t * 9) * 0.3; if (Math.random() < dt * 9) fx.steam(v.copy(k.p).setY(k.p.y + 3), 0.4); if (k.p.z < SEA_Z - 9 || k.st > 40) { fx.splash(v.copy(k.p).setY(SEA_Y), 12, 1.2); sfx.splash(k.p); remove(k); }
  }
  /* ロボと重ならないように。ヌシは動かず、ロボのほうが押される */
  function keep(k, d, m) { if (d < m) { w.set(C.robot.pos.x - k.p.x, 0, C.robot.pos.z - k.p.z).normalize().multiplyScalar(m - d); if (k.type === 'nushi') C.robot.pos.add(w); else k.p.sub(w); } }

  /* ---- ヌシ：結晶を4つこわすと、ふらついたときだけ胸のコアが開く ---- */
  function nushi(k, dt) {
    const R = C.robot, N = k.n, d = flat(k.p, R.pos), nk = N.neck.rotation; k.eye = ICE; k.beam.hide(); const head = (x, y = 0, r = 4) => { ease(N.head.rotation, 'x', x, r, dt); ease(N.head.rotation, 'y', y, r, dt); }, neck = (x, y = 0, r = 4) => { ease(nk, 'x', x, r, dt); ease(nk, 'y', y, r, dt); }, jaw = (x, r = 7) => ease(N.jaw.rotation, 'x', x, r, dt), arm = (i, x, z = 0, r = 4) => { ease(N.arms[i].rotation, 'x', x, r, dt); ease(N.arms[i].rotation, 'z', (i ? 1 : -1) * z, r, dt); }, look = clamp(wrapA(Math.atan2(R.pos.x - k.p.x, R.pos.z - k.p.z) - k.yaw), -0.7, 0.7);
    N.mouth.s = (N.mouth.s || 0) * 0.88; k.ws.forEach((s, i) => { if (s.tag === 'crystal') { N.crystals[i - 3].visible = s.hp > 0; s.fl = Math.max(0, (s.fl || 0) - dt * 5); } }); const want = k.phase === 2 && k.state === 'stun' ? 1 : 0; k.open += (want - k.open) * Math.min(1, dt * (want ? 5 : 2.4)); N.door.position.set(0, 7.6 - k.open * 3.6, 6.75 + k.open * 0.6); N.door.rotation.x = k.open * 0.9; k.rage = k.phase === 2 ? 1.35 : 1;
    if (k.state !== 'rise' && k.state !== 'down') k.p.y = k.home.y + Math.sin(k.t * 0.9) * 0.35;
    switch (k.state) {
      case 'rise': { const e = clamp(k.st / 5.2, 0, 1); if (!k.did) { k.did = 1; sfx.rumble(k.p); C.event('rise', k); } k.p.y = k.home.y - 36 * (1 - e) ** 1.7; if (Math.random() < dt * 34 * (1 - e * 0.8)) fx.splash(v.set(k.p.x + rand(-16, 16), 0, k.p.z + rand(-2, 11)), 7, 2.6); if (Math.random() < dt * 8) C.quake(k.p, 0.5); if (e > 0.7) { neck(-0.32); head(-0.4); jaw(0.7); if (k.did === 1) { k.did = 2; sfx.roar(k.mid, 1.7); C.quake(k.p, 1.6); } } if (k.st > 6.8) to(k, 'walk'); break; }
      case 'walk': case 'recover': neck(Math.sin(k.t * 0.8) * 0.05, look * 0.45); head(0.06, look * 0.5); jaw(0.06); arm(0, Math.sin(k.t * 0.9) * 0.08); arm(1, Math.cos(k.t * 0.9) * 0.08); k.yaw += clamp(look, -0.22 * dt, 0.22 * dt); k.g.rotation.y = k.yaw; k.cool -= dt * k.rage; if (k.state === 'recover' && k.st > 0.9) to(k, 'walk');
        if (k.state === 'walk' && k.cool <= 0 && busy() < C.most) { k.cool = rand(2.0, 3.3); k.stag = 0; const r = Math.random(), few = list.filter((o) => o.type === 'crab').length < 3; if (r < 0.2 && few) { to(k, 'spit'); sfx.growl(k.mid); } else if (d < 34 && r < 0.62) { to(k, r < 0.42 ? 'rear' : 'raise'); sfx.roar(k.mid, 1.2); } else { to(k, 'charge'); sfx.charge(k.mid, 1.7); } C.event('ready', k, k.state); } break;
      case 'raise': k.eye = REDC; C.warn(k, k.st / 1.7); arm(0, -1.05, -0.25, 3.4); arm(1, -1.05, -0.25, 3.4); neck(-0.3); head(-0.2); jaw(0.5); if (Math.random() < dt * 14) fx.splash(v.set(k.p.x + rand(-14, 14), 0, k.p.z + 8), 3, 1.2); if (k.st > 1.7) { to(k, 'slam'); k.wave = 6; sfx.slam(k.p, 1.4); C.quake(k.p, 1.6); for (let i = 0; i < 9; i++) fx.splash(v.set(k.p.x + (i - 4) * 4.4, 0, k.p.z + 15), 8, 2.8); } break;
      case 'slam': arm(0, 0.42, 0, 22); arm(1, 0.42, 0, 22); neck(0.2, 0, 10); k.wave += 30 * dt; if (Math.floor(k.st * 12) !== Math.floor((k.st - dt) * 12)) { fx.wave(k.p, k.wave); } if (!k.did && k.wave >= d - 5) { k.did = 1; v.copy(k.p).lerp(R.pos, 0.7).setY(3); const r = C.attack(k, 10, v, 'wave'); if (r === 'just') { stun(k, 5, 'just'); break; } if (r === 'blocked') { stun(k, k.phase === 2 ? 4.2 : 2.4, 'block'); break; } fx.splash(v.copy(R.pos).setY(0), 14, 2.6); } if (k.st > 1.9) to(k, 'recover'); break;
      case 'rear': k.eye = REDC; C.warn(k, k.st / 1.35); neck(-0.55, look * 0.5, 5); head(-0.1, look * 0.4); jaw(0.75); if (k.st > 1.35) { to(k, 'lunge'); sfx.swoop(k.mid); } break;
      case 'lunge': k.eye = REDC; neck(0.72, look * 0.6, 17); head(-0.35, 0, 14); jaw(k.st < 0.16 ? 0.85 : 0, 20); if (k.st > 0.15 && !k.did) { k.did = 1; if (d < 31) { const r = C.attack(k, 11, k.ws[2].c); if (r === 'just') { shove(k, v.copy(k.p).sub(R.pos), 1.8); stun(k, 5, 'just'); break; } if (r === 'blocked') { shove(k, v.copy(k.p).sub(R.pos), 1); stun(k, k.phase === 2 ? 4.4 : 2.6, 'block'); break; } } } if (k.st > 0.7) to(k, 'recover'); break;
      case 'spit': jaw(0.75); neck(-0.2); head(-0.25); k.eye = YEL; if (k.st > 1.1 && !k.did) { k.did = 1; N.mouth.getWorldPosition(w); sfx.pop(w); for (let i = 0; i < (k.phase === 2 ? 3 : 2); i++) { const c = spawn('crab', w.x, w.z, { y: w.y, fly: 1 }); c.state = 'walk'; c.fly = { v: new V3(rand(-16, 16), 17, 26 + rand(0, 15)), spit: true }; } } if (k.st > 1.8) to(k, 'recover'); break;
      case 'charge': k.eye = REDC; C.warn(k, k.st / 1.7); neck(-0.28, look * 0.4); head(-0.05, look * 0.5); jaw(Math.min(0.85, k.st * 0.6)); N.mouth.s = 0.25 + k.st * 0.55; if (k.st > 1.7) { to(k, 'breath'); sfx.zap(k.mid); k.tick = 0; k.aimP = C.eye.clone(); k.sweep = k.phase === 2 ? (Math.random() < 0.5 ? 1 : -1) : 0; } break;
      case 'breath': { const L = k.sweep ? 2.3 : 1.7; breath(k, dt, 1.8, 3, L); jaw(0.85); neck(-0.05, look * 0.5); if (k.state === 'breath' && k.st > L) to(k, 'recover'); break; }
      case 'stun': neck(0.42 + Math.sin(k.t * 3) * 0.06, Math.sin(k.t * 1.7) * 0.2); stunned(k, dt, head, null, jaw); arm(0, 0.3); arm(1, 0.3); break;
      case 'down': down(k, dt); break;
    }
    if (k.alive && k.state !== 'down') keep(k, d, 21.5);
  }
  function turret(k, dt) { const E = C.eye; k.n.gun.rotation.set(-Math.atan2(E.y - 3.1, flat(E, k.p)) * 1, Math.atan2(E.x - k.p.x, E.z - k.p.z) - k.yaw, 0, 'YXZ'); if (!k.active) return; k.cool -= dt; if (k.cool < 0.7 && !k.did) { k.did = 1; sfx.charge(k.mid, 0.6); } if (k.cool < 0.7) C.warn(k, 1 - k.cool / 0.7); if (k.cool <= 0) { k.cool = 3.1; k.did = 0; k.n.gun.getWorldPosition(v); w.copy(E).sub(v).normalize(); v.addScaledVector(w, 5); orbs.push({ p: v.clone(), v: w.clone().multiplyScalar(19), from: k, t: 0 }); sfx.shot(v); fx.puff(v, 2, 1.2); shove(k, w.negate(), 0.8); } }

  function update(dt, ctx) {
    C = ctx; T += dt;
    for (const k of [...list]) {
      if (!k.alive) continue; k.t += dt; k.st += dt; k.flash = Math.max(0, k.flash - dt * 7); const t = k.tl; t.vx += (-78 * t.x - 8 * t.vx) * dt; t.vz += (-78 * t.z - 8 * t.vz) * dt; t.vs += (-160 * t.s - 13 * t.vs) * dt; t.x += t.vx * dt; t.z += t.vz * dt; t.s = clamp(t.s + t.vs * dt, -0.12, 0.22);
      if (k.held) held(k); else if (k.fly) flying(k, dt); else if (k.type === 'crab') crab(k, dt); else if (k.type === 'bird') bird(k, dt); else if (k.type === 'dosun') dosun(k, dt); else if (k.type === 'nushi') nushi(k, dt); else if (k.type === 'turret') turret(k, dt); else if (k.type === 'balloon') { k.p.y = k.base + Math.sin(k.t * 1.3) * 1.2; k.g.rotation.y = k.yaw + Math.sin(k.t * 0.7) * 0.4; }
      if (!k.alive) continue; if (!k.held && !k.fly && !k.gone) { const s = k.scale; k.g.scale.set(s * (1 + t.s * 0.5), s * (1 - t.s), s * (1 + t.s * 0.5)); } place(k);
    }
    for (let i = orbs.length - 1; i >= 0; i--) { const o = orbs[i]; o.t += dt; o.p.addScaledVector(o.v, dt); let gone = o.t > 9 || o.p.y < ground(o.p.x, o.p.z); if (o.p.distanceTo(C.eye) < 8.6) { C.attack(o.from, 3, o.p, 'orb'); gone = true; } for (const f of C.robot.fists) if (!gone && f.world.distanceTo(o.p) < 3) { gone = true; C.onSwat(o.p); } if (gone) { fx.sparks(o.p, 12, 12, '#ff8a4a'); orbs.splice(i, 1); } }
  }
  /* 描く。のけぞりは体全体を足もとから傾ける */
  function draw(t) {
    for (const k of list) {
      const a = k.tl; const lean = Math.abs(a.x) + Math.abs(a.z) > 0.002 && !k.held && !k.fly, L = k.g.matrixWorld, inv = lean ? mI.copy(L).multiply(M.makeRotationFromEuler(eu.set(clamp(a.x, -0.4, 0.4), 0, clamp(a.z, -0.4, 0.4)))).multiply(mJ.copy(L).invert()) : null, put = (key, o, f, d, e) => { if (!o.visible) return; bank.put(key, inv ? w4.multiplyMatrices(inv, o.matrixWorld) : o.matrixWorld, f, d, e); };
      for (const [key, o] of k.n.draw) { let f = k.flash, e = 1; if (key === 'nuX') { const i = k.n.crystals.indexOf(o); f = k.ws[3 + i].fl || 0; e = 0.8 + 0.5 * Math.sin(t * 3 + i); } if (key === 'nuO') { if (k.open < 0.05) continue; e = 1.2 + 0.5 * Math.sin(t * 9); } put(key, o, f * (k.boss && key !== 'nuX' ? 0.09 : 0.36), 1, e); }
      for (const o of k.n.eyes) put('eye', o, ...k.eye); if (k.n.mouth?.s > 0.05) { k.n.mouth.getWorldPosition(v); const s = k.n.mouth.s * (k.type === 'nushi' ? 1.5 : 1.15) * (1 + Math.sin(t * 50) * 0.08), c = k.type === 'nushi' ? [0.5, 0.95, 1] : [1, 0.62, 0.22]; bank.put('orb', w4.makeScale(s, s, s).setPosition(v), ...c); }
    }
    for (const o of orbs) { const s = 0.95 + Math.sin(t * 24) * 0.1; bank.put('orb', w4.makeScale(s, s, s).setPosition(o.p), 1, 0.5, 0.16); }
  }
  const e3 = new V3(), w4 = new THREE.Matrix4(), mI = new THREE.Matrix4(), mJ = new THREE.Matrix4(), eu = new THREE.Euler();
  return { list, orbs, spawn, remove, clear, hit, kill, stun, update, draw, bake: (r) => bakeParts(r, G), panic(p, r) { let n = 0; for (const k of list) if (k.type === 'crab' && k.alive && !k.held && !k.fly && k.state === 'walk' && flat(k.p, p) < r) { to(k, 'panic'); n++; } return n; } };
}
