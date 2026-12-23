// 怪獣の動き。攻撃の前には必ず「ため」を見せて、ガードや反撃の時間をつくる
import * as THREE from 'three';
import { crabModel, birdModel, dosunModel, balloonModel, turretModel } from './kaiju-models.js';
import { makeBeam } from './fx.js';
import { sfx } from './sound.js';
import { SEA_Z } from './city.js';

const INFO = {
  crab: { hp: 1, score: 100, grab: true, colors: [0xe4572e, 0xb53c30, 0xf3e3c8] },
  dummy: { hp: 1, score: 0, grab: true, colors: [0x9a9aa6, 0x6e6e7a] },
  bird: { hp: 2, score: 200, grab: true, colors: [0x3f9e8e, 0x2f7d6b, 0xe4572e] },
  dosun: { hp: 45, score: 2000, colors: [0x6e4a8e, 0xf3e3c8, 0xffc857], scale: 1.3 },
  nushi: { hp: 45, score: 10000, colors: [0x2f4a72, 0xd9c4ad, 0xe4572e, 0x9ff6ff], scale: 2.0 },
  balloon: { hp: 0.5, score: 50, colors: [0xffc857, 0xe4572e] },
  turret: { hp: 999, score: 0, colors: [0x6a7080] },
};
const MODEL = { crab: () => crabModel(), dummy: () => crabModel(true), bird: birdModel, dosun: () => dosunModel(), nushi: () => dosunModel(true), balloon: balloonModel, turret: turretModel };

export function buildKaiju(scene, fx, city) {
  const list = [], orbs = [];
  const v = new THREE.Vector3(), w = new THREE.Vector3(), eye = new THREE.Vector3();
  const orbGeo = new THREE.IcosahedronGeometry(1, 1), orbMat = new THREE.MeshBasicMaterial({ color: 0xff8a4a, fog: false });
  let C = null;

  function spawn(type, x, z, opt = {}) {
    const m = MODEL[type](), I = INFO[type];
    const k = Object.assign(m, { type, p: m.g.position, yaw: opt.yaw ?? 0, hp: I.hp, max: I.hp, score: I.score, colors: I.colors, grab: !!I.grab, alive: true,
      state: 'walk', st: 0, t: Math.random() * 10, flash: 0, cool: 2.5 + Math.random() * 2, seed: Math.random() * 6.28, stagger: 0, scale: I.scale || 1, held: null, fly: null });
    k.g.scale.setScalar(k.scale);
    k.p.set(x, opt.y ?? 0, z);
    k.ws = k.spheres.map((s) => ({ c: new THREE.Vector3(), r: s.r * k.scale, s }));
    if (type === 'bird') { k.state = 'circle'; k.ang = Math.random() * 6.28; k.dur = 3 + Math.random() * 3; k.rad = 30 + Math.random() * 12; k.alt = 16 + Math.random() * 10; k.dir = Math.random() < 0.5 ? 1 : -1; }
    if (type === 'balloon') k.base = k.p.y;
    if (type === 'nushi') { k.phase = 1; k.broken = 0; k.core.visible = false; k.beam = makeBeam(scene, 0x9ff6ff); }
    if (type === 'dosun') k.beam = makeBeam(scene, 0xffb35a, 0xfff3c8);
    k.g.rotation.y = k.yaw;
    scene.add(k.g);
    list.push(k);
    return k;
  }
  function remove(k) {
    k.alive = false;
    scene.remove(k.g); k.beam?.mesh.parent?.remove(k.beam.mesh);
    if (k.held) { k.held.held = null; k.held = null; }
    const i = list.indexOf(k); if (i >= 0) list.splice(i, 1);
  }
  function clear() { [...list].forEach(remove); orbs.forEach((o) => scene.remove(o.mesh)); orbs.length = 0; }
  const setState = (k, s) => { k.state = s; k.st = 0; k.hitDone = false; };
  const turnTo = (k, x, z, rate, dt) => {
    const want = Math.atan2(x - k.p.x, z - k.p.z);
    k.yaw += THREE.MathUtils.clamp(Math.atan2(Math.sin(want - k.yaw), Math.cos(want - k.yaw)), -rate * dt, rate * dt);
    k.g.rotation.y = k.yaw;
  };
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function stun(k, dur) { setState(k, 'stun'); k.stunDur = dur; k.stagger = 0; k.beam?.hide(); C?.say?.('チャンス！ 今のうちに打て', 1.6); }

  function kill(k, how) {
    if (!k.alive || k.state === 'dead') return;
    C?.onKill(k, how);
    if (k.type === 'dosun' || k.type === 'nushi') { setState(k, 'dead'); k.beam?.hide(); sfx.roar(k.p); return; }
    fx.debris(k.ws[0].c, k.colors, k.type === 'balloon' ? 10 : 16, 10, 0.7);
    sfx.pop(k.ws[0].c);
    remove(k);
  }

  // 当たったときの処理。ws は当たった球（world sphere）
  function hit(k, ws, dmg, push, how) {
    if (!k.alive || k.state === 'dead') return {};
    if (k.type === 'turret') return { blocked: true };
    let mult = 1, chance = k.state === 'stun';
    const s = ws?.s;
    if (k.type === 'nushi') {
      if (s?.crystal) {
        if (s.hp <= 0) return { blocked: true };
        s.hp -= dmg; s.crystal.material.emissive.setHex(0xffffff);
        setTimeout(() => s.crystal.material.emissive.setHex(0x2a8fa0), 80);
        if (s.hp <= 0) {
          s.crystal.visible = false; fx.debris(ws.c, [0x9ff6ff, 0xffffff], 18, 12, 1); sfx.crumble(ws.c); k.broken++;
          if (k.broken >= 4) { k.phase = 2; k.door.visible = false; k.core.visible = true; sfx.roar(k.p); C?.say?.('胸のコアが開いた！', 2.2); }
          stun(k, 2.4);
          return { crystal: true, dmg };
        }
        return { dmg };
      }
      if (!(s?.core && k.phase === 2)) { k.flash = 0.4; return { blocked: true } }
    }
    if (s?.weak) mult *= 1.5;
    if (chance) mult *= 1.6;
    const d = dmg * mult;
    k.hp -= d; k.flash = 1; k.stagger += d;
    if (push && k.type !== 'nushi') k.p.addScaledVector(push, k.type === 'dosun' ? 0.25 : 1);
    if (k.hp <= 0) { kill(k, how); return { killed: true, chance, dmg: d }; }
    if (k.type === 'dosun' && d >= 2.5 && (k.state === 'walk' || k.state === 'recover')) setState(k, 'hurt');
    if (k.type === 'bird' && k.state !== 'fall') { setState(k, 'fall'); k.vy = 0; }
    return { chance, dmg: d };
  }

  function updateHeld(k, dt) {
    k.p.copy(k.held.world); k.p.y -= k.type === 'bird' ? 0.2 : 1.8;
    k.g.rotation.z = Math.sin(k.t * 20) * 0.3;
    k.claws?.forEach((c, i) => { c.rotation.y = Math.sin(k.t * 25 + i) * 0.6; });
    k.wings?.forEach((wg, i) => { wg.rotation.z = Math.sin(k.t * 30) * 0.9 * (i ? -1 : 1); });
  }
  function updateFly(k, dt) {
    const f = k.fly;
    f.v.y -= 22 * dt; k.p.addScaledVector(f.v, dt);
    if (f.spawn) {   // ヌシが吐き出したカニは、着地したらそのまま歩き出す
      if (k.p.y <= 0 && f.v.y < 0) { k.p.y = 0; k.fly = null; fx.dust(k.p, 4, 2, 4); }
      return;
    }
    k.g.rotation.x += dt * 9; k.g.rotation.z += dt * 6;
    k.g.updateMatrixWorld();
    for (const o of list) {
      if (o === k || !o.alive || o.state === 'dead' || o.held) continue;
      for (const ws of o.ws) {
        if (ws.c.distanceTo(k.p) < ws.r + 1.6) { C.onThrowHit(k, o, ws); return; }
      }
    }
    const b = city.touching(k.p, 1.4)[0];
    if (b) { C.onThrowGround(k, b); return; }
    if (k.p.y < 1) C.onThrowGround(k, null);
  }

  function crab(k, dt) {
    if (!k.target || !k.target.alive) k.target = city.nearest(k.p, 400);
    const b = k.target;
    if (!b || k.type === 'dummy') { k.p.y = 0; return; }
    const ex = Math.max(0, Math.abs(k.p.x - b.x) - b.w / 2), ez = Math.max(0, Math.abs(k.p.z - b.z) - b.d / 2);
    if (Math.hypot(ex, ez) > 2.3) {
      turnTo(k, b.x, b.z, 4, dt);
      k.p.x += Math.sin(k.yaw) * 4.5 * dt; k.p.z += Math.cos(k.yaw) * 4.5 * dt;
      const touched = city.push(k.p, 2.0);
      if (touched && touched !== b) k.target = touched;
      k.p.y = Math.abs(Math.sin(k.t * 12)) * 0.25;
      k.claws.forEach((c, i) => { c.rotation.y = Math.sin(k.t * 6 + i) * 0.2; });
    } else {
      turnTo(k, b.x, b.z, 4, dt);
      k.claws.forEach((c, i) => { c.rotation.x = -Math.abs(Math.sin(k.t * 9 + i * 1.5)) * 0.8; });
      city.damage(b, 0.9 * dt, k.p);
      if (Math.random() < dt * 2) fx.dust(v.set(b.x + (k.p.x - b.x) * 0.5, 2, b.z + (k.p.z - b.z) * 0.5), 1, 1.2, 2);
    }
  }

  function bird(k, dt) {
    const E = C.eye;
    k.wings.forEach((wg, i) => { wg.rotation.z = (k.state === 'dive' ? 0.25 : Math.sin(k.t * 12) * 0.7) * (i ? -1 : 1); });
    if (k.state === 'circle') {
      k.ang += dt * 0.4 * k.dir;
      v.set(E.x + Math.cos(k.ang) * k.rad, E.y - 4 + k.alt * 0.5 + Math.sin(k.t * 0.8) * 2, E.z + Math.sin(k.ang) * k.rad);
      w.copy(v).sub(k.p);
      k.p.addScaledVector(w, Math.min(1, dt * 1.2, (24 * dt) / Math.max(0.01, w.length())));
      turnTo(k, v.x, v.z, 3, dt);
      if (k.st > k.dur) { setState(k, 'aim'); sfx.screech(k.p); k.glow.color.set(0xff4a2a); }
    } else if (k.state === 'aim') {
      turnTo(k, E.x, E.z, 6, dt);
      k.p.y += Math.sin(k.t * 6) * dt;
      if (k.st > 1.1) setState(k, 'dive');
    } else if (k.state === 'dive') {
      w.copy(E).sub(k.p); const d = w.length();
      k.p.addScaledVector(w.normalize(), Math.min(d, 24 * dt));
      turnTo(k, E.x, E.z, 8, dt);
      if (d < 5.5) {
        const r = C.attack(k, 7, k.p);
        k.glow.color.set(0xf3e3c8);
        if (r === 'blocked') { setState(k, 'fall'); k.vy = 4; } else { setState(k, 'retreat'); }
      }
    } else if (k.state === 'retreat') {
      w.copy(k.p).sub(E).setY(0).normalize();
      k.p.addScaledVector(w, 18 * dt); k.p.y += 8 * dt;
      if (k.st > 1.8) { setState(k, 'circle'); k.dur = 3 + Math.random() * 3; k.ang = Math.atan2(k.p.z - E.z, k.p.x - E.x); }
    } else if (k.state === 'fall') {
      k.vy -= 14 * dt; k.p.y = Math.max(1.5, k.p.y + k.vy * dt);
      k.g.rotation.z = Math.sin(k.t * 15) * 0.6;
      if (k.st > 3) { setState(k, 'retreat'); k.g.rotation.z = 0; k.glow.color.set(0xf3e3c8); }
    }
  }

  // ドスンとヌシの共通部分
  function big(k, dt) {
    const R = C.robot, boss = k.type === 'nushi', d = flat(k.p, R.pos);
    const legSwing = (on) => k.legs.forEach((l, i) => { l.rotation.x = on ? Math.sin(k.t * 3 + i * Math.PI) * 0.35 : l.rotation.x * 0.9; });
    const arm = (i, x, rate = 6) => { k.arms[i].rotation.x += (x - k.arms[i].rotation.x) * Math.min(1, dt * rate); };
    const eyeGlow = (c) => k.glow.color.set(c);
    k.head.rotation.x *= 0.92; k.jaw.rotation.x *= 0.9; k.mouth.scale.multiplyScalar(0.9); k.mouth.visible = k.mouth.scale.x > 0.05;
    if (k.state !== 'breath') k.beam.hide();
    switch (k.state) {
      case 'walk': case 'recover': {
        eyeGlow(boss ? 0x9ff6ff : 0xfff07a);
        turnTo(k, R.pos.x, R.pos.z, boss ? 0.5 : 0.9, dt);
        arm(0, 0.7, 3); arm(1, 0.7, 3);
        const goal = boss ? 26 : 13.5;
        let moving = false;
        if (d > goal && k.state === 'walk') {
          const sp = boss ? 2.4 : d > 60 ? 6 : 3.2;
          k.p.x += Math.sin(k.yaw) * sp * dt; k.p.z += Math.cos(k.yaw) * sp * dt;
          if (boss) k.p.z = Math.min(k.p.z, SEA_Z - 20);
          moving = true;
          for (const b of city.touching(v.set(k.p.x, 5, k.p.z), 4.6 * k.scale)) city.damage(b, 30 * dt, v);
        }
        legSwing(moving);
        k.cool -= dt * (d < goal + 3 ? 1.6 : 1);
        if (k.state === 'recover' && k.st > 0.9) setState(k, 'walk');
        if (k.state === 'walk' && k.cool <= 0) {
          k.cool = (boss && k.phase === 2 ? 2.2 : 3.2) + Math.random() * 1.5;
          if (boss && Math.random() < 0.3) { setState(k, 'spawn'); sfx.roar(k.p); }
          else if (d < (boss ? 36 : 17.5)) { setState(k, boss ? 'raise' : 'windup'); sfx.roar(k.p); }
          else if (d < 90) { setState(k, 'charge'); sfx.charge(k.p, 1.4); }
        }
        break;
      }
      case 'hurt':
        k.head.rotation.x = -0.35; legSwing(false);
        if (k.st > 0.35) setState(k, 'recover');
        break;
      case 'windup': // 片腕をふりかぶる → ふりおろす
        eyeGlow(0xff4a2a); arm(1, -1.5, 5); turnTo(k, R.pos.x, R.pos.z, 1.2, dt);
        if (k.stagger >= 6) { stun(k, 1.5); break; }
        if (k.st > 1.0) setState(k, 'swipe');
        break;
      case 'swipe':
        arm(1, 1.4, 18); k.arms[1].rotation.y = Math.sin(k.st * 8) * 0.6;
        if (k.st > 0.12 && !k.hitDone) {
          k.hitDone = true;
          k.arms[1].children[0].getWorldPosition(w);
          if (d < 19.5 && C.attack(k, 10, w) === 'blocked') { stun(k, 2.2); break; }
        }
        if (k.st > 0.45) { k.arms[1].rotation.y = 0; setState(k, 'recover'); }
        break;
      case 'raise': // ヌシ：両腕を上げて地面をたたく。衝撃波はガードで防ぐ
        eyeGlow(0xff4a2a); arm(0, -1.6, 4); arm(1, -1.6, 4);
        if (k.st > 1.6) { setState(k, 'slam'); k.wave = 0; sfx.slam(k.p); fx.ring(v.set(k.p.x, 0.5, k.p.z), 1, 0xfff1c8, 0.3); }
        break;
      case 'slam':
        arm(0, 1.5, 20); arm(1, 1.5, 20);
        k.wave += 32 * dt;
        if (k.st < 0.1) fx.dust(v.set(k.p.x, 1, k.p.z + 14), 14, 6, 16);
        if (!k.hitDone && k.wave >= d - 6) { k.hitDone = true; C.attack(k, 14, v.set(k.p.x, 2, k.p.z)); }
        if (Math.floor(k.st * 10) !== Math.floor((k.st - dt) * 10)) fx.ring(v.set(k.p.x, 0.6, k.p.z), k.wave, 0xfff1c8, 0.25);
        if (k.st > 2) setState(k, 'recover');
        break;
      case 'spawn': // ヌシ：口からカニを町へ吐き出す
        k.jaw.rotation.x = 0.7; eyeGlow(0xffc857);
        if (k.st > 1.2 && !k.hitDone) {
          k.hitDone = true;
          k.mouth.getWorldPosition(w);
          for (let i = 0; i < (k.phase === 2 ? 3 : 2); i++) {
            const c = spawn('crab', w.x, w.z, { y: w.y });
            c.fly = { v: new THREE.Vector3((Math.random() - 0.5) * 30, 14, 22 + Math.random() * 14), spawn: true };
          }
        }
        if (k.st > 1.8) setState(k, 'recover');
        break;
      case 'charge':
        eyeGlow(0xff4a2a); k.jaw.rotation.x = Math.min(0.65, k.st * 0.6); k.mouth.scale.setScalar(0.2 + k.st * 0.9);
        turnTo(k, R.pos.x, R.pos.z, 1.2, dt);
        if (k.stagger >= 6) { stun(k, 1.5); break; }
        if (k.st > 1.4) { setState(k, 'breath'); sfx.zap(k.p); k.tick = 0; }
        break;
      case 'breath': {
        k.jaw.rotation.x = 0.7; k.mouth.scale.setScalar(1.3);
        k.mouth.getWorldPosition(w);
        v.copy(C.eye);
        if (boss && k.phase === 2) v.x += Math.sin(k.st * 3) * 6;
        k.beam.set(w, v, boss ? 1.6 : 1.1);
        k.tick -= dt;
        if (k.tick <= 0) { k.tick = 0.25; if (flat(v, C.eye) < 3.5) C.attack(k, 3, w); }
        if (k.st > (boss ? 1.6 : 1.0)) { k.beam.hide(); setState(k, 'recover'); }
        break;
      }
      case 'stun':
        k.head.rotation.x = 0.5; arm(0, 1.3, 3); arm(1, 1.3, 3);
        eyeGlow(Math.sin(k.t * 20) > 0 ? 0xffffff : 0x6a6a7a);
        if (k.st > k.stunDur) setState(k, 'recover');
        break;
      case 'dead':
        k.g.rotation.x = -Math.min(1.35, k.st * 1.1); k.p.y = -k.st * 1.5;
        if (Math.random() < dt * 8) fx.dust(v.set(k.p.x + (Math.random() - 0.5) * 10, 1, k.p.z + (Math.random() - 0.5) * 10), 2, 5, 6);
        if (k.st > 1.5) { k.ws[0].c.y = 6; fx.debris(k.ws[0].c, k.colors, boss ? 80 : 40, boss ? 24 : 16, 2.2); fx.dust(k.ws[0].c.setY(2), 14, 7, 18); sfx.boom(k.p); remove(k); }
        break;
    }
    // ロボとの押し合い。ヌシは動かず、ロボのほうが押される
    const minD = 4 + k.ws[0].r * 0.9;
    if (d < minD && k.state !== 'dead') {
      w.set(R.pos.x - k.p.x, 0, R.pos.z - k.p.z).normalize().multiplyScalar(minD - d);
      if (boss) R.pos.add(w); else k.p.sub(w);
    }
  }

  function turret(k, dt) {
    const E = C.eye;
    k.head.rotation.y = Math.atan2(E.x - k.p.x, E.z - k.p.z) - k.yaw;
    k.head.rotation.x = -Math.atan2(E.y - 3, flat(E, k.p));
    if (!k.active) return;
    k.cool -= dt;
    if (k.cool <= 0) {
      k.cool = 2.6;
      k.head.getWorldPosition(v);
      const mesh = new THREE.Mesh(orbGeo, orbMat); mesh.position.copy(v); scene.add(mesh);
      orbs.push({ mesh, v: w.copy(E).sub(v).normalize().multiplyScalar(14).clone(), from: k });
      sfx.shot(v);
    }
  }

  function update(dt, ctx) {
    C = ctx;
    for (const k of [...list]) {
      if (!k.alive) continue;
      k.t += dt; k.st += dt;
      k.flash = Math.max(0, k.flash - dt * 6);
      k.mat.emissive.setRGB(k.flash, k.flash * 0.9, k.flash * 0.8);
      if (k.held) updateHeld(k, dt);
      else if (k.fly) updateFly(k, dt);
      else if (k.type === 'crab' || k.type === 'dummy') crab(k, dt);
      else if (k.type === 'bird') bird(k, dt);
      else if (k.type === 'dosun' || k.type === 'nushi') big(k, dt);
      else if (k.type === 'turret') turret(k, dt);
      else if (k.type === 'balloon') { k.p.y = k.base + Math.sin(k.t * 1.3 + k.seed) * 1.2; k.g.rotation.y += dt * 0.5; }
      if (!k.alive) continue;
      k.g.updateMatrixWorld();
      k.ws.forEach((ws) => { ws.c.copy(ws.s.o); k.g.localToWorld(ws.c); });
    }
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.mesh.position.addScaledVector(o.v, dt);
      o.mesh.rotation.x += dt * 6;
      let gone = o.mesh.position.distanceTo(C.eye) < 7.5 && (C.attack(o.from, 3, o.mesh.position, 'orb'), true);
      for (const f of C.robot.fists) if (f.world.distanceTo(o.mesh.position) < 2.6) { gone = true; C.onOrbBlocked?.(o.mesh.position); }
      if (gone || o.mesh.position.y < 0) { fx.sparks(o.mesh.position, 10, 10, 0xff8a4a); scene.remove(o.mesh); orbs.splice(i, 1); }
    }
  }

  return { list, orbs, spawn, remove, clear, hit, kill, update };
}
