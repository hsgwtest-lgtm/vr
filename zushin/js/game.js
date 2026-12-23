// 進行・当たり判定・得点。ステージの流れは stages.js
import * as THREE from 'three';
import { STAGES } from './stages.js';
import { drawMain, drawRadar, drawSide, drawBanner } from './ui.js';
import { sfx, setMusic } from './sound.js';
import { SEA_Z } from './city.js';

const ENEMY = new Set(['crab', 'bird', 'dosun', 'nushi']);
const SAVE = 'zushin-save';

export function buildGame({ scene, robot: R, city, K, fx, pulse }) {
  let save = { unlocked: 0, best: {} };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch { /* 保存なしで続ける */ }
  const S = { mode: 'menu', index: Math.min(save.unlocked, STAGES.length - 1), count: STAGES.length, save, stage: STAGES[0], score: 0, hp: 100, energy: 100, city: 100,
    combo: 0, comboT: 9, left: 0, stats: { kills: 0, blocks: 0 }, objective: '', guard: false, won: false, preview: false };
  let script = null, waitFn = null, time = 0, slow = 0, drawT = 0, banner = '', bannerT = 0, titleT = 0, pendingSay = null, goal = null, quitT = 0, downT = 0;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), tmp = new THREE.Vector3();
  R.fists.forEach((f) => { f.cool = new Map(); f.slamT = 0; });

  const ring = new THREE.Group();
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(7, 0.45, 4, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc857, fog: false })),
    new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 40, 24, 1, true).translate(0, 20, 0), new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, fog: false })));
  ring.visible = false; scene.add(ring);

  const alive = (k) => k.alive && k.state !== 'dead';
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const lockedStage = (i) => i > save.unlocked && !(STAGES[i].endless && save.unlocked >= 3);
  function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* 保存なし */ } }

  // ステージから使う道具
  const G = {
    get stats() { return S.stats; },
    say(text, dur = 0) { if (titleT > 0) { pendingSay = [text, dur]; return; } S.objective = text; banner = text; bannerT = dur || 1e9; drawBanner(R.cockpit.screens.banner, banner); },
    goal(x, z) { goal = { x, z }; ring.position.set(x, 0.3, z); ring.visible = true; },
    reached() { if (goal && flat(R.pos, goal) < 8) { goal = null; ring.visible = false; sfx.wave(); return true; } return false; },
    at: (type, x, z, yaw = 0, y = 0) => K.spawn(type, x, z, { yaw, y }),
    spawn(type, side, off = 0) {
      let x = off, z = off;
      if (side === 'N') z = type === 'dosun' ? SEA_Z - 30 : SEA_Z - 22;
      else if (side === 'S') z = 172;
      else x = side === 'E' ? 172 : -172;
      if (side === 'N' || side === 'S') x = off;
      return K.spawn(type, x, z, { y: type === 'bird' ? 30 : 0, yaw: Math.atan2(-x, -z) });
    },
    turret(x, z) { const t = K.spawn('turret', x, z, { yaw: Math.PI * 0 }); t.active = true; t.cool = 2; },
    clearTurret() { K.list.filter((k) => k.type === 'turret').forEach((k) => { fx.debris(k.ws[0].c, [0x6a7080, 0xe4572e], 14, 10, 1); K.remove(k); }); },
    count: (type) => K.list.filter((k) => alive(k) && k.type === type).length,
    hostiles: () => K.list.filter((k) => alive(k) && ENEMY.has(k.type)).length,
    sleep: (sec) => { const end = time + sec; return () => time >= end; },
    heal: (n) => { R.hp = Math.min(100, R.hp + n); },
  };

  function advance() {
    const r = script.next();
    if (r.done) finish(true); else waitFn = r.value;
  }
  function start(i) {
    const st = STAGES[i];
    Object.assign(S, { index: i, stage: st, mode: 'play', score: 0, combo: 0, comboT: 9, stats: { kills: 0, blocks: 0 }, warned: false, won: false, record: false });
    K.clear(); fx.clear(); city.reset(); city.setTime(st.time);
    R.reset(0, 6, 0); R.locked = false;
    goal = null; ring.visible = false; time = 0; quitT = 0;
    titleT = 0; G.say(`ステージ ${i + 1}「${st.name}」出撃！`, 2.6); titleT = 2.6; pendingSay = null;
    setMusic(st.music); sfx.wave();
    script = st.script(G); waitFn = null; advance();
  }
  function menu() {
    S.mode = 'menu'; K.clear(); fx.clear(); city.reset(); city.setTime('dusk');
    R.reset(0, 6, 0); R.locked = false; goal = null; ring.visible = false; setMusic(0);
    titleT = 0; G.say('ステージを選んで「出撃」', 0);
  }
  function finish(won, reason = '') {
    if (S.mode === 'result') return;
    S.mode = 'result'; S.won = won; S.reason = reason; S.endless = !!S.stage.endless;
    if (won) S.score += 2000 + Math.round(S.city * 30) + Math.round(R.hp * 10);
    S.record = S.score > (save.best[S.index] || 0);
    if (S.record) save.best[S.index] = S.score;
    if (won && !S.stage.endless) save.unlocked = Math.max(save.unlocked, Math.min(STAGES.length - 1, S.index + 1));
    store(); setMusic(0); (won ? sfx.win : sfx.lose)();
    R.locked = true; R.fists.forEach((f) => { if (f.held) { f.held.held = null; f.held = null; } });
    titleT = 0; G.say(won ? 'ステージクリア！' : reason, 0);
  }
  function down(reason) { S.mode = 'down'; downT = 0; R.locked = true; sfx.alarm(); S.downReason = reason; }

  // ボタン（4つ）
  function buttons() {
    if (S.mode === 'menu') return [{ text: '◀', color: 0x5f7ea8 }, { text: '出撃', color: 0xe4572e, enabled: !lockedStage(S.index) }, { text: '▶', color: 0x5f7ea8 }, null];
    if (S.mode === 'result') {
      const next = S.won && S.index + 1 < STAGES.length && !lockedStage(S.index + 1);
      return [{ text: 'もう一度', color: 0xe4572e }, { text: '次へ', color: 0x3f9e8e, enabled: next }, { text: 'メニュー', color: 0x5f7ea8 }, null];
    }
    return [null, null, null, { text: quitT > 0 ? 'もう一回' : 'やめる', color: 0x8a5060 }];
  }
  function press(i) {
    sfx.click();
    if (S.mode === 'menu') {
      if (i === 0) S.index = (S.index + STAGES.length - 1) % STAGES.length;
      if (i === 2) S.index = (S.index + 1) % STAGES.length;
      if (i === 1 && !lockedStage(S.index)) start(S.index);
      S.stage = STAGES[S.index];
    } else if (S.mode === 'result') {
      if (i === 0) start(S.index);
      if (i === 1 && S.won && S.index + 1 < STAGES.length) start(S.index + 1);
      if (i === 2) menu();
    } else if (i === 3) {
      if (quitT > 0) menu(); else { quitT = 2; G.say('もう一回押すと、メニューにもどる', 2); }
    }
    drawT = 1;
  }

  // ---- 当たり判定 ----
  function attack(k, dmg, from) {
    if (S.mode !== 'play') return 'hit';
    R.forward(v); w.copy(from).sub(R.pos).setY(0).normalize();
    if (R.guard && v.dot(w) > 0.26) {
      S.stats.blocks++;
      R.shield.getWorldPosition(tmp);
      sfx.guard(tmp); fx.sparks(tmp, 16, 16, 0x9ff6ff); pulse(0, 0.6, 60); pulse(1, 0.6, 60);
      return 'blocked';
    }
    R.hit(dmg, from);
    pulse(0, 1, 180); pulse(1, 1, 180);
    fx.sparks(R.cockpit.sparkPoint(tmp), 10, 3, 0xffd36a);
    return 'hit';
  }
  function onKill(k, how) {
    if (S.mode !== 'play' || !k.score) return;
    S.combo = S.comboT < 4 ? S.combo + 1 : 1; S.comboT = 0;
    const pts = k.score * Math.min(5, S.combo) + (how === 'throw' ? 300 : how === 'stomp' ? 150 : 0);
    S.score += pts; S.stats.kills++;
    const p = k.ws[0].c;
    fx.pop(p.clone().setY(p.y + k.ws[0].r + 1), how === 'throw' ? `ナイス! +${pts}` : `+${pts}`, S.combo > 2 ? '#ffc857' : '#f3e3c8', flat(p, R.pos));
  }
  function impact(p, power, res, i) {
    if (res.blocked) { sfx.guard(p); fx.sparks(p, 8, 10, 0xc8d0e0); pulse(i, 0.4, 30); return; }
    sfx.punch(p, 0.6 + power * 0.6); fx.sparks(p, 10 + Math.round(power * 12), 18); fx.dust(p, 2, 2, 4, 0xfff1c8);
    pulse(i, 0.8 + power * 0.2, 50 + power * 50);
    slow = 0.05 + power * 0.06;
    if (res.dmg && S.mode === 'play') S.score += Math.round(res.dmg * 20);
    if (res.chance && res.dmg) fx.pop(p, `チャンス ${Math.round(res.dmg * 10)}`, '#ff8a5c', flat(p, R.pos));
  }
  function throwIt(f) {
    const k = f.held; f.held = null; k.held = null;
    v.copy(f.worldVel).multiplyScalar(1.15);
    if (v.length() > 45) v.setLength(45);
    const len = v.length();
    if (len > 8) {
      let best = null, ba = 0.55;
      for (const o of K.list) {
        if (o === k || !alive(o) || o.held || !(ENEMY.has(o.type) || o.type === 'dummy') || o.type === 'crab') continue;
        w.copy(o.ws[0].c).sub(k.p); const a = w.angleTo(v);
        if (a < ba) { ba = a; best = o; }
      }
      if (best) { w.copy(best.ws[0].c).sub(k.p); const t = w.length() / len; w.y += 11 * t * t; v.lerp(w.normalize().multiplyScalar(len), 0.7); }
    }
    k.fly = { v: v.clone() };
  }
  function fists() {
    R.fists.forEach((f, i) => {
      if (f.grip && !f.wasGrip && !f.held) {
        let best = null, bd = 2.6;
        for (const k of K.list) {
          if (!alive(k) || !k.grab || k.held) continue;
          const d = k.ws[0].c.distanceTo(f.world) - k.ws[0].r;
          if (d < bd) { bd = d; best = k; }
        }
        if (best) { f.held = best; best.held = f; best.fly = null; sfx.grab(f.world); pulse(i, 0.7, 60); }
      }
      if (f.held && (!f.grip || !f.held.alive)) { if (f.held.alive) throwIt(f); else f.held = null; }
      f.wasGrip = f.grip;
      if (f.speed < 9 || f.held || R.guardK > 0.2) return;
      const power = Math.min(1, (f.speed - 9) / 24);
      for (const k of K.list) {
        if (!alive(k) || k.held || k.fly) continue;
        for (const ws of k.ws) {
          w.copy(ws.c).sub(f.world);
          if (w.length() > ws.r + 2.3 || f.worldVel.dot(w) <= 0) continue;
          if (time - (f.cool.get(k) ?? -9) < 0.35) break;
          f.cool.set(k, time);
          impact(tmp.copy(ws.c).lerp(f.world, 0.5), power, K.hit(k, ws, 1 + power * 2, v.copy(f.worldVel).setY(0).multiplyScalar(0.03), 'punch'), i);
          break;
        }
      }
      if (S.mode !== 'play') return;
      for (const b of city.touching(f.world, 1.5)) {
        if (time - (f.cool.get(b) ?? -9) < 0.4) continue;
        f.cool.set(b, time);
        city.damage(b, (f.speed - 9) * 0.4, f.world); sfx.punch(f.world, 0.5); pulse(i, 0.5, 40);
        fx.debris(f.world, [b.color], 6, 8, 0.8);
        if (!S.warned) { S.warned = true; G.say('ビルをなぐると町がこわれる。気をつけて！', 3); }
      }
    });
  }
  function raySphere(o, d, c, r) {
    const mx = o.x - c.x, my = o.y - c.y, mz = o.z - c.z, b = mx * d.x + my * d.y + mz * d.z, cc = mx * mx + my * my + mz * mz - r * r;
    if (cc > 0 && b > 0) return null;
    const disc = b * b - cc; if (disc < 0) return null;
    return Math.max(0, -b - Math.sqrt(disc));
  }
  function rayCity(o, d, far) {
    let best = far;
    for (const b of city.buildings) {
      if (!b.alive) continue;
      let t0 = 0, t1 = best;
      for (const [p, dd, lo, hi] of [[o.x, d.x, b.x - b.w / 2, b.x + b.w / 2], [o.y, d.y, 0, b.h], [o.z, d.z, b.z - b.d / 2, b.z + b.d / 2]]) {
        if (Math.abs(dd) < 1e-6) { if (p < lo || p > hi) { t0 = 1; t1 = 0; } continue; }
        let a = (lo - p) / dd, c = (hi - p) / dd; if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c);
      }
      if (t0 <= t1 && t0 < best) best = t0;
    }
    return best;
  }
  function fire(from, dir, big, f) {
    dir.normalize();
    let best = null, bws = null, bt = 240;
    for (const k of K.list) {
      if (!alive(k) || k.held) continue;
      for (const ws of k.ws) { const t = raySphere(from, dir, ws.c, ws.r + (big ? 2.2 : 0.5)); if (t !== null && t < bt) { bt = t; best = k; bws = ws; } }
    }
    if (!best && !big) {   // 小さいビームは少しだけねらいを助ける
      let ba = 0.09;
      for (const k of K.list) {
        if (!alive(k) || k.held || k.type === 'turret') continue;
        w.copy(k.ws[0].c).sub(from);
        const a = w.angleTo(dir);
        if (a < ba && w.length() < 200) { ba = a; best = k; bws = k.ws[0]; bt = w.length() - bws.r * 0.5; }
      }
      if (best) dir.copy(w.copy(bws.c).sub(from).normalize());
    }
    const tc = rayCity(from, dir, bt); if (tc < bt) { bt = tc; best = null; }
    if (dir.y < 0) { const tg = -from.y / dir.y; if (tg < bt) { bt = tg; best = null; } }
    const end = from.clone().addScaledVector(dir, bt), i = R.fists.indexOf(f);
    fx.beam(from, end, big ? 1.3 : 0.32, big ? 0xbff8ff : 0x76f0ff, big ? 0.45 : 0.14);
    (big ? sfx.beam : sfx.shot)(from); pulse(i, big ? 1 : 0.35, big ? 140 : 25);
    fx.sparks(end, big ? 26 : 6, big ? 20 : 8, 0x9ff6ff);
    if (best) { const r = K.hit(best, bws, big ? 7 : 1, null, big ? 'beam' : 'shot'); if (r.blocked) sfx.guard(end); }
    if (big) {
      fx.ring(end, 7, 0x9ff6ff, 0.4); fx.dust(end, 5, 3, 6);
      for (const k of [...K.list]) if (k !== best && alive(k) && k.ws[0].c.distanceTo(end) < 8 + k.ws[0].r) K.hit(k, k.ws[0], 2, null, 'beam');
    }
  }
  R.onFire = fire;
  R.onSlam = (p, speed, f) => {
    if (time - f.slamT < 0.4) return;
    f.slamT = time;
    if (speed < 13) { fx.dust(p, 3, 2, 3); sfx.step(p); return; }
    fx.ring(p, 11, 0xfff1c8, 0.5); fx.dust(p, 12, 3.5, 12); sfx.slam(p); pulse(0, 1, 120); pulse(1, 1, 120);
    for (const k of [...K.list]) if (alive(k) && !k.held && flat(k.p, p) < 11 && k.p.y < 5 && (k.type === 'crab' || k.type === 'dummy' || k.state === 'fall')) K.hit(k, k.ws[0], 3, null, 'slam');
  };
  R.onStep = (foot, amp) => {
    fx.dust(foot, 4, 2.6, 5); pulse(0, 0.25 * amp, 40); pulse(1, 0.25 * amp, 40);
    for (const k of [...K.list]) if (alive(k) && (k.type === 'crab' || k.type === 'dummy') && !k.held && !k.fly && flat(k.p, foot) < 3.8) K.hit(k, k.ws[0], 3, null, 'stomp');
  };
  city.onEvent = (type, b, p) => {
    if (type === 'collapse') { fx.dust(v.set(b.x, 2, b.z), 14, 5, b.w); fx.debris(v.set(b.x, b.h * 0.6, b.z), [b.color, 0x6a6470], 18, 9, 1.4); sfx.crumble(v); }
  };
  const ctx = {
    robot: R, eye: new THREE.Vector3(), attack, onKill, say: (t, d) => { if (S.mode === 'play') G.say(t, d); },
    onOrbBlocked(p) { S.stats.blocks++; sfx.guard(p); },
    onThrowHit(k, o, ws) {
      const r = K.hit(o, ws, 5, k.fly.v.clone().setY(0).multiplyScalar(0.05), 'throw');
      sfx.punch(ws.c, 1.2); fx.sparks(ws.c, 16, 18); slow = 0.1;
      if (o.type === 'dosun' && !r.killed && o.state !== 'stun' && o.state !== 'dead') o.stagger += 3;
      K.kill(k, 'throw');
    },
    onThrowGround(k, b) {
      const p = k.p.clone(); p.y = Math.max(p.y, 1);
      if (b) city.damage(b, 6, p);
      K.kill(k, 'throw');
      fx.dust(p, 6, 3, 6); fx.ring(p.setY(0.5), 6, 0xfff1c8, 0.35);
      for (const o of [...K.list]) if (alive(o) && !o.held && o !== k && (o.type === 'crab' || o.type === 'dummy') && flat(o.p, p) < 6) K.hit(o, o.ws[0], 3, null, 'throw');
    },
  };

  function update(dt) {
    time += dt;
    slow = Math.max(0, slow - dt);
    const kdt = slow > 0 ? dt * 0.12 : dt;
    titleT = Math.max(0, titleT - dt);
    if (titleT === 0 && pendingSay) { const [t, d] = pendingSay; pendingSay = null; G.say(t, d); }
    quitT = Math.max(0, quitT - dt);
    S.comboT += dt;
    ctx.eye.set(R.pos.x, R.eye.position.y, R.pos.z);
    if (S.mode !== 'result') fists();
    if (S.mode === 'play' || S.mode === 'menu' || S.mode === 'down') K.update(kdt, ctx);
    fx.update(kdt); city.update(dt);
    if (S.mode === 'play') {
      S.city = Math.max(0, 100 - city.loss * 7);
      if (R.hp <= 0) down('機体が動かなくなった');
      else if (S.city <= 0) finish(false, '町が守れなかった');
      else if (waitFn && waitFn()) advance();
    } else if (S.mode === 'down') {
      downT += dt;
      if (Math.random() < dt * 12) fx.sparks(R.cockpit.sparkPoint(tmp), 6, 3, 0xffd36a);
      if (downT > 2.6) finish(false, S.downReason);
    }
    if (bannerT < 1e8) { bannerT -= dt; if (bannerT <= 0) { banner = ''; bannerT = 1e9; drawBanner(R.cockpit.screens.banner, ''); } }
    R.cockpit.screens.banner.mesh.visible = !!banner;
    S.hp = R.hp; S.energy = R.energy; S.guard = R.guard; S.left = G.hostiles();
    if (S.comboT > 4) S.combo = 0;
    R.cockpit.setButtons(buttons());
    drawT += dt;
    if (drawT > 0.12) {
      drawT = 0;
      const sc = R.cockpit.screens;
      drawMain(sc.main, S); drawSide(sc.side, S); drawRadar(sc.radar, R, K.list, goal);
    }
  }
  menu();
  return { S, G, update, press, start, menu, finish, ctx };
}
