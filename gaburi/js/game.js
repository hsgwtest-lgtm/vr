// 進行。船の下 → 海の底 → 停電 → 綱 → 海面、そして最後のひと跳び
import * as THREE from 'three';
import { LINES } from './lines.js';
import { sfx, speak, setMood } from './sound.js';
const V3 = THREE.Vector3, R = Math.random, PI = Math.PI, KEY = 'gaburi-v1', BOTTOM = -57, STARTS = [0, BOTTOM, -38, -19], CAPS = [0, -39, -20, -5.2];
export const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }; const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...o })); } catch { /* 保存できない端末 */ } };
export function buildGame(W) {
  const { S, cage, hunt: H, beast: B, life, fx, gear, view, hud } = W, a = new V3(); let co = null, wait = null, act = 0, results = [], lowSaid = false, stopSaid = 0;
  const say = (id) => { S.line = id; S.lineT = 3.2 + LINES[id].length * 0.09; speak(id); };
  const sec = (s) => { let t = s; return (dt) => (t -= dt) <= 0; }, until = (f, max = 1e9) => { let t = max; return (dt) => f() || (t -= dt) <= 0; }, ended = (max = 24) => { H.res = ''; return until(() => H.res !== '', max); }, away = () => until(() => H.mode === 'gone' || H.near > 32, 9);
  const side = () => (R() < 0.5 ? -1 : 1);
  function* attack(az, el, o) { S.sonar = true; H.charge(az, el, o); yield ended(); const r = H.res; if (r === 'repel') { S.score += 300; hud.pop('撃退！'); } if (r === 'decoy') { S.score += 200; } if (r === 'free') S.score += 100; results.push(r); yield away(); return r; }
  const winchOn = () => until(() => cage.on);
  function* act1() {
    S.quiet = true; yield sec(1.2); say('a1'); yield sec(7); say('a2'); yield sec(6.5); say('a3'); S.leverHint = true; yield winchOn(); S.leverHint = false; S.quiet = false; yield sec(5);
    const s = life.sharks[0]; W.face(a); s.path = (q, dt) => { q.dir.set(-a2.x, 0.05, -a2.z); q.p.addScaledVector(q.dir, dt * 1.9); }; const f = a.clone(), a2 = new V3(-f.z, 0, f.x).multiplyScalar(-1); s.dir = new V3(); s.p.copy(cage.center).addScaledVector(f, 7.2).addScaledVector(a2, 6.5); s.p.y += 0.2; s.on = true; yield sec(1.9); H.ambush(s); yield until(() => !s.on, 6); s.path = null; life.sharks[1].on = false; yield sec(1.6); say('a4'); yield away(); setMood(1); yield sec(1.2);
    S.sonar = true; H.circle(19, 9, 1, side()); yield sec(3.5); say('a5'); yield until(() => H.mode === 'gone', 17); yield sec(0.8); say('a6'); yield sec(2.4); let r = yield* attack(W.yaw(), 0, { speed: 9 }); say(r === 'repel' ? 'hit1' : 'next1'); yield sec(3); if (r === 'repel') { say('next1'); yield sec(2.8); }
    r = yield* attack(W.yaw() + 1.5 * side(), 0.05, { speed: 10 }); yield sec(1.5); say('near'); yield sec(2); H.pass(W.yaw() + 0.5 * side(), side(), 5.5); yield until(() => H.mode === 'gone', 24); yield* more(-39, 11);
  }
  /* 深さが次の章に届くまで、攻撃をつづける */
  function* more(y, sp) { while (cage.y < y - 0.3) { yield sec(1 + R() * 2.5); if (cage.y > y - 4) { yield until(() => cage.y >= y - 0.3 || !cage.on, 8); if (cage.y >= y - 0.3) return; } yield* attack(R() * PI * 2, (R() - 0.6) * 1.0, { speed: sp }); } }
  function* act2() {
    yield sec(1); S.quiet = true; cage.lampTo = 0; cage.pop(); sfx.down(); W.dim(0.30); setMood(2); S.sonar = false; H.gone(); yield sec(3.2); say('b1'); S.leverHint = true; H.stare(0); H.lit = 0; const light = () => { S.leverHint = false; S.quiet = false; S.score += 100; cage.lampTo = 1; W.dim(1); sfx.up(); }; let t0 = 0; yield until(() => cage.on || (t0 += S.dt) > 2.5 && H.lit > 0.5); if (cage.on) { light(); yield sec(0.75); } H.lunge(); say('b2'); setMood(1); H.res = ''; yield until(() => H.res !== '', 14); if (S.quiet) { S.leverHint = true; yield sec(1); if (!cage.on) say('b1'); yield winchOn(); light(); } if (H.res === 'repel') { S.score += 300; hud.pop('撃退！'); } yield away();
    yield sec(2); say('flare'); S.rackHint = true; yield sec(4.5); let r = yield* attack(W.yaw() + 0.7 * side(), 0, { speed: 9.5 }); S.rackHint = false; if (r === 'decoy') say('ate'); yield sec(2.5); say('b3'); yield* attack(0, -1.35, { speed: 10 }); yield sec(2); say('b5'); yield sec(2.5); say('b4'); yield* attack(W.yaw() + PI, 0, { speed: 11 }); yield* more(-20, 12);
  }
  function* act3() {
    yield sec(1.5); say('c1'); yield* attack(W.yaw() + 0.3 * side(), 0, { speed: 13, long: 1 }); yield sec(0.6); if (cage.dents) say('c2'); yield sec(2.6); say('c3'); const y0 = W.yaw(); yield* attack(y0 + 1.2, -0.3, { speed: 13 }); yield* attack(y0 - 1.2, 0, { speed: 13 }); H.pass(W.yaw() + 0.4, side(), 8); yield until(() => H.mode === 'gone', 18); yield* attack(W.yaw() + PI, -0.5, { speed: 14 }); yield* more(-6, 13); say('c4'); yield sec(1);
  }
  function* act4() {
    S.cap = 3.4; cage.on = true; S.rise = 0.9; H.gone(); S.sonar = false; setMood(0); yield until(() => cage.y > -1.75, 20); yield until(() => cage.y > 0.4, 20); S.checkpoint = 4; save({ act: 4 }); yield sec(1.2); say('d1'); yield until(() => cage.y > 3.2, 14); yield sec(0.8); say('d2'); yield sec(4.2); setMood(-1); yield sec(1.4); sfx.rumble(a.set(0.6, -3, -11)); say('d3'); cage.hit(a.set(0, 0, 1), 0.4); fx.spray(a.set(0.6, 0, -11), 24, 2.4, 2.4); yield sec(1.6); setMood(3); fx.spray(a.set(0.6, 0, -11), 40, 3.5, 2.6); H.onEnd = null; H.breach(); H.res = ''; yield until(() => H.res !== '', 14); if (H.res !== 'win') return; H.slowTo = 0.6; S.score += 1000; S.mode = 'win'; hud.pop('撃退！'); yield sec(1.6); H.slowTo = 1; setMood(-1); yield sec(1.3); say('win'); yield sec(3); finish();
  }
  const ACTS = [null, act1, act2, act3, act4];
  function begin(n) {
    act = n; S.act = n; S.mode = 'play'; S.checkpoint = n; if (n < 4) save({ act: n }); S.hp = Math.min(S.hpMax, Math.max(S.hp, 3)); gear.refill(); S.rise = 0.30; S.leverHint = S.rackHint = S.quiet = false; H.clear(); H.tempo = S.hard ? 1.22 : 1; cage.lampTo = 1; W.dim(1); S.alarm = false; lowSaid = false; stopSaid = 0; S.cap = CAPS[n] || 3.4; if (n === 1) { cage.on = false; life.reset(cage.y); life.sharks.forEach((s) => { s.on = true; s.path = null; }); setMood(0); } else { life.sharks.forEach((s) => { s.on = false; }); setMood(n === 4 ? 0 : 1); } co = ACTS[n](); wait = null; }
  function next() { if (act < 4) begin(act + 1); }
  function start(n) { hud.board(''); S.score = 0; S.time = 0; S.deaths = 0; S.hp = S.hpMax = S.hard ? 5 : 7; gear.shots = gear.hits = 0; results = []; warp(n); }
  /* 暗転して、その章の深さへ */
  function warp(n) { S.mode = 'warp'; view.fade(1, 0.5); co = (function* () { yield sec(0.7); cage.reset(); gear.reset(); fx.clear(); S.hp = S.hpMax; cage.y = n === 4 ? -5 : STARTS[n]; cage.vy = 0; cage.on = n > 1; cage.angle = cage.on ? 0.62 : -0.62; begin(n); view.fade(0, 1.4); })(); wait = null; }
  H.onBite = (k) => { S.hp -= k; W.shock(k > 50 ? 1 : 0.7); if (cage.on && k < 50 && act < 4 && H.long === 0 && R() < 0.75) { cage.pop(); stopSaid = 0; } if (S.hp <= 0) die(); else if (S.hp <= 2 && !lowSaid) { lowSaid = true; say('low'); } else if (act === 1 && results.length === 0) say('miss1'); S.alarm = S.hp <= 2; };
  function die() { S.mode = 'dead'; S.deaths++; S.alarm = false; S.leverHint = S.rackHint = false; H.slowTo = 1; H.slow = 1; H.swallow(W.eyeW); sfx.swallow(); setMood(-1); co = (function* () { yield sec(0.5); view.fade(1, 0.16); yield sec(1.0); speak('dead'); yield sec(1.0); H.clear(); S.canGo = true; hud.board('dead'); })(); wait = null; }
  function finish() { S.mode = 'clear'; const acc = gear.shots ? Math.round(gear.hits / gear.shots * 100) : 0; S.score += S.hp * 200 + Math.max(0, 2000 - S.deaths * 500); const rank = S.deaths === 0 && S.hp >= S.hpMax - 2 ? 'S' : S.deaths === 0 ? 'A' : S.deaths < 3 ? 'B' : 'C', o = load(), best = !(o.best >= S.score); save({ act: 0, best: Math.max(o.best || 0, S.score), clear: true }); S.result = { acc, rank, best, time: S.time }; S.canGo = false; hud.board('clear'); co = (function* () { yield sec(2); S.canGo = true; })(); wait = null; }
  function title() { S.mode = 'title'; act = 0; S.act = 0; co = null; wait = null; H.clear(); gear.reset(); fx.clear(); cage.reset(); cage.y = 0.9; cage.on = false; cage.lampTo = 1; W.dim(1); S.line = ''; S.leverHint = true; S.rackHint = false; S.alarm = false; S.sonar = false; S.canGo = false; S.hp = S.hpMax = S.hard ? 5 : 7; life.sharks.forEach((s) => { s.on = false; }); const o = load(); S.saved = o.act > 1 ? o.act : 0; setMood(0); view.fade(0, 1); hud.board('title'); }
  cage.onLever = () => { sfx.lever(cage.knob(a)); W.pulse(1, 0.8, 90); W.pulse(0, 0.8, 90); if (S.mode !== 'title') return; S.leverHint = false; S.mode = 'dive'; hud.board(''); say('dive'); const n = S.saved || 1; co = (function* () { yield sec(0.5); while (cage.y > -4.2) { cage.y -= S.dt * Math.min(1.5, 0.4 + (0.9 - cage.y) * 0.5); yield null; } start(n); })(); wait = null; };
  return { title, die, begin, start, hello() { if (S.mode === 'title') say('t0'); },
    /* 引き金：もう一度・船へ戻る */
    go() { if (!S.canGo) return false; S.canGo = false; hud.board(''); if (S.mode === 'dead') { const n = S.checkpoint; warp(n); speak('back'); } else { view.fade(1, 0.6); S.mode = 'warp'; co = (function* () { yield sec(0.8); title(); })(); wait = null; } return true; },
    buoy() { if (S.mode !== 'title') return; S.pick = ((S.pick || 0) + 1) % (S.saved ? 3 : 2); S.hard = S.pick === 1; if (S.pick === 2) { S.saved = 0; } S.hp = S.hpMax = S.hard ? 5 : 7; sfx.ding(); hud.board('title'); },
    update(dt) {
      S.dt = dt; S.lineT -= dt; if (S.lineT < 0) S.line = ''; if (S.mode === 'play') { S.time += dt; const sp = cage.on ? S.rise * (H.mode === 'bite' ? 0 : 1) : 0; cage.vy += (sp - cage.vy) * Math.min(1, dt * 2); cage.y = Math.min(S.cap, cage.y + cage.vy * dt); if (!cage.on && act > 0 && act < 4 && !S.leverHint && !S.quiet) { stopSaid += dt; if (stopSaid > 1.2 && H.mode !== 'bite') { S.leverHint = true; S.fixing = true; say('stop'); } } if (S.fixing && cage.on) { S.fixing = false; S.leverHint = false; stopSaid = 0; } }
      H.slow += ((H.slowTo ?? 1) - H.slow) * Math.min(1, dt * 7); for (let g = 0; g < 4 && co; g++) { if (wait && !wait(dt)) break; const was = co, r = co.next(); wait = r.value || null; if (co !== was) { wait = null; continue; } if (r.done) { co = null; if (S.mode === 'play') next(); break; } if (!r.value) break; } },
  };
}
