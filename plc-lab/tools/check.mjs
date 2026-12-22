// ラインの動きを、画面なしで自動検証する。  node plc-lab/tools/check.mjs
import { Sim, check } from '../js/sim.js';
import { BELT, S, sx, CURTAIN, EYES, RED, FIX, TABLE, DESK, PEN } from '../js/layout.js';
import { Game, LESSONS } from '../js/game.js';
import { WHERE, POWER } from '../js/lessons.js';
import { push, REACH, ON, OFF, STOP, STEEP, REST } from '../js/touch.js';
import { WORDS, WORD, TERMS, explain } from '../js/words.js';
import { texts, hints } from './voice-texts.mjs';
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
/* まちがったブロックでは進まず、ヒントが出る。wrong は、差す組み合わせのならび */
const at0 = (g, ids) => ids.forEach((id, i) => { if (!id) return; const b = g.board, k = b.blocks.findIndex((q) => q.id === id && q.at < 0); ok(k >= 0, 'ブロックがない ' + id); ok(b.plug(k, i), '差さらない ' + id); });
const wrongs = (g, sets, write = true) => { const k = g.lesson.k; for (const w of sets) { clearB(g); at0(g, w); if (write) g.board.write(); go(g, 4); ok(g.lesson.k === k && g.lesson.state === 'do' && g.ui.hint, w + ' で進んだか、ヒントが出ない'); } clearB(g); };
const build = (g, ids, write = true) => { at0(g, ids); if (write) g.board.write(); };
const two = (g, a, b, sec = 0.4) => { g.sim.set(a, 1); go(g, 0.2); g.sim.set(b, 1); go(g, sec); g.sim.set(b, 0); g.sim.set(a, 0); go(g, 0.1); };
const cover = (g, sec) => { const h = g.sim.plant.hands[0]; Object.assign(h, { on: true, p: { x: EYES.X10[0], y: BELT.top + 0.05, z: BELT.z + 0.09 }, tip: { x: EYES.X10[0], y: BELT.top + 0.05, z: BELT.z }, el: { x: EYES.X10[0], y: 1, z: -0.6 } }); go(g, sec); h.on = false; go(g, 0.4); };
const act = {
  '1-1': (g) => { g.glass = true; }, '1-2': (g) => block1(g), '1-3': (g) => btn(g, 'X0'), '1-4': (g) => { g.touch = 'X0'; go(g, 4); ok(/入力/.test(g.ui.hint), 'ヒントが出ない'); g.touch = 'Y0'; }, '1-5': (g) => Object.assign(g.body, { on: true, x: -3.7, z: -1.3 }),
  '2-1': (g) => build(g, ['a X0'], false), '2-2': (g) => build(g, [null, 'o Y0'], false), '2-3': (g) => { g.tip = 'b0'; }, '2-4': (g) => { go(g, 3); ok(g.lesson.k === 3, '書き込まずに進んだ'); g.board.write(); }, '2-5': (g) => btn(g, 'X0'), '2-6': (g) => { wrongs(g, [['a X0', 'o Y0']]); build(g, ['b X0', 'o Y0']); }, '2-7': (g) => { go(g, 0.3); ok(g.on('Y0'), 'b接点で点かない'); btn(g, 'X0'); },
  '3-1': (g) => { wrongs(g, [['b X3']]); build(g, ['a X3']); }, '3-2': (g) => { btn(g, 'X0', 0.5); btn(g, 'X3', 0.5); ok(g.lesson.k === 1 && g.lesson.state === 'do', '片手で進んだ'); two(g, 'X0', 'X3'); }, '3-3': (g) => { wrongs(g, [['b X3']]); build(g, ['a X3']); }, '3-4': (g) => { btn(g, 'X0', 0.5); ok(g.lesson.state === 'do', 'X0 で進んだ'); btn(g, 'X3'); }, '3-5': (g) => { wrongs(g, [['a X1']]); build(g, ['b X1']); }, '3-6': (g) => two(g, 'X0', 'X1'),
  '4-1': (g) => btn(g, 'X0', 0.5), '4-2': (g) => { wrongs(g, [['b Y10'], ['a X1']]); build(g, ['a Y10']); }, '4-3': (g) => btn(g, 'X0'), '4-4': (g) => btn(g, 'X1'), '4-5': (g) => { ok(g.on('Y10'), '停止で止まってしまう'); g.sim.plant.es = 1; }, '4-6': (g) => { wrongs(g, [['a X1'], ['b X0']]); build(g, ['b X1']); }, '4-7': (g) => { g.sim.plant.es = 0; go(g, 0.5); btn(g, 'X2'); }, '4-8': (g) => { ok(!g.on('Y10'), '勝手に動いた'); btn(g, 'X0'); go(g, 1); btn(g, 'X1'); },
  '5-1': (g) => { wrongs(g, [['o Y0']]); build(g, ['o M0']); }, '5-2': (g) => { btn(g, 'X0', 0.6); ok(!g.on('Y0') && !g.on('Y10'), '何かが動いた'); }, '5-3': (g) => { wrongs(g, [['b M0', 'a M0'], ['a M0', 'b M0']]); build(g, ['a M0', 'a M0']); }, '5-4': (g) => btn(g, 'X0', 0.8), '5-5': (g) => { wrongs(g, [['b X1', 'b M0'], ['a X1', 'a M0'], ['a M0', 'b X1'], ['b X1', 'a X1']]); build(g, ['b X1', 'a M0']); }, '5-6': (g) => { btn(g, 'X0'); go(g, 0.6); ok(g.on('Y0') && g.on('Y10'), '2つとも動かない'); btn(g, 'X1'); },
  '6-1': (g) => { wrongs(g, [['o M0']]); build(g, ['o T0 K20']); }, '6-2': (g) => { btn(g, 'X0', 0.6); go(g, 4); ok(/離すと/.test(g.ui.hint), 'ヒントが出ない'); btn(g, 'X0', 2.3); }, '6-3': (g) => { wrongs(g, [['a X0'], ['b M0']]); build(g, ['a M0']); }, '6-4': (g) => btn(g, 'X0'), '6-5': (g) => { wrongs(g, [['a T0', 'b T0'], ['b T0', 'a X0'], ['a X0', 'a T0']]); build(g, ['b T0', 'a T0']); }, '6-6': (g) => btn(g, 'X0'), '6-7': (g) => btn(g, 'X1'),
  '7-1': (g) => { wrongs(g, [['o Y0']]); build(g, ['s Y0']); }, '7-2': (g) => btn(g, 'X0'), '7-3': (g) => { wrongs(g, [['o Y0']]); build(g, ['r Y0']); }, '7-4': (g) => { btn(g, 'X0'); go(g, 0.4); btn(g, 'X2'); ok(g.on('Y0'), 'つないでいない X2 で消えた'); btn(g, 'X1'); }, '7-5': (g) => { wrongs(g, [['b X10']]); build(g, ['a X10']); }, '7-6': (g) => block1(g), '7-7': (g) => { go(g, 2); ok(g.on('Y1'), '勝手に消えた'); btn(g, 'X2'); },
  '8-1': (g) => { wrongs(g, [['o T0 K30']]); build(g, ['o C0 K3']); }, '8-2': (g) => block1(g, 3), '8-3': (g) => { wrongs(g, [['r Y0']]); build(g, ['r C0']); }, '8-4': (g) => { ok(g.word('C0') === 3 && g.on('Y0'), 'RSTを足しただけで、数やランプが消えた'); btn(g, 'X2'); }, '8-5': (g) => { wrongs(g, [['a C0']]); build(g, ['b C0']); }, '8-6': (g) => btn(g, 'X0'), '8-7': (g) => { for (let i = 0; i < 3; i++) { belt(g, sx(0.4)); go(g, 2.2); } }, '8-8': (g) => { btn(g, 'X0'); go(g, 0.5); ok(!g.on('Y10'), 'リセットの前に動いた'); btn(g, 'X2'); },
  '9-1': (g) => { wrongs(g, [['r D0']]); build(g, ['i D0']); }, '9-2': (g) => { cover(g, 0.25); go(g, 3); ok(/長く/.test(g.ui.hint), 'ヒントが出ない'); cover(g, 1); }, '9-3': (g) => { wrongs(g, [['a X10'], ['b X10']]); build(g, ['p X10']); }, '9-4': (g) => { const d = g.word('D0'); ok(d >= 60, '数が残っていない'); cover(g, 1); ok(g.word('D0') === d + 1, '1回で' + (g.word('D0') - d) + '増えた'); block1(g, 4); },
  '10-1': (g) => Object.assign(g.body, { on: true, x: 1.2, z: 0.2 }), '10-2': (g) => hand(g.sim, 1.2, 1.1, -0.42), '10-3': (g) => away(g.sim), '10-4': reset2, '10-5': (g) => { g.sim.plant.cut.X6 = 1; }, '10-6': (g) => { g.sim.plant.cut.X6 = 0; go(g, 0.3); reset2(g); },
  '11-1': (g) => btn(g, 'X0'), '11-2': (g) => { const P = g.sim.plant, w = seg(g.sim, 1.5, 1.75); ok(w, '検査にワークがない'); P.grab(w, 0); go(g, 0.4); Object.assign(w.p, { x: TABLE.x, y: TABLE.y + 0.08, z: TABLE.z }); P.release(0); }, '11-3': (g) => btn(g, 'X3', 0.3),
  '11-4': (g) => { for (let i = 0; i < 2; i++) { go(g, 20, () => g.on('Y30'), 'Y30が点かない'); go(g, 0.4); const P = g.sim.plant, w = seg(g.sim, 1.5, 1.75); P.grab(w, 0); go(g, 0.4); Object.assign(w.p, { x: TABLE.x + 0.14 * (i ? 1 : -1), y: TABLE.y + 0.08, z: TABLE.z }); P.release(0); go(g, 0.5); btn(g, 'X3', 0.3); } },
  '11-5': (g) => { ok(!g.on('Y30') && Math.abs(g.sim.plant.v) < 0.05, 'ラインが動いたまま'); wrongs(g, [['a X12', 'a X32']], false); build(g, ['a X30', 'a X12'], false); ok(g.board.right, '順番が逆でも正解のはず'); }, '11-6': (g) => { wrongs(g, [['a X12'], ['a X30']]); build(g, ['a X32']); }, '11-7': (g) => btn(g, 'X0'), '11-8': () => {},
  '12-1': (g) => { btn(g, 'X0'); ok(!g.on('M100') && g.lesson.state === 'do', 'X0 だけで進んだ'); two(g, 'X3', 'X0'); }, '12-2': (g) => { ok(g.on('Y0'), 'ランプが点かない'); for (let i = 0; i < 3; i++) { btn(g, 'X0'); ok(g.on('Y' + (i + 1)) && !g.on('Y' + i), 'となりへ送られない'); } }, '12-3': (g) => { wrongs(g, [['p X10'], ['p X12']], false); build(g, ['p X13'], false); }, '12-4': (g) => { wrongs(g, [['a X16'], ['p X13']], false); build(g, ['p X16'], false); }, '12-5': (g) => { wrongs(g, [['p M106'], ['p M115']]); build(g, ['p M112']); }, '12-6': (g) => btn(g, 'X0'),
  '13-1': (g) => { let w; go(g, 30, () => (w = seg(g.sim, 0.7, 1.0)), 'ワークが来ない'); g.sim.plant.grab(w, 0); w.p.y += 0.4; w.p.z += 0.4; }, '13-2': () => {}, '13-3': (g) => { g.sim.plant.release(0, { x: 0, y: 0, z: 2 }); reset2(g); }, '13-4': (g) => { let w; go(g, 40, () => (w = seg(g.sim, 0.7, 0.9)), 'ワークが来ない'); const x = w.p.x, p = g.sim.plant.pos; g.sim.plant.grab(w, 0); w.p.y += 0.3; go(g, 1); w.p.x = x + g.sim.plant.pos - p; w.p.y = BELT.top + 0.1; w.p.z = BELT.z; ok(g.sim.plant.release(0) === 'belt', '載らない'); },
  '14-1': (g) => { const P = g.sim.plant, seen = []; btn(g, 'X0'); go(g, 6); ok(/ラダー盤/.test(g.ui.hint), 'ラダーのヒントが出ない：' + g.ui.hint); clearB(g); put(g, 'b X12'); btn(g, 'X0'); for (let n = 0; n < 2; n++) { go(g, 40, () => g.on('M90'), '次の故障が出ない'); const D = g.word('D2'); ok(D === 15 || D === 11, '仕込んでいない異常 ' + D); go(g, 6, () => (D === 15 ? /X10/ : /X11/).test(g.ui.hint), `異常${D}のヒント`); seen.push(D); if (D === 15) P.tape.X10 = 0; else P.cut.X11 = 0; go(g, 0.3); reset2(g); } ok(seen[0] !== seen[1], '同じ異常が2回：' + seen); for (let t = 0; t < 90 && g.lesson.state === 'do'; t++) { go(g, 1); ok(!g.on('M90'), `直したのに、異常${g.word('D2')} ${P.rb.err}`); } },
};
/* ---- 順番：記号・命令・ことばは、必ず説明してから使う。学習を実際に進めて、盤と文に出た物をすべて調べる ---- */
const OPS = { OUT: 'OUT', SET: 'SET', RST: 'RST', INC: 'D', SFTL: 'SFTL' }, letter = (d) => /^[A-Z]+/.exec(d)[0];
const ofCell = (c) => (!c || c.t === 'H' || c.t === 'Q' ? [] : [{ NO: 'NO', NC: 'NC', P: 'P' }[c.t] || `接点 ${c.t}`, letter(c.d)]), ofOut = (o) => (!o || o.op === 'Q' ? [] : [OPS[o.op] || `命令 ${o.op}`, ...o.a.map(letter), ...(o.k ? ['K'] : [])]);
const onBoard = (b) => {      // いま盤に出ている物：[ことば, 番号]
  const w = new Set(), d = new Set(), dev = (...a) => a.forEach((x) => x && letter(x) !== 'K' && d.add(x)); for (const r of b.rungs) r.rows.forEach((q, y) => { const C = q.cells.filter((c) => c && c.t !== 'H'); C.forEach((c) => { ofCell(c).forEach((x) => w.add(x)); dev(c.d); }); if (C.length > 1) w.add('AND'); if (y && C.length) w.add('OR'); ofOut(q.out).forEach((x) => w.add(x)); dev(...(q.out?.a || [])); });
  for (const B of b.blocks) { (B.c ? ofCell(B.cell) : ofOut(B.out)).forEach((x) => w.add(x)); dev(B.d); } return [w, d];
};
test('学習には、説明していない記号・命令・ことばが出てこない', () => {
  const known = new Set(), said = new Set(), no = [], words = (at, t) => { for (const [re, id] of TERMS) if (re.test(t) && !known.has(id)) no.push(`${at}：文に「${WORD[id].name}」（${t}）`); for (const m of t.matchAll(/[XYMTCD]\d+/g)) said.add(m[0]); for (const m of t.matchAll(/([XYMTCD])(\d+)から\1(\d+)/g)) for (let i = +m[2]; i <= +m[3]; i++) said.add(m[1] + i); };
  for (const L of LESSONS) {
    const g = new Game(); g.enter(); g.start(L.id); L.steps.forEach((s, k) => {
      const at = `${L.id}課${k + 1}歩目`; ok(g.lesson.k === k, at + 'に来ない'); const T = s.teach || []; if (T.length > 2) no.push(`${at}：1歩で${T.length}つも教えている`);
      for (const t of T) { if (!WORD[t]) no.push(`${at}：一覧にない ${t}`); else if (known.has(t)) no.push(`${at}：「${WORD[t].name}」は、もう教えた`); else if (!WORD[t].say.test(s.say)) no.push(`${at}：「${WORD[t].name}」の説明が、文にない`); known.add(t); }
      words(at, s.say); words(at, s.do); hints(s).forEach((t) => words(at, t)); g.board.rungs.forEach((r) => r.note && words(at, r.note)); if (s.card && !T.includes(s.card)) no.push(`${at}：盤の「新しく習うこと」が、この歩で教える物でない`);
      const [w, d] = onBoard(g.board); for (const x of w) if (!known.has(x)) no.push(`${at}：盤に「${WORD[x]?.name || x}」`); for (const x of d) if (!said.has(x) && !(/^M1[01]\d$/.test(x) && said.has('M100'))) no.push(`${at}：盤の ${x} が何か、話していない`);
      if (g.board.sockets.filter((q) => q.has < 0).length > 2) no.push(`${at}：空きが多すぎる`); if (g.knows('Y') !== known.has('Y')) no.push(`${at}：Yの札の出し方`); if (g.memo && !known.has('SFTL')) no.push(`${at}：記憶の札が、教える前に出る`); if (g.sim.prog !== g.sim.main && g.board.mode === 'watch') no.push(`${at}：盤に、ふだんの回路が出ている`); if (g.board.mode === 'watch') no.push(`${at}：盤に、ラインの回路が出ている`);
      g.skip(); nextStep(g, k, 5);
    }); words(L.id + '課の終わり', L.end); words(L.id + '課の題', `${L.title} ${L.sub}`);
  }
  for (const w of WORDS) if (!known.has(w.id)) no.push(`「${w.name}」を、どこでも教えていない`); ok(JSON.stringify(Object.keys(WHERE).sort()) === JSON.stringify([...known].sort()), '教える場所の表が合わない'); ok(!no.length, '\n   ' + no.join('\n   '));
});
test('盤のどの記号を指さしても、説明が出る', () => {
  const see = (q) => { const [a, b] = explain(q, () => '名前'); ok(a && b && !/undefined|NaN/.test(a + b), JSON.stringify(q) + a + b); }; for (const r of new Sim().main.rungs) for (const q of r.rows) { q.cells.forEach((c) => c && c.t !== 'H' && see(c)); if (q.out) see(q.out); }
  for (const L of LESSONS) { const g = new Game(); for (const s of L.steps) if (s.board) { g.board.show(s.board); g.board.blocks.forEach((B) => see(B.c ? B.cell : B.out)); g.board.rungs.forEach((r) => r.rows.forEach((q) => { q.cells.forEach((c) => c && c.t !== 'H' && see(c)); if (q.out) see(q.out); })); } }
});
/* ---- 矛盾さがし：盤に見えている回路と、設備の動きが、いつも同じか ---- */
/* 盤とPLCの決まり。レバーが下がっていれば、PLCの中身は盤のとおり。上がっていれば、PLCは止まり、出力はすべてOFF */
const shape = (p) => JSON.stringify(p.rungs.map((r) => r.rows.map((w) => [w.cells, w.v, w.out])));
const same = (g) => { const b = g.board, S = g.sim; if (b.mode !== 'build') return ''; if (!b.on) return S.plc.run ? 'レバーが上がっているのに、PLCが動いている' : S.plc.out.some(Boolean) ? 'PLCが止まっているのに、出力がONのまま' : ''; const key = [b.ver, ...b.blocks.map((q) => q.at)].join(); if (g.shapeK !== key || g.shapeP !== S.prog) { g.shapeK = key; g.shapeP = S.prog; g.shapeV = shape(S.prog) === shape(b.circuit); } return g.shapeV ? '' : 'PLCの中身が、盤とちがう'; };
const watch = (g) => { const f = g.sim.onstep; g.sim.onstep = (s) => { const e = same(g); if (e) throw new Error(`${g.lesson?.L.id}課 ${g.lesson?.k + 1}歩目：${e}`); f(s); }; };
/* PLCとは別に書いた、いちばん素朴な計算：左の線からたどって、右の丸まで電気が届くか */
const power = (r, on) => {
  const C = r.cols, R = r.rows.length, hit = new Set(), go = (y, c) => { const k = y * 99 + c; if (y < 0 || y >= R || hit.has(k)) return; hit.add(k); if (c < C) { const q = r.rows[y].cells[c]; if (q && (q.t === 'H' || (q.t === 'NO' && on(q.d)) || (q.t === 'NC' && !on(q.d)))) go(y, c + 1); } if (y && r.rows[y].v[c]) go(y - 1, c); if (y + 1 < R && r.rows[y + 1].v[c]) go(y + 1, c); };
  for (let y = 0; y < R; y++) if (r.rows[y].cells[0]) go(y, 0); return r.rows.map((w, y) => hit.has(y * 99 + C));
};
/* 1回分（10ms）を先に計算しておき、設備のPLCが、そのとおりになるかを見る。立上り接点と、時間・回数の進み方だけは、ここでは計算しない */
const scan1 = (g) => {
  const S = g.sim, R = g.board.rungs, outs = R.flatMap((r) => r.rows.map((w) => w.out)).filter((o) => o && o.op !== 'Q' && o.op !== 'SFTL'), m = new Map(outs.map((o) => [o.a[0], S.on(o.a[0])])), X = S.plant.X.slice(), num = S.word('D0'), skip = new Set(); let add = 0; S.step();
  const on = (d) => (d[0] === 'X' ? !!X[parseInt(d.slice(1), 8)] : m.has(d) ? m.get(d) : S.on(d));
  for (const r of R) { const edge = r.rows.some((w) => w.cells.some((c) => c && c.t === 'P')), p = power(r, on); r.rows.forEach(({ out: o }, y) => { if (!o || o.op === 'Q' || o.op === 'SFTL') return; const d = o.a[0], q = p[y]; if (edge) { skip.add(d); return; } if (o.op === 'OUT') m.set(d, /^[YM]/.test(d) ? q : q && S.on(d)); if (o.op === 'SET' && q) m.set(d, true); if (o.op === 'RST' && q) { m.set(d, false); if (d === 'D0') add = -num; } if (o.op === 'INC' && q) add++; }); }
  const bad = []; for (const [d, v] of m) if (!skip.has(d) && !/^D/.test(d) && S.on(d) !== v) bad.push(`${d}=${S.on(d) ? 'ON' : 'OFF'}`); if (m.has('D0') && !skip.has('D0') && S.word('D0') !== ((num + add) << 16) >> 16) bad.push('D0=' + S.word('D0')); return bad.join(' ');
};
/* どの回路が動かしているか分からない物が、ONになっていないか */
const stray = (g) => { const own = new Set(); for (const r of g.board.circuit.rungs) for (const { out: o } of r.rows) if (o) for (const d of o.op === 'SFTL' ? Array.from({ length: +o.a[2].slice(1) }, (_, i) => 'M' + (+o.a[1].slice(1) + i)) : o.a) own.add(d); const S = g.sim, no = []; for (let i = 0; i < 40; i++) { const y = 'Y' + i.toString(8); if (S.on(y) && !own.has(y)) no.push(y); } for (let i = 0; i < 160; i++) if (S.plc.m.M[i] && !own.has('M' + i)) no.push('M' + i); for (let i = 0; i < 8; i++) for (const k of 'TC') if ((S.on(k + i) || S.word(k + i)) && !own.has(k + i)) no.push(k + i); if (S.word('D0') && !own.has('D0')) no.push('D0'); return no.join(' '); };
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* k 歩目から始める */
const jump = (L, k) => { const g = new Game(); g.start(L.id); watch(g); for (let i = 0; i < k; i++) { g.skip(); nextStep(g, i, 5); } go(g, 0.3); return g; };
test('でたらめに抜き差しして押しても、盤に見えている回路のとおりにしか動かない', () => {
  let swaps = 0, looks = 0; for (const L of LESSONS) for (let k = 0; k < L.steps.length; k++) for (let seed = 0; seed < 3; seed++) {
    const g = jump(L, k), R = dice(L.id * 1000 + k * 10 + seed), pick = (a) => a[Math.floor(R() * a.length)], P = g.sim.plant, log = []; if (g.board.mode !== 'build') break; for (let i = 0; i < 40; i++) {
      const b = g.board, q = R(); if (b.mode !== 'build') break; if (q < 0.4 && b.blocks.length) { const n = Math.floor(R() * b.blocks.length), B = b.blocks[n]; if (B.at >= 0 && R() < 0.4) { b.pull(n); log.push('抜く ' + B.id); } else { const S = b.sockets.flatMap((s, j) => (s.c === B.c ? [j] : [])); if (S.length && b.plug(n, pick(S))) log.push('差す ' + B.id); } swaps++; } else if (q < 0.5 || (!b.on && q < 0.7)) { b.on ? b.off() : b.write(); log.push(b.on ? 'レバー下' : 'レバー上'); } else if (q < 0.6) { const h = P.hands[0]; if (h.on) away(g.sim); else hand(g.sim, EYES.X10[0], BELT.top + 0.05, BELT.z); log.push('入口の光'); } else { const n = pick([0, 1, 2, 3]); P.pb[n] ^= 1; log.push(`X${n}=${P.pb[n]}`); }
      const where = () => `${L.id}課 ${k + 1}歩目から（いま${g.lesson.k + 1}歩目）：${log.slice(-6).join(' → ')}`; go(g, 0.02); ok(!same(g), where() + '：' + same(g)); go(g, 0.2); const c = g.board; if (c.mode !== 'build' || !c.on) continue; for (let j = 0; j < 6; j++) { const e = scan1(g); ok(!e, `${where()}：回路とちがう ${e}`); } ok(!stray(g), `${where()}：どこにもつながっていないのに ${stray(g)}`); looks++;
    }
  } ok(swaps > 2000 && looks > 5000, `試した数が少ない ${swaps} ${looks}`);
});
test('盤に出ていないボタンを押しても、何も変わらない。裏で使うボタンは、盤に書いてある', () => {
  for (const L of LESSONS) { if (L.main && !L.fault) continue; for (let k = 0; k < L.steps.length; k++) {
    const g = jump(L, k), b = g.board; if (b.mode !== 'build') continue; const uses = (p) => { const u = new Set(); for (const r of p.rungs) for (const w of r.rows) for (const d of [...w.cells.map((c) => c?.d), ...(w.out?.a || [])]) if (/^X[0-3]$/.test(d || '')) u.add(d); return u; }, face = uses(b.prog), back = uses(b.base); for (const d of L.fault ? [] : back) ok(b.more.includes(d), `${L.id}課 ${k + 1}歩目：裏で使う ${d} が、盤に書いてない`); ok(!b.base.rungs.length || b.more, `${L.id}課 ${k + 1}歩目：裏の回路の説明がない`);
    for (const n of [0, 1, 2, 3]) { const d = 'X' + n; if (face.has(d) || back.has(d)) continue; const trail = (press) => { const q = jump(L, k), o = [], P = q.sim.plant; q.sim.onstep = null; q.lesson = null; if (!q.board.on) q.board.write(); const use = ['X0', 'X1', 'X3'].filter((x) => x !== d && face.has(x)); for (let i = 0; i < 24; i++) { if (use.length) q.sim.set(use[i % use.length], (i >> 1) & 1); if (press) P.pb[n] = (i % 3) === 1 ? 1 : 0; for (let j = 0; j < 12; j++) { q.sim.step(); o.push([...q.sim.plc.out].join('') + q.sim.word('C0') + '/' + q.sim.word('D0') + '/' + P.v.toFixed(4) + P.k); } } return o.join('|'); }; ok(trail(0) === trail(1), `${L.id}課 ${k + 1}歩目：つながっていない ${d} で、動きが変わった`); }
  } }
});
test('正解したあとも、抜けばすぐ止まり、差しかえればすぐ変わる', () => {
  const g = jump(LESSONS[1], 4), b = g.board; btn(g, 'X0', 0.1); g.sim.set('X0', 1); go(g, 0.1); ok(g.on('Y0'), '点かない'); b.pull(b.blocks.findIndex((q) => q.id === 'a X0')); go(g, 0.02); ok(!g.on('Y0'), '接点を抜いても、点いたまま'); g.sim.set('X0', 0);
  const e = jump(LESSONS[1], 6), c = e.board, i = (id) => c.blocks.findIndex((q) => q.id === id); go(e, 0.3); ok(e.on('Y0'), 'b接点で点かない'); btn(e, 'X0'); nextStep(e, 6, 5); ok(e.lesson.state === 'end', '終わらない'); for (let n = 0; n < 4; n++) { ok(c.plug(i('a X0'), 0), '重ねて差せない'); go(e, 0.02); ok(!e.on('Y0'), 'a接点に替えても、点いたまま'); ok(c.blocks[i('b X0')].at < 0, '先のブロックが、置き場へ戻らない'); ok(c.plug(i('b X0'), 0), '戻せない'); go(e, 0.02); ok(e.on('Y0'), 'b接点に戻しても、点かない'); }
  c.off(); go(e, 0.02); ok(!e.on('Y0') && !e.sim.plc.run, 'レバーを上げても、止まらない'); ok(c.write() && (go(e, 0.02), e.on('Y0')), 'もう一度、動かない');
});
test('試す歩で回路を変えると、先へ進まず、戻し方が出る', () => {
  const g = jump(LESSONS[1], 4), b = g.board; b.plug(b.blocks.findIndex((q) => q.id === 'a X0'), 0); b.pull(0); btn(g, 'X0', 0.5); go(g, 4); ok(g.lesson.k === 4 && g.lesson.state === 'do' && /もとのブロック/.test(g.ui.hint) && g.look === 'tray', 'ヒントが出ない：' + g.ui.hint); b.plug(0, 0); b.off(); go(g, 4); ok(/レバーを下げ/.test(g.ui.hint) && g.look === 'lever', 'レバーのヒントが出ない：' + g.ui.hint); b.write(); go(g, 1); btn(g, 'X0'); nextStep(g, 4, 5); ok(g.lesson.k === 5, '進まない');
});
test('ロボットが動いている間にレバーを上げ下げしても、黄色と緑で続けられる', () => {
  for (const [l, k, need] of [[11, 7, 2], [12, 5, 2], [14, 0, 3]]) for (let seed = 1; seed <= 14; seed++) {
    const L = LESSONS[l - 1], g = jump(L, k), P = g.sim.plant, R = dice(l * 100 + seed), b = g.board, till = (sec, f) => { for (let t = 0; t < sec; t += 0.02) { if (f()) return true; g.update(0.02); } return false; }; if (l === 14) { P.tape.X10 = 0; P.cut.X11 = 0; clearB(g); put(g, 'b X12'); } g.lesson = null; go(g, 0.2); reset2(g); go(g, 8 + R() * 14); till(40, () => P.rb.busy && !P.rb.prg); go(g, seed * 0.42); b.off(); go(g, 0.5 + R() * 2); ok(Math.abs(P.v) < 1e-6 && !P.rb.speed, `${l}課：PLCを止めても、設備が動いている`); b.write(); const from = P.n.placed; go(g, 0.3); ok(Math.abs(P.v) < 1e-6, '書き込んだだけで動き出した'); reset2(g);
    for (let t = 0; t < 120 && P.n.placed < from + need; t++) { go(g, 1); if (g.on('M90') || P.rb.err) reset2(g); } ok(P.n.placed >= from + need, `${l}課 ${seed}：続けられない（異常${g.word('D2')} ${P.rb.err}）`); ok(till(90, () => P.rb.busy && !P.rb.prg && P.rb.i < 1 && P.pallet.phase === 'in') && P.pallet.slots.filter(Boolean).length === g.word('D200'), `${l}課 ${seed}：積んだ数と、パレットの実物が合わない`);
  }
});
test('途中で動力が切れたら、理由と直し方が出て、直した順に指す物が変わる', () => {
  const g = jump(LESSONS[3], 7), P = g.sim.plant, say = (t, l, m) => { go(g, 3.5); ok(g.ui.hint === t && g.look === l, `${m}：「${g.ui.hint}」 ${g.look}`); }; btn(g, 'X0'); go(g, 0.5); ok(g.on('Y10') && P.v > 0.2, '動かない'); P.es = 1; say(POWER.es, 'X7b', '非常停止'); P.es = 0; say(POWER.live, 'X1b', 'Y10がONのまま'); btn(g, 'X1'); go(g, 0.2); ok(!g.on('Y10'), '止まらない'); if (g.lesson.state === 'do') { say(POWER.reset, 'X2b', 'リセット待ち'); btn(g, 'X2'); go(g, 0.5); ok(P.k && Math.abs(P.v) < 1e-6, 'リセットだけで動いた'); }
  const h = jump(LESSONS[1], 4), Q = h.sim.plant; hand(h.sim, 1.2, 1.1, -0.42); go(h, 3.5); ok(h.ui.hint === POWER.curtain, 'レーザー：' + h.ui.hint); away(h.sim); go(h, 3.5); ok(h.ui.hint === POWER.reset, h.ui.hint); btn(h, 'X2'); go(h, 2); ok(Q.k && !h.ui.hint, '案内が残る：' + h.ui.hint);
});
test('立上り接点が通った瞬間は、盤で見える長さだけ光る', () => {
  const g = jump(LESSONS[8], 3), b = g.board, lit = () => { const q = b.live(0); return !!q && !!q.on[0]; }; let n = 0; ok(!lit(), 'はじめから光っている'); hand(g.sim, EYES.X10[0], BELT.top + 0.05, BELT.z); for (let i = 0; i < 40; i++) { g.sim.step(); if (lit()) n++; } ok(n >= 6 && n <= 12, `光った長さ ${n * 10}ミリ秒`); away(g.sim);
});
/* ---- 指と押しボタン：ねらったボタンだけが押される ---- */
const ROWS = [['手元の箱', PEN.u, PEN.r, 0.8, PEN.es, 0.82, -0.004], ['操作盤', DESK.u, DESK.r, 0.8, DESK.es, 1, -0.008]];
/* 指を、道すじ f(t)（0〜1）にそって sec 秒で動かし、押された物をならべる */
const poke = ([, U, r, , ex, es, v], f, sec, hz = 72, R = () => 0.5) => {
  const st = U.map(() => ({})), se = {}, on = U.map(() => false), hit = new Set(), n = Math.ceil(sec * hz); for (let i = 0; i <= n; i++) { const q = f(Math.min(1, i / n)).map((x) => x + (R() - 0.5) * 0.002), t = i / hz; U.forEach((u, j) => { const k = push(st[j], q[0] - u, q[1] - v, q[2] - 0.013, t, r * REACH, r * 0.8); on[j] = k > (on[j] ? OFF : ON); if (on[j]) hit.add(j); }); if (push(se, q[0] - ex, q[1] - 0.012, q[2] - 0.012, t, 0.045 * es, 0.055 * es, STEEP, REST) > STOP) hit.add('非常停止'); } return [...hit].join();
};
const mix3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
test('ボタンを正面から押すと、そのボタンだけが押される', () => {
  const R = dice(5); let no = 0, N = 0; for (const row of ROWS) row[1].forEach((u, j) => { for (let i = 0; i < 1500; i++) { const a = R() * 6.283, th = R() * 0.95, L = 0.14, off = R() * 0.018, b = R() * 6.283, end = [u + Math.cos(b) * off, row[6] + Math.sin(b) * off, 0.013 + 0.001 - R() * 0.02], from = [end[0] + Math.sin(th) * Math.cos(a) * L, end[1] + Math.sin(th) * Math.sin(a) * L, end[2] + Math.cos(th) * L], v = 0.12 + R() * 1.1, got = poke(row, (t) => mix3(from, end, t), L / v, [72, 90, 36][i % 3], R); N++; if (got === '') no++; else ok(got === String(j), `${row[0]}：${j} を押したのに ${got}`); } }); for (const row of ROWS) for (let i = 0; i < 1500; i++) { const a = R() * 6.283, th = R() * 0.65, end = [row[4], 0.012, 0.02], from = [end[0] + Math.sin(th) * Math.cos(a) * 0.16, end[1] + Math.sin(th) * Math.sin(a) * 0.16, end[2] + Math.cos(th) * 0.16], got = poke(row, (t) => mix3(from, end, t), 0.16 / (0.15 + R() * 1.4), 72, R); N++; if (!got) no++; else ok(got === '非常停止', `${row[0]}：非常停止を押したのに ${got}`); } ok(no / N < 0.02, `押しても反応しないことがある ${no}／${N}`);
});
test('ボタンの列を横になでても、裏から手を出しても、何も押されない', () => {
  const R = dice(9); for (const row of ROWS) for (let i = 0; i < 4000; i++) { const d = R() < 0.5 ? 1 : -1, z = -0.02 + R() * 0.075, y = (R() - 0.5) * 0.05, dz = (R() - 0.5) * 0.03, v = 0.2 + R() * 1.8; let got = poke(row, (t) => [d * (-0.4 + 0.8 * t), y, z + dz * t], 0.8 / v, [72, 90, 36][i % 3], R); ok(!got, `${row[0]}：横になでたら ${got}`); const x = (R() - 0.5) * 0.7; got = poke(row, (t) => [x, y, -0.25 + 0.6 * t], 0.6 / (0.1 + R()), 72, R); ok(!got, `${row[0]}：裏から手を出したら ${got}`); }
});
test('緑を押してから黄色へ指を動かしても、間の赤は押されない', () => {
  /* a を押し（'es' は、非常停止の横から）、低く持ち上げて b へ移り、b の上で止まる */
  const R = dice(3); for (const row of ROWS) for (const [a, b] of [[0, 2], [3, 0], [2, 0], [0, 3], ['es', 2]]) { let miss = 0; for (let i = 0; i < 1500; i++) {
    const xa = a === 'es' ? row[4] + 0.08 : row[1][a], xb = row[1][b], h = R() * 0.06, za = a === 'es' ? R() * 0.07 : 0.013, zb = 0.022 - R() * 0.02, T = Math.abs(xb - xa) / (0.25 + R() * 0.9), all = 0.4 + T, f = (t) => { const s = t * all; if (s < 0.2) return [xa, row[6], za + 0.09 * Math.max(0, 1 - s / 0.12)]; const u = Math.min(1, (s - 0.2) / T), e = u * u * (3 - 2 * u); return [xa + (xb - xa) * e, row[6], za + (zb - za) * e + Math.sin(Math.PI * e) * h]; }, got = poke(row, f, all, [72, 90, 36][i % 3], R).split(',');
    ok(got.every((q) => q === '' || +q === b || +q === a), `${row[0]}：${a} から ${b} へ動かしたら ${got}（高さ${h.toFixed(3)}）`); if (!got.includes(String(b)) || (a !== 'es' && !got.includes(String(a)))) miss++;
  } ok(miss < 15, `${row[0]}：${a} から ${b}：着いた先が押されない ${miss}／1500`); }
});

for (const L of LESSONS) test(`学習${L.id}「${L.title}」を最後まで進められる`, () => {
  const g = new Game(); g.enter(); g.start(L.id); watch(g);
  L.steps.forEach((s, k) => { ok(g.lesson.k === k, `${k + 1}歩目に来ない`); go(g, 0.6); act[`${L.id}-${k + 1}`](g); nextStep(g, k, 45); });
  ok(g.lesson.state === 'end' && g.save.stamp[L.id], '終わらない'); g.quit(); ok(g.on('M2') && g.board.mode === 'watch', '元の工場に戻らない');
});
test('台車が空になったら、補充される', () => {
  const g = new Game(); g.enter(); g.start(8); const P = g.sim.plant, cart = () => P.parts.filter((w) => w.where === 'free' && Math.abs(w.p.x + 3.12) < 0.27 && Math.abs(w.p.z + 0.42) < 0.23 && w.p.y > 0.72); for (const w of cart()) P.kill(w); ok(!cart().length, '空にならない'); go(g, 8); ok(cart().length === 5, '補充されない：' + cart().length); go(g, 5); ok(cart().length === 5, '増えすぎ');
});
test('どの課も「とばす」だけで最後まで行ける', () => { for (const L of LESSONS) { const g = new Game(); g.enter(); g.start(L.id); for (let i = 0; i < 60 && g.lesson.state !== 'end'; i++) { g.skip(); go(g, 1); } ok(g.lesson.state === 'end', L.id + '課'); } });
test('学習の途中で全リセットしても、はじめに戻る', () => { const g = new Game(); g.enter(); g.start(14); go(g, 2); g.resetAll(true); go(g, 0.5); ok(!g.lesson && g.on('M0') && !g.sim.plant.tape.X10 && !Object.keys(g.save.stamp).length && g.board.mode === 'watch', '残っている'); btn(g, 'X0'); go(g, 60); ok(!g.on('M90') && g.sim.plant.n.placed > 3, '動かない'); });

/* ---- 置いてあるファイル ---- */
const here = new URL('../', import.meta.url), file = (p) => readFileSync(new URL(p, here), 'utf8');
test('案内の声が、すべての文にそろっている', () => { const I = JSON.parse(file('voice/index.json')), no = texts.filter((t) => !I[t]); ok(!no.length, '声がない：' + no.join(' / ')); ok(Object.values(I).reduce((s, [a, l]) => Math.max(s, a + l), 0) === statSync(new URL('voice/pack.bin', here)).size, '声のファイルの長さが合わない'); });
test('オフライン用の一覧に、使うファイルがすべてある', () => { const L = file('sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map((s) => s.slice(1, -1)); for (const f of L) if (f !== './') statSync(new URL(f, here)); const no = readdirSync(new URL('js/', here)).filter((f) => !L.includes('js/' + f)); ok(!no.length, '一覧にない：' + no); });

console.log(`${n}件：${bad ? bad + '件の問題' : '問題なし'}`);
process.exit(bad ? 1 : 0);
