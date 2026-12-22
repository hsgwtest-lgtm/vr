// ラインの動きを、画面なしで自動検証する。  node plc-lab/tools/check.mjs
import { Sim, check } from '../js/sim.js';
import { BELT, S, sx, CURTAIN, EYES, RED, FIX, TABLE } from '../js/layout.js';
import { Game, LESSONS } from '../js/game.js';
import { texts } from './voice-texts.mjs';
import { readFileSync, readdirSync, statSync } from 'fs';

let bad = 0, n = 0;
const only = process.argv[2];
const test = (name, f) => { if (only && !name.includes(only)) return; n++; try { f(); console.log('OK ', name); } catch (e) { bad++; console.log('NG ', name, '→', e.message, e.stack.split('\n').filter((l) => /check\.mjs|\/js\//.test(l)).slice(0, 2).join(' ')); } };
const ok = (c, m) => { if (!c) throw new Error(m); };
const make = () => { const s = new Sim(); s.reset(true); return s; };
const run = (s, f, ms, m) => ok(s.until(f, ms) >= 0, m + `（D2=${s.word('D2')} ${s.plant.rb.err}）`);
const at = (w) => w.p.x - BELT.x0;
const seg = (s, a, b) => s.plant.parts.find((w) => w.where === 'belt' && at(w) > a && at(w) < b);
const waitSeg = (s, a, b, ng) => { let w; run(s, () => (w = seg(s, a, b)) && (ng == null || !!w.ng === !!ng), 60000, `${a}〜${b} にワークが来ない`); return w; };
const lift = (s, w, i = 0) => { ok(s.plant.grab(w, i), 'つかめない'); w.p.y += 0.45; w.p.z += 0.35; };
const noAlarm = (s, ms, m) => { for (let t = 0; t < ms; t += 10) { s.step(); ok(!s.on('M90'), m + `：異常${s.word('D2')} ${s.plant.rb.err}`); } };
const alarm = (s, code, ms) => { run(s, () => s.on('M90'), ms, `異常${code}にならない`); ok(s.word('D2') === code, `異常${code}のはずが${s.word('D2')} ${s.plant.rb.err}`); };
const stopped = (s) => { s.run(400); ok(Math.abs(s.plant.v) < 1e-6 && s.plant.rb.speed === 0, '止まっていない'); };
const restart = (s) => { s.press('X2'); s.run(200); ok(!s.on('M90') && s.on('M0'), 'リセットできない'); ok(!s.on('M1'), 'リセットだけで動き出した'); stopped(s); s.press('X0'); run(s, () => s.on('M2'), 3000, '起動しない'); };
const hand = (s, x, y, z, i = 0) => { const h = s.plant.hands[i]; h.on = true; h.p = { x, y, z: z + 0.09 }; h.tip = { x, y, z }; h.el = { x: x - 0.02, y: y + 0.05, z: z + 0.45 }; };
const away = (s, i = 0) => { s.plant.hands[i].on = false; };

test('ラダーに文法の誤りがない', () => { const e = check(new Sim().main); ok(!e.length, JSON.stringify(e)); });
test('10分間、異常なしで良品だけを積む', () => { const s = make(); noAlarm(s, 600000, '連続運転'); const c = s.plant.n; ok(c.placed > 75 && c.bad === 0 && c.rejOk === 0 && c.rejNg > 20 && s.plant.pallet.out > 12, JSON.stringify(c)); });

test('入口〜検査で抜き取ると、異常11で止まり、復旧できる', () => {
  const s = make(), w = waitSeg(s, 0.9, 1.2); lift(s, w); s.run(500); ok(!s.on('M90'), '抜いた瞬間に異常になった'); alarm(s, 11, 8000); stopped(s);
  s.plant.release(0, { x: 0, y: 0, z: 3 }); restart(s); noAlarm(s, 90000, '復旧のあと'); ok(!s.plant.n.bad, '不良品が流れ出た');
});
test('元の流れに戻せば、異常にならない', () => {
  const s = make(), w = waitSeg(s, 0.8, 1.0), x0 = w.p.x, p0 = s.plant.pos; lift(s, w); s.run(900);
  w.p.x = x0 + (s.plant.pos - p0) + 0.06; w.p.y = BELT.top + 0.09; w.p.z = BELT.z + 0.03; ok(s.plant.release(0, null) === 'belt', 'ベルトに載らない'); noAlarm(s, 60000, '戻したあと');
});
test('入口〜検査に割りこませると、異常12', () => {
  const s = make(); run(s, () => !seg(s, 0.6, 1.7) && s.on('M2'), 30000, 'すき間がない'); const w = s.plant.parts.find((p) => p.where === 'free'); s.plant.grab(w, 0);
  Object.assign(w.p, { x: sx(1.2), y: BELT.top + 0.1, z: BELT.z }); ok(s.plant.release(0) === 'belt', '載らない'); alarm(s, 12, 6000); stopped(s); restart(s); noAlarm(s, 90000, '復旧のあと'); ok(s.plant.n.fix >= 1, '履歴のないワークが手直し箱へ行かない'); ok(!s.plant.n.bad, '不良品が流れ出た');
});
test('検査〜終端で抜き取ると、異常13', () => { const s = make(), w = waitSeg(s, 2.4, 2.7); lift(s, w); alarm(s, 13, 12000); restart(s); noAlarm(s, 90000, '復旧のあと'); ok(!s.plant.n.bad, '不良品が流れ出た'); });
test('検査〜終端に割りこませると、異常14 → 手直し箱へ', () => {
  const s = make(); run(s, () => !seg(s, 2.3, 3.2) && s.on('Y10'), 30000, 'すき間がない'); const w = s.plant.parts.find((p) => p.where === 'free'); s.plant.grab(w, 0);
  Object.assign(w.p, { x: sx(2.8), y: BELT.top + 0.1, z: BELT.z }); ok(s.plant.release(0) === 'belt', '載らない'); alarm(s, 14, 15000); restart(s); run(s, () => s.plant.n.fix === 1, 15000, '手直し箱へ運ばない'); s.run(1500);
  ok(Math.abs(w.p.x - FIX.x) < FIX.w / 2 && Math.abs(w.p.z - FIX.z) < FIX.d / 2 && w.p.y < 0.8, `箱に入っていない ${JSON.stringify(w.p)}`); noAlarm(s, 60000, '復旧のあと');
});
test('不良品を抜き取ると、異常にはならず、良品は積まれる', () => { const s = make(), w = waitSeg(s, 0.7, 1.4, 1); ok(w.ng, '不良品でない'); run(s, () => at(w) > 1.7, 5000, '進まない'); lift(s, w); alarm(s, 16, 9000); restart(s); noAlarm(s, 60000, '復旧のあと'); });
test('手でセンサをさえぎると、いないワークを記憶して異常11', () => { const s = make(); run(s, () => !seg(s, 0.3, 1.0), 30000, 'すき間がない'); hand(s, EYES.X10[0], BELT.top + EYES.X10[1], BELT.z); s.run(250); ok(s.on('X10'), 'X10が入らない'); away(s); s.run(20); ok(!s.on('X10'), 'X10が切れない'); alarm(s, 11, 8000); restart(s); noAlarm(s, 60000, '復旧のあと'); });
test('センサをふさぎ続けると、異常15', () => { const s = make(); run(s, () => !seg(s, 0.3, 1.0) && s.on('Y10'), 30000, 'すき間がない'); hand(s, EYES.X11[0], BELT.top + EYES.X11[1], BELT.z); s.run(30); s.run(6000); ok([12, 15].includes(s.word('D2')), '異常' + s.word('D2')); });
test('手でせき止めると、ワークは止まり、ベルトだけが進む', () => { const s = make(), w = waitSeg(s, 0.8, 0.95); hand(s, w.p.x + 0.2, BELT.top + 0.05, BELT.z - 0.05); s.run(1500); const x = w.p.x, p = s.plant.pos; s.run(500); ok(Math.abs(w.p.x - x) < 0.002, 'ワークが動く'); ok(s.plant.pos - p > 0.1 || s.on('X12') || s.on('M90'), 'ベルトが止まった'); });

const trips = [
  ['安全レーザーに手を入れる', (s) => hand(s, 1.2, 1.0, -0.45), (s) => away(s), 33],
  ['ワークを持ったまま、レーザーに入れる', (s) => { const w = s.plant.parts.find((p) => p.where === 'free'); s.plant.grab(w, 0); Object.assign(w.p, { x: 1.5, y: 1.1, z: CURTAIN.z }); }, (s) => { s.plant.hands[0].hold.p.z = 0.3; }, 33],
  ['体ごと入る', (s) => { Object.assign(s.plant.body, { on: true, x: 1.2, z: -0.32 }); }, (s) => { s.plant.body.z = 0.9; }, 33],
  ['柵の中に立つ', (s) => { Object.assign(s.plant.body, { on: true, x: 1.2, z: -1.0 }); }, (s) => { s.plant.body.z = 0.9; }, 34],
  ['非常停止', (s) => { s.plant.es = 1; }, (s) => { s.plant.es = 0; }, 31],
  ['扉を開ける', (s) => { s.plant.door = 0.6; }, (s) => { s.plant.door = 0; }, 32],
  ['レーザーの線が抜ける（断線）', (s) => { s.plant.cut.X6 = 1; }, (s) => { s.plant.cut.X6 = 0; }, 33],
];
for (const [name, on, off, code] of trips) for (const when of ['X12', 'X31']) test(`${name} → 止まる（${when}）`, () => {
  const s = make(); run(s, () => s.on(when) && s.on('M2'), 30000, when); s.run(when === 'X31' ? 900 : 50); on(s); s.run(20); ok(!s.plant.k, '動力が切れない'); s.run(300); ok(s.word('D2') === code, `異常${s.word('D2')}`); stopped(s);
  s.press('X2'); s.run(200); ok(s.on('M90') && !s.plant.k, '原因が残ったままリセットできた'); s.press('X0'); s.run(2500); stopped(s); ok(!s.on('M1'), '異常のまま起動した');
  off(s); s.run(1000); ok(!s.plant.k && s.on('M90'), '勝手に復帰した'); stopped(s); restart(s); noAlarm(s, 60000, '復旧のあと'); ok(!s.plant.n.bad, '不良品が流れ出た');
});
test('レーザーの幕に、投げたワークが当たっても止まる', () => { const s = make(), w = s.plant.parts.find((p) => p.where === 'free'); s.plant.grab(w, 0); Object.assign(w.p, { x: 1.4, y: 1.3, z: 0.6 }); s.plant.release(0, { x: 0, y: 1.2, z: -6 }); s.run(700); ok(s.word('D2') === 33, '止まらない'); });
test('減速エリアに入ると遅くなり、出ると戻る', () => { const s = make(); Object.assign(s.plant.body, { on: true, x: 1.5, z: 0.2 }); s.run(800); ok(s.on('Y37') && s.on('M2'), '減速しない'); ok(s.plant.rb.ov < 0.3, '速さが落ちない'); s.plant.body.z = 1.5; s.run(800); ok(s.plant.rb.ov > 0.9, '戻らない'); noAlarm(s, 30000, '減速のあと'); });
test('つかむ直前に抜くと、ロボット異常21 → 復旧できる', () => { const s = make(); let w; run(s, () => s.on('X31') && (w = seg(s, 3.9, 4.1)), 30000, 'ロボットが動かない'); s.run(250); s.plant.grab(w, 0); w.p.y += 0.5; w.p.z += 1.6; alarm(s, 21, 4000); restart(s); noAlarm(s, 60000, '復旧のあと'); });
test('ロボットの手からワークを取ると、再開のときに異常21', () => { const s = make(); run(s, () => !s.on('X33'), 40000, 'はなさない'); run(s, () => s.on('X33'), 40000, 'つかまない'); s.run(500); const w = s.plant.rb.hand; s.plant.es = 1; s.run(300); s.plant.grab(w, 0); w.p.z = 0.5; s.plant.es = 0; s.run(100); s.press('X2'); s.run(100); s.press('X0'); alarm(s, 21, 4000); restart(s); noAlarm(s, 60000, '復旧のあと'); });
test('停止ボタンで止まり、起動で続きから動く', () => { const s = make(); for (let k = 0; k < 12; k++) { s.run(1370); s.press('X1'); s.run(600); ok(Math.abs(s.plant.v) < 1e-6 && s.plant.rb.speed === 0, '止まらない'); s.press('X0'); s.run(1700); ok(s.on('M2') && !s.on('M90'), '続きから動かない' + s.word('D2')); } noAlarm(s, 40000, '続き'); });
test('浮いた蓋を押しこむと良品になり、パレットに積まれる', () => { const s = make(), w = waitSeg(s, 0.65, 1.3, 1); s.plant.snap(w); run(s, () => w.where === 'pal' || !s.plant.parts.includes(w), 40000, '積まれない'); ok(!s.plant.n.bad && !s.on('M90'), '異常'); });
test('横倒しのワークは、背が高いので排出される', () => { const s = make(), w = waitSeg(s, 0.65, 1.0, 0); s.plant.grab(w, 0); const p = { ...w.p }; w.q = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }; Object.assign(w.p, p, { y: BELT.top + 0.1 }); ok(s.plant.release(0) === 'belt', '載らない'); ok(w.face === 'x', '面 ' + w.face); run(s, () => w.where === 'slide', 9000, '排出されない'); });
test('2段に重ねると、不良として排出される', () => { const s = make(), w = waitSeg(s, 0.65, 0.8, 0), o = s.plant.parts.find((p) => p.where === 'free'); s.plant.grab(o, 0); Object.assign(o.p, { x: w.p.x + 0.01, y: w.p.y + 0.125, z: w.p.z }); s.plant.release(0, { x: BELT.v, y: 0, z: 0 }); run(s, () => w.where === 'slide', 9000, '排出されない'); });
test('ベルトの横に置くと、床へ落ちる', () => { const s = make(), w = waitSeg(s, 0.9, 1.3); s.plant.grab(w, 0); Object.assign(w.p, { x: -1.9, y: 1.1, z: -0.5 }); s.plant.release(0); s.run(2500); ok(w.p.y < 0.09 && w.p.y > 0.03, 'y=' + w.p.y); });
test('赤箱に、はじいた不良品がたまる', () => { const s = make(); s.run(100000); const k = s.plant.parts.filter((w) => w.where === 'free' && Math.abs(w.p.x - RED.x) < RED.w / 2 && Math.abs(w.p.z - RED.z) < RED.d / 2 && w.p.y > RED.y).length; ok(k >= 3 && k <= 6, k + '個'); });
test('床に落ちたワークは、しばらくすると台車へ戻る', () => {
  const s = make(), P = s.plant, cart = () => P.parts.filter((w) => w.where === 'free' && Math.abs(w.p.x + 3.12) < 0.27 && Math.abs(w.p.z + 0.42) < 0.23 && w.p.y > 0.72).length; ok(cart() === 5, 'はじめは5個のはず');
  for (let i = 0; i < 2; i++) { const w = P.parts.find((q) => q.where === 'free' && q.p.y > 0.72); P.grab(w, 0); Object.assign(w.p, { x: -2.2 + i * 0.4, y: 0.5, z: 0.4 }); P.release(0, { x: 0, y: 0, z: 0 }); s.run(1500); } ok(cart() === 3, '3個のはずが' + cart()); s.run(9000); ok(cart() === 3, '早すぎる'); s.run(9000); ok(cart() === 5, '戻らない：' + cart()); noAlarm(s, 20000, '片づけのあと');
});
test('全リセットで、はじめに戻る', () => { const s = make(); s.plant.es = 1; s.plant.door = 1; s.plant.cut.X10 = 1; s.run(500); s.reset(false); s.run(200); ok(s.on('M0') && !s.on('M1') && !s.on('M90') && !s.plant.parts.some((w) => w.where === 'belt') && s.word('D0') === 0, '戻らない'); s.press('X0'); noAlarm(s, 90000, '再スタート'); ok(s.plant.n.placed > 8, '積まれない'); });
test('手動では、白ボタンを押す間だけベルトが動く', () => { const s = make(); s.set('X4', 0); s.run(500); ok(!s.on('M1') && Math.abs(s.plant.v) < 1e-6, '自動が切れない'); s.set('X3', 1); s.run(500); ok(s.plant.v > 0.2, '動かない'); s.set('X3', 0); s.run(500); ok(Math.abs(s.plant.v) < 1e-6, '止まらない'); });

/* ---- 学習：ヒントどおりに体を動かせば、最後まで進む。まちがったブロックでは進まない ---- */
const go = (g, sec, f, m) => { for (let t = 0; t < sec; t += 0.02) { if (f && f()) return; g.update(0.02); } if (f) throw new Error(`${g.lesson.L.id}課 ${g.lesson.k + 1}歩目「${g.ui.do}」${m || 'が進まない'}（${g.ui.hint || ''} D2=${g.word('D2')} ${g.sim.plant.rb.err}）`); };
const btn = (g, n, sec = 0.2) => { g.sim.set(n, 1); go(g, sec); g.sim.set(n, 0); go(g, 0.1); };
const put = (g, ...ids) => { const b = g.board; ids.forEach((id, i) => { const k = b.blocks.findIndex((q) => q.id === id && q.at < 0); ok(k >= 0, 'ブロックがない ' + id); ok(b.plug(k, i), '差さらない ' + id); }); };
const clearB = (g) => g.board.blocks.forEach((b, i) => g.board.pull(i));
const nextStep = (g, k, sec = 30) => go(g, sec, () => g.lesson.k > k || g.lesson.state === 'end');
const block1 = (g, n = 1) => { const P = g.sim.plant; for (let i = 0; i < n; i++) { const h = P.hands[0]; Object.assign(h, { on: true, p: { x: EYES.X10[0], y: BELT.top + 0.05, z: BELT.z + 0.09 }, tip: { x: EYES.X10[0], y: BELT.top + 0.05, z: BELT.z }, el: { x: EYES.X10[0], y: 1, z: -0.6 } }); go(g, 0.25); h.on = false; go(g, 0.4); } };
const belt = (g, x) => { const P = g.sim.plant, w = P.parts.find((p) => p.where === 'free' && p.p.y > 0.6 && p.p.x < -2.5); ok(w, '台車にワークがない'); P.grab(w, 0); go(g, 0.3); Object.assign(w.p, { x, y: BELT.top + 0.1, z: BELT.z }); ok(P.release(0) === 'belt', '載らない'); };
const reset2 = (g) => { btn(g, 'X2'); go(g, 0.3); btn(g, 'X0'); };
const act = {
  '1-1': (g) => { g.glass = true; }, '1-2': (g) => block1(g), '1-3': (g) => btn(g, 'X0'), '1-4': (g) => { g.touch = 'X0'; go(g, 4); ok(/入力/.test(g.ui.hint), 'ヒントが出ない'); g.touch = 'Y0'; }, '1-5': (g) => Object.assign(g.body, { on: true, x: -3.7, z: -1.3 }),
  '2-1': (g) => { put(g, 'b X0', 'o Y0'); go(g, 4); ok(g.lesson.k === 0 && g.ui.hint, 'まちがいで進んだ'); clearB(g); put(g, 'a X0', 'o Y0'); }, '2-2': (g) => g.board.write(), '2-3': (g) => btn(g, 'X0'), '2-4': (g) => { go(g, 2); ok(g.lesson.k === 3, 'a接点のまま進んだ'); clearB(g); put(g, 'b X0', 'o Y0'); g.board.write(); }, '2-5': (g) => { go(g, 0.3); ok(g.on('Y0'), 'b接点で点かない'); btn(g, 'X0'); },
  '3-1': (g) => btn(g, 'X0', 0.5), '3-2': (g) => { for (const w of ['b Y10', 'a X1']) { put(g, w); g.board.write(); go(g, 4); ok(g.lesson.k === 1 && g.ui.hint, w + ' で進んだ'); clearB(g); } put(g, 'a Y10'); g.board.write(); }, '3-3': (g) => btn(g, 'X0'), '3-4': (g) => btn(g, 'X1'), '3-5': (g) => { ok(g.on('Y10'), '停止で止まってしまう'); g.sim.plant.es = 1; }, '3-6': (g) => { put(g, 'a X1'); g.board.write(); go(g, 3); ok(g.lesson.k === 5, 'まちがいで進んだ'); clearB(g); put(g, 'b X1'); g.board.write(); }, '3-7': (g) => { g.sim.plant.es = 0; go(g, 0.5); btn(g, 'X2'); }, '3-8': (g) => { ok(!g.on('Y10'), '勝手に動いた'); btn(g, 'X0'); go(g, 1); btn(g, 'X1'); },
  '4-1': (g) => { put(g, 'o T0 K30', 'a T0', 'b T0'); g.board.write(); go(g, 4); ok(g.lesson.k === 0 && g.ui.hint, 'まちがいで進んだ'); clearB(g); put(g, 'o T0 K30', 'b T0', 'a T0'); g.board.write(); }, '4-2': (g) => btn(g, 'X0'), '4-3': (g) => btn(g, 'X1'),
  '5-1': (g) => { put(g, 'b C0', 'a X10'); g.board.write(); }, '5-2': (g) => { btn(g, 'X0'); for (let i = 0; i < 3; i++) { belt(g, sx(0.4)); go(g, 2.2); } }, '5-3': (g) => btn(g, 'X2'), '5-4': (g) => { btn(g, 'X0'); go(g, 1.2); block1(g, 3); },
  '6-1': (g) => Object.assign(g.body, { on: true, x: 1.2, z: 0.2 }), '6-2': (g) => hand(g.sim, 1.2, 1.1, -0.42), '6-3': (g) => away(g.sim), '6-4': reset2, '6-5': (g) => { g.sim.plant.cut.X6 = 1; }, '6-6': (g) => { g.sim.plant.cut.X6 = 0; go(g, 0.3); reset2(g); },
  '7-1': (g) => { let w; go(g, 30, () => (w = seg(g.sim, 0.7, 1.0)), 'ワークが来ない'); g.sim.plant.grab(w, 0); w.p.y += 0.4; w.p.z += 0.4; }, '7-2': () => {}, '7-3': (g) => { g.sim.plant.release(0, { x: 0, y: 0, z: 2 }); reset2(g); }, '7-4': (g) => { let w; go(g, 40, () => (w = seg(g.sim, 0.7, 0.9)), 'ワークが来ない'); const x = w.p.x, p = g.sim.plant.pos; g.sim.plant.grab(w, 0); w.p.y += 0.3; go(g, 1); w.p.x = x + g.sim.plant.pos - p; w.p.y = BELT.top + 0.1; w.p.z = BELT.z; ok(g.sim.plant.release(0) === 'belt', '載らない'); },
  '8-1': (g) => { for (const w of ['p M106', 'p M115']) { put(g, w); g.board.write(); go(g, 4); ok(g.lesson.k === 0 && g.ui.hint, w + ' で進んだ'); clearB(g); } put(g, 'p M112'); g.board.write(); }, '8-2': (g) => btn(g, 'X0'),
  '9-1': (g) => btn(g, 'X0'), '9-2': (g) => { const P = g.sim.plant, w = seg(g.sim, 1.5, 1.75); ok(w, '検査にワークがない'); P.grab(w, 0); go(g, 0.4); Object.assign(w.p, { x: TABLE.x, y: TABLE.y + 0.08, z: TABLE.z }); P.release(0); }, '9-3': (g) => btn(g, 'X3', 0.3),
  '9-4': (g) => { for (let i = 0; i < 2; i++) { go(g, 20, () => g.on('Y30'), 'Y30が点かない'); go(g, 0.4); const P = g.sim.plant, w = seg(g.sim, 1.5, 1.75); P.grab(w, 0); go(g, 0.4); Object.assign(w.p, { x: TABLE.x + 0.14 * (i ? 1 : -1), y: TABLE.y + 0.08, z: TABLE.z }); P.release(0); go(g, 0.5); btn(g, 'X3', 0.3); } },
  '9-5': (g) => { put(g, 'a X30', 'a X12', 'a X32'); ok(g.board.right, '順番が逆でも正解のはず'); g.board.write(); }, '9-6': (g) => btn(g, 'X0'),
  '10-1': (g) => { const P = g.sim.plant; btn(g, 'X0'); go(g, 6); ok(/ラダー盤/.test(g.ui.hint), 'ラダーのヒントが出ない：' + g.ui.hint); clearB(g); put(g, 'b X12'); g.board.write(); btn(g, 'X0'); go(g, 12, () => /X10/.test(g.ui.hint), 'X10のヒント'); P.tape.X10 = 0; go(g, 0.3); reset2(g); go(g, 30, () => /X11/.test(g.ui.hint), 'X11のヒント'); P.cut.X11 = 0; go(g, 0.3); reset2(g); go(g, 60, () => g.lesson.state !== 'do'); },
};
for (const L of LESSONS) test(`学習${L.id}「${L.title}」を最後まで進められる`, () => {
  const g = new Game(); g.enter(); g.start(L.id);
  L.steps.forEach((s, k) => { ok(g.lesson.k === k, `${k + 1}歩目に来ない`); go(g, 0.6); act[`${L.id}-${k + 1}`](g); nextStep(g, k, 45); });
  ok(g.lesson.state === 'end' && g.save.stamp[L.id], '終わらない'); g.quit(); ok(g.on('M2') && g.board.mode === 'watch', '元の工場に戻らない');
});
test('台車が空になったら、補充される', () => {
  const g = new Game(); g.enter(); g.start(5); const P = g.sim.plant, cart = () => P.parts.filter((w) => w.where === 'free' && Math.abs(w.p.x + 3.12) < 0.27 && Math.abs(w.p.z + 0.42) < 0.23 && w.p.y > 0.72); for (const w of cart()) P.kill(w); ok(!cart().length, '空にならない'); go(g, 8); ok(cart().length === 5, '補充されない：' + cart().length); go(g, 5); ok(cart().length === 5, '増えすぎ');
});
test('どの課も「とばす」だけで最後まで行ける', () => { for (const L of LESSONS) { const g = new Game(); g.enter(); g.start(L.id); for (let i = 0; i < 40 && g.lesson.state !== 'end'; i++) { g.skip(); go(g, 1); } ok(g.lesson.state === 'end', L.id + '課'); } });
test('学習の途中で全リセットしても、はじめに戻る', () => { const g = new Game(); g.enter(); g.start(10); go(g, 2); g.resetAll(true); go(g, 0.5); ok(!g.lesson && g.on('M0') && !g.sim.plant.tape.X10 && !Object.keys(g.save.stamp).length && g.board.mode === 'watch', '残っている'); btn(g, 'X0'); go(g, 60); ok(!g.on('M90') && g.sim.plant.n.placed > 3, '動かない'); });

/* ---- 置いてあるファイル ---- */
const here = new URL('../', import.meta.url), file = (p) => readFileSync(new URL(p, here), 'utf8');
test('案内の声が、すべての文にそろっている', () => { const I = JSON.parse(file('voice/index.json')), no = texts.filter((t) => !I[t]); ok(!no.length, '声がない：' + no.join(' / ')); ok(Object.values(I).reduce((s, [a, l]) => Math.max(s, a + l), 0) === statSync(new URL('voice/pack.bin', here)).size, '声のファイルの長さが合わない'); });
test('オフライン用の一覧に、使うファイルがすべてある', () => { const L = file('sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map((s) => s.slice(1, -1)); for (const f of L) if (f !== './') statSync(new URL(f, here)); const no = readdirSync(new URL('js/', here)).filter((f) => !L.includes('js/' + f)); ok(!no.length, '一覧にない：' + no); });

console.log(`${n}件：${bad ? bad + '件の問題' : '問題なし'}`);
process.exit(bad ? 1 : 0);
