// 進行：出撃広場 → 操縦席 → 戦果報告。せりふ、点数、星、怪獣の出し方
import * as THREE from 'three';
import { STAGES } from './stages.js';
import { LINES } from './lines.js';
import { drawMission, missionKey } from './ui.js';
import { sfx, setMusic, speak, speaking, hush } from './sound.js';
import { setSky } from './shade.js';
import { hostile } from './combat.js';
import { STAND } from './base.js';
import { SEA_Z, SEA_Y, ground } from './city.js';

const SAVE = 'zushin-save', LOSS = 5, BOSS = new Set(['dosun', 'nushi']);
const load = () => { const s = { unlocked: 0, best: {}, stars: {}, got: {}, wave: 0 }; try { Object.assign(s, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch { /* 保存なしで続ける */ } return s; };
export const newState = () => { const save = load(), i = Math.min(save.unlocked, STAGES.length - 2); return { mode: 'boot', save, index: i, count: STAGES.length, stage: STAGES[i], locked: false, score: 0, hp: 100, energy: 100, city: 100, combo: 0, comboT: 9, stats: {}, most: 1, wave: 0, left: 0, line: '', pict: '', now: null, of: 0, foe: null, stars: 0, got: 0, won: false, next: false, record: false, reason: '', hello: false }; };
const bits = (n) => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);

export function buildGame(W) {
  const { R, K, city, town, air, fx, cockpit, combat, base, S, pulse, view } = W, v = new THREE.Vector3();
  let script = null, wait = null, time = 0, pending = [], timers = [], goal = null, lastTell = -9, tipAt = {}, drawT = 0, skyT = null, hornT = 0, playT = 0, first = {}, fireT = 0;
  const later = (sec, f) => timers.push({ t: sec, f }), locked = (i) => i > S.save.unlocked && !(STAGES[i].endless && S.save.unlocked >= 3), store = () => { try { localStorage.setItem(SAVE, JSON.stringify(S.save)); } catch { /* 保存できない端末 */ } };
  const alive = (type) => K.list.filter((k) => k.alive && k.type === type && k.state !== 'down' && k.state !== 'flee').length, waiting = (type) => pending.filter((p) => !type || p.type === type).length, foes = () => K.list.filter(hostile).length;

  /* ---- 隊長のせりふ。大事な指示（tell）は必ず言い、ひとこと（tip）は手がすいているときだけ ---- */
  /* ゴーグルの中では吹き出し、画面では上の帯に出す */
  function talk(text, dur) { S.bub = text; S.bubT = dur; if (W.inXR()) cockpit.say(text, dur); else cockpit.cheer(); }
  function tell(id, pict, now, of) { S.line = id; if (pict) S.pict = pict; S.now = now || null; S.of = of || 0; lastTell = time; if (S.mode === 'play') talk(LINES[id], 2.4 + LINES[id].length * 0.09); speak(id); }
  function tip(id, gap = 15) { if (S.mode !== 'play' || time - lastTell < 3.2 || speaking() || time - (tipAt[id] ?? -99) < gap) return false; tipAt[id] = time; talk(LINES[id], 1.6 + LINES[id].length * 0.07); speak(id); return true; }
  Object.assign(W, { tip, tell });
  W.felled = (k) => { S.score += k.score; fx.score(v.copy(k.p).setY(12), k.score, 1); };
  W.crystal = (n) => { R.hp = Math.min(100, R.hp + 8); sfx.heal(); if (n < 4 && !first.now) { first.now = 1; tip('now', 5); } else if (n >= 4) later(0.4, () => tell('s4', 'guard')); };
  W.nushi = (why, k) => { if (k.phase === 2 && why !== 'core') { if (!first.core) { first.core = 1; tell('s5', 'core'); } else tip('now', 5); } };

  /* ---- ステージの台本から使う道具 ---- */
  const G = {
    get stats() { return S.stats; }, get pos() { return R.pos; }, tell, tip: (id) => { lastTell = -9; tip(id, 0); }, music: setMusic, heal: (n) => { R.hp = Math.min(100, R.hp + n); sfx.heal(); }, repair(n) { for (const b of city.repair(n / LOSS)) { v.set(b.x, 3, b.z); fx.puff(v, 6, 4); fx.puff(v.setY(b.h), 4, 3); } }, most: (n) => { S.most = n; }, waveNo: (n) => { S.wave = n; },
    goal(x, z) { goal = { x, z }; fx.goal(goal); }, reached() { if (!goal || Math.hypot(R.pos.x - goal.x, R.pos.z - goal.z) > 7) return false; goal = null; fx.goal(null); sfx.ding(3); return true; },
    facing(x, z, tol) { R.forward(v); const a = Math.atan2(x - R.pos.x, z - R.pos.z) - Math.atan2(v.x, v.z); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < tol; }, ahead(d, side = 0) { R.forward(v); return { x: R.pos.x + v.x * d - v.z * side, z: R.pos.z + v.z * d + v.x * side }; }, holding: () => R.fists.some((f) => f.held),
    at: (type, x, z, yaw = 0, y) => { const k = K.spawn(type, x, z, { yaw, y }); if (type === 'target' || type === 'dummy') { fx.dust(k.p, 6, 2, 5); sfx.dig(k.p); } if (type === 'balloon') sfx.pop(k.p); return k; },
    wave(L, gap) { L.forEach(([type, side, off], i) => pending.push({ type, side, off, at: time + i * gap })); }, count: (type) => alive(type) + waiting(type), hostiles: () => foes() + waiting(), cleared: () => !pending.length && foes() === 0, broken: () => K.list.find((k) => k.type === 'nushi')?.broken ?? 4,
    turret(x, z) { const t = K.spawn('turret', x, z, { yaw: 0 }); t.active = true; t.cool = 3.4; fx.dust(t.p, 9, 2.6, 6); sfx.dig(t.p); }, clearTurret() { for (const k of K.list.filter((o) => o.type === 'turret')) { fx.debris(k.mid, k.colors, 16, 11, 0.8); fx.puff(k.mid, 5); sfx.pop(k.mid); K.remove(k); } K.orbs.length = 0; },
    sleep: (sec) => { const end = time + sec; return () => time >= end; }, sweep() { for (const k of [...K.list]) if (hostile(k)) { fx.puff(k.mid, 5); fx.debris(k.mid, k.colors, 10, 9, 0.6); K.remove(k); } }, sky(to, sec) { skyT = { a: S.sky, b: to, k: 0, d: sec, r: 0 }; S.sky = to; },
  };
  function spawn({ type, side, off }) {
    const far = type === 'bird' ? 62 : type === 'dosun' ? 30 : 6, E = 205, road = (a) => Math.max(-140, Math.min(140, Math.round((a - 20) / 40) * 40 + 20)); let x = off, z = off;
    if (side === 'N') z = SEA_Z - far; else if (type === 'bird') { if (side === 'S') z = E; else x = side === 'E' ? E : -E; }
    /* 陸から出るカニは、ロボから70mくらいの交差点の地面をやぶって出てくる（遠くまで歩かせない）*/
    else { const s = side === 'E' || side === 'S' ? 1 : -1; if (side === 'S') { z = road(R.pos.z + 72); x = road(R.pos.x + off * 0.6); } else { x = road(R.pos.x + s * 72); if (Math.abs(x - R.pos.x) < 45) x = road(R.pos.x - s * 72); z = road(R.pos.z + off * 0.6); } x += (Math.random() - 0.5) * 9; z += (Math.random() - 0.5) * 9; }
    const k = K.spawn(type, x, z, { yaw: Math.atan2(-x, -z) }); if (BOSS.has(type)) { town.evacuate(true); sfx.alarm(); } return k;
  }
  function step() { const r = script.next(); if (r.done) finish(true); else wait = r.value; }
  const sky = (n) => { S.sky = n; skyT = null; setSky(n); city.dirty = true; };

  /* ---- 場面の切りかえ ---- */
  function clear() { timers = []; pending = []; script = wait = null; goal = null; combat.clear(); K.clear(); fx.clear(); cockpit.say(''); cockpit.setAlarm(false); cockpit.foeName(''); S.foe = null; hush(); }
  function plaza(kind) {
    clear(); S.mode = kind; S.locked = locked(S.index); city.reset(); town.evacuate(false); sky('hero'); R.reset(STAND.x, STAND.z, Math.PI); R.locked = true; R.inside = false; town.crowd('stage', R); setMusic(0); base.show(kind); view.plaza();
  }
  function menu(back) { S.won = false; plaza('menu'); view.fade(0, 0.7); later(0.7, () => { speak(!S.hello ? 'hello' : back ? 'back' : 'm' + S.index); S.hello = true; }); }
  function pick(d) { S.index = (S.index + d + STAGES.length) % STAGES.length; S.stage = STAGES[S.index]; S.locked = locked(S.index); base.show('menu'); speak(S.locked ? 'locked' : 'm' + S.index); sfx.page(); }
  function launch(i) { if (S.mode === 'launch') return; S.mode = 'launch'; S.index = i; S.stage = STAGES[i]; speak('go'); sfx.horn(); sfx.cheer(2.4); base.cheer(); S.show = 1; later(1.0, () => view.fade(1, 0.45)); later(1.6, () => begin(i)); }
  function begin(i) {
    clear(); const st = STAGES[i]; Object.assign(S, { index: i, stage: st, mode: 'play', score: 0, combo: 0, comboT: 9, most: st.most, wave: 0, won: false, record: false, stars: 0, got: 0, city: 100, show: 0, line: '', pict: st.foe, now: null, of: 0, left: 0, stats: { kills: 0, blocks: 0, just: 0, hits: 0, rocket: 0, chain: 0 } });
    base.hide(); city.reset(); sky(st.time); town.crowd(''); town.evacuate(false); R.reset(st.start[0], st.start[1], 0); R.locked = false; R.inside = true; tipAt = {}; first = {}; time = playT = 0; lastTell = -9; cockpit.reboot(); sfx.boot(); setMusic(st.music); view.cockpit(); view.fade(0, 0.8);
    talk(st.endless ? `${st.name}` : `ステージ${i + 1}|「${st.name}」`, 2.3); later(2.5, () => { script = st.script(G); step(); });
  }
  function finish(won, reason = '') {
    if (S.mode === 'result' || S.mode === 'ending') return; S.mode = 'ending'; S.won = won; S.reason = reason; R.locked = true; combat.clear(); script = null; pending = []; cockpit.setAlarm(false); S.now = null; S.of = 0; const st = S.stage, i = S.index;
    if (won) { S.score += 1000 + Math.round(S.city * 20) + Math.round(R.hp * 10); S.got = 1 | (S.city >= 80 ? 2 : 0) | (R.hp >= 60 ? 4 : 0); S.stars = bits(S.got); S.save.got[i] = (S.save.got[i] || 0) | S.got; S.save.stars[i] = bits(S.save.got[i]); S.save.unlocked = Math.max(S.save.unlocked, Math.min(STAGES.length - 1, i + 1)); }
    if (st.endless) S.save.wave = Math.max(S.save.wave || 0, S.wave); S.record = S.score > (S.save.best[i] || 0); if (S.record) S.save.best[i] = S.score; store(); S.next = won && i + 1 < STAGES.length && !locked(i + 1);
    setMusic(-1); S.show = won ? 1 : 0; if (won) { sfx.win(); sfx.cheer(5); town.crowd('feet', R); town.evacuate(false); cockpit.cheer(); S.line = 'clear'; S.pict = 'clear'; if (i && !st.endless && i !== 5) { talk(LINES.clear, 3.5); later(0.9, () => speak('clear')); } } else sfx.lose();
    later(won ? 5.2 : 2.4, () => view.fade(1, 0.6)); later(won ? 5.9 : 3.1, report);
  }
  function report() { const keep = [S.hp, S.city]; plaza('result'); [S.hp, S.city] = keep; S.show = S.won ? 1 : 0; view.fade(0, 0.7); later(0.9, () => { speak(!S.won ? 'lose' : S.stars === 3 ? 'star3' : S.record ? 'best' : 'win'); if (S.won) for (let i = 0; i < S.stars; i++) later(0.25 + i * 0.3, () => sfx.ding(3 + i * 2)); }); }
  function down(reason) { S.mode = 'down'; S.reason = reason; R.locked = true; combat.clear(); sfx.alarm(); sfx.power(); cockpit.setAlarm(true); talk(LINES.down, 3); speak('down'); later(2.8, () => finish(false, reason)); }
  function quit() { if (S.mode !== 'play') return; S.mode = 'launch'; R.locked = true; speak('quit'); talk(LINES.quit, 2); view.fade(1, 0.6); later(0.75, () => menu(true)); }
  function horn() { if (hornT > 0) return; hornT = 6; sfx.horn(); pulse(0, 0.6, 200); pulse(1, 0.6, 200); const n = K.panic(R.pos, 80); town.thump(R.pos, 0.8); if (n) fx.ring(v.copy(R.pos).setY(1), 60, '#ffe08a', 0.9, 0.5); }

  /* 出撃台のボタン。0=左 1=まん中 2=右 */
  function press(i) {
    if (S.mode === 'menu') { if (i === 1) { if (!S.locked) launch(S.index); else { sfx.empty(); speak('locked'); } } else pick(i ? 1 : -1); } else if (S.mode === 'result') { if (i === 2) { if (S.next) { S.index++; S.stage = STAGES[S.index]; } menu(); } else if (S.next && i === 1) launch(S.index + 1); else launch(S.index); }
  }

  function update(dt, tips) {
    time += dt; S.bubT = Math.max(0, (S.bubT || 0) - dt); hornT = Math.max(0, hornT - dt); for (const t of [...timers]) { t.t -= dt; if (t.t <= 0) { timers.splice(timers.indexOf(t), 1); t.f(); } }
    if (skyT) { skyT.k = Math.min(1, skyT.k + dt / skyT.d); const k = skyT.k; setSky(skyT.a, skyT.b, k * k * (3 - 2 * k)); skyT.r -= dt; if (skyT.r <= 0 || k >= 1) { skyT.r = 0.3; city.dirty = true; } if (k >= 1) skyT = null; }
    const hit = base.update(dt, W.lasers, tips, W.eyeW); if (hit >= 0) press(hit);
    if (S.mode === 'menu' || S.mode === 'result') { if (S.mode === 'result' && S.won && (fireT -= dt) <= 0) { fireT = 0.35 + Math.random() * 0.6; v.set(R.pos.x + (Math.random() - 0.5) * 46, 26 + Math.random() * 14, R.pos.z - 10 - Math.random() * 14); const c = ['#ffcb45', '#ff7a5a', '#7deeff', '#ff9ad0', '#9be37a'][Math.floor(Math.random() * 5)]; fx.sparks(v, 26, 19, c, 1.7); fx.hit(v, 0.5, null, c); sfx.firework(v); } return; }
    if (S.mode === 'launch') return;
    playT += dt; S.comboT += dt; if (S.comboT > 5.5) S.combo = 0;
    if (S.mode === 'play') {
      for (let i = pending.length - 1; i >= 0; i--) if (pending[i].at <= time) spawn(pending.splice(i, 1)[0]); S.city = Math.max(0, 100 - city.loss * LOSS); S.left = foes() + waiting();
      if (R.hp <= 0) return down('機体が動かなくなった'); if (S.city <= 0) { speak('lost'); talk(LINES.lost, 3); return finish(false, '町を守れなかった'); }
      if (R.hp < 35 && !first.low) { first.low = tip('low', 0) ? 1 : 0; cockpit.setAlarm(true); if (first.low) sfx.alarm(); } if (R.hp >= 35) { cockpit.setAlarm(false); first.low = 0; } if (S.city < 45 && !first.town) first.town = tip('town', 0) ? 1 : 0;
      if (script && wait && wait()) step();
      if (S.mode === 'play') { const p = cockpit.poke(tips, dt); if (p === 'horn') horn(); else if (p === 'quit') quit(); else if (p === 'chick') { sfx.peep(); tip('poke', 9); } }
    } else if (S.mode === 'down' && Math.random() < dt * 9) { R.eye.localToWorld(v.set((Math.random() - 0.5) * 1.2, -0.3, -0.85)); fx.sparks(v, 7, 2, '#ffd36a', 0.035); sfx.spark(); }
    const boss = K.list.find((k) => k.boss && k.alive && k.state !== 'down'); S.foe = boss ? { k: boss.type === 'nushi' && boss.phase === 1 ? boss.ws.reduce((s, q) => s + (q.tag === 'crystal' ? Math.max(0, q.hp) : 0), 0) / 36 : Math.max(0, boss.hp / boss.max), stun: boss.state === 'stun', name: boss.name } : null; if ((boss?.name || '') !== S.foeN) { S.foeN = boss?.name || ''; cockpit.foeName(S.foeN); }
    S.hp = R.hp; S.energy = R.energy; drawT -= dt; if (drawT <= 0) { drawT = 0.2; cockpit.monitor(missionKey(S), drawMission(S)); }
    /* 足もとの波紋：ロボと、海に入っている大きな怪獣 */
    const wet = (o, p, r) => { const k = ground(p.x, p.z) < SEA_Y - 0.5 ? 1 : 0; o.set(p.x, p.z, r, o.w + (k - o.w) * Math.min(1, dt * 3)); }; wet(air.rings[0], R.pos, 4.6); let n = 1; for (const k of K.list) if (k.boss && n < 4) wet(air.rings[n++], k.p, k.type === 'nushi' ? 17 : 6); for (; n < 4; n++) air.rings[n].w *= 1 - Math.min(1, dt * 3);
  }
  return { G, update, press, menu, launch, begin, finish, quit, horn, pick, get goal() { return goal; }, get time() { return time; }, get pending() { return pending; } };
}
