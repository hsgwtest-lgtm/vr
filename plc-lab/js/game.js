// 全体の進行：ふだんの工場、全リセット、学習モード。描画は持たない
import { Sim, fromIL } from './sim.js';
import { Board } from './ladder.js';
import { LESSONS, WHERE, STOPPED, CHANGED, POWER } from './lessons.js';
import { LINE } from './programs.js';

export class Game {
  constructor(save = { stamp: {} }) {
    this.save = save; this.sim = new Sim(); this.board = new Board(this.sim); this.glass = false; this.touch = this.tip = ''; this.lesson = null; this.ver = 0; this.out = []; this.busy = false;
    this.sim.onstep = () => { this.board.peek(); const L = this.lesson; if (L && L.state === 'do' && L.step.tick && this.ready) L.step.tick(this, L.m); };
    this.ui = { mode: 'home' };
  }
  get body() { return this.sim.plant.body; }
  on(n) { return this.sim.on(n); }
  word(n) { return this.sim.word(n); }
  say(type, d) { this.out.push({ type, ...d }); }                   // 画面側への知らせ（音・案内ロボット）
  /* 入ったとき：もうラインが動いている */
  enter() { this.stop(); this.board.monitor(); this.sim.reset(true); this.mark(); }
  /* 全リセット：ワーク・設備・PLCの中身・故障・学習の途中を、すべてはじめに戻す。止まった状態で起動を待つ */
  resetAll(records) {
    this.stop(); this.board.monitor(); this.sim.reset(false); this.sim.run(100); this.glass = false;
    if (records) { this.save.stamp = {}; this.say('save'); }
    this.ui = { mode: 'home' }; this.mark(); this.say('reset');
  }
  mark() { this.ver++; }
  scene(opt) { this.sim.plant.reset(opt); this.sim.acc = 0; }
  /* そのことばを、もう習ったか（学習の外では、すべて見せる） */
  knows(word) { const A = this.lesson, w = WHERE[word]; return !A || !w || A.L.id > w[0] || (A.L.id === w[0] && A.k >= w[1]); }
  /* 回路を組み立てる歩か（空いた所に差す、レバーを下げる）。ちがえば、できた回路を試す歩 */
  get making() { const s = this.lesson?.step; return !!s && !!(s.make || s.board?.ans); }
  /* いま動いている回路が、この歩で見せたい回路か。差し替えて試すのは自由だが、先へ進むのは、もとの回路に戻してから */
  get ready() { const b = this.board, s = this.lesson?.step; return b.mode !== 'build' || !s || s.any || this.making || (b.on && b.right); }
  /* 学習の途中で、動力が切れてしまったとき：[何が起きたかと直し方, 指す所] */
  get halt() {
    const A = this.lesson, P = this.sim.plant, s = A?.step; if (!s || A.L.main || s.safe || P.k) return null; const b = s.at === 'board' ? 'b' : '';
    return P.es ? [POWER.es, 'X7' + b] : P.door > 0.04 ? [POWER.door, 'X5'] : P.cut.X6 ? [POWER.cut, 'plugX6'] : !P.curtain ? [POWER.curtain, 'X6'] : !P.zone ? [POWER.zone, ''] : this.on('Y10') && this.board.rungs.some((r) => r.rows.some((w) => w.cells.some((c) => c && c.d === 'X1'))) ? [POWER.live, 'X1' + b] : [POWER.reset, 'X2' + b];
  }
  /* 次に触る所。ブロックが正しくそろったらレバー、試す歩で回路がちがっていたらブロックを指す。歩の look は、進みぐあいで変わることもある */
  get look() {
    const u = this.ui, b = this.board, s = this.lesson?.step; if (u.mode !== 'lesson' || u.state === 'ok') return ''; const h = this.halt, l = typeof s.look === 'function' ? s.look(this) : s.look; if (h) return h[1]; if (b.mode !== 'build' || s.any) return l;
    if (this.making) return s.make && !b.right ? 'tray' : l === 'tray' && b.right && !b.on && !s.fits ? 'lever' : l; return !b.right ? 'tray' : !b.on ? 'lever' : l;
  }
  /* 「記憶の札」を見せてよいか */
  get memo() { const A = this.lesson; return !A || !!(A.L.memo || A.step?.memo); }

  /* ================= 学習モード ================= */
  start(id) {
    const L = LESSONS.find((l) => l.id === id); if (!L) return;
    this.lesson = { L, k: -1, state: '', m: {}, t: 0, ok: 0, hint: '' };
    const b = L.steps.findIndex((s) => s.board); this.board.rest(b < 0 ? 'この課では使いません。前もって入れてある回路で、動いています' : `${b + 1}歩目から使います。それまでは、前もって入れてある回路で動きます`);
    if (L.main) this.sim.reset(true, L.plant); else this.sim.reset(false, L.plant, fromIL(L.prog || ''));
    if (L.fault) { this.sim.press('X1'); this.sim.run(800); this.scene2(); }
    this.glass = !!L.glass || (L.id > 1 && this.glass && !L.fault);
    this.say('lesson', { id }); this.next();
  }
  scene2() { const P = this.sim.plant; P.n.placed = P.n.bad = P.n.rejNg = P.n.rejOk = P.n.fix = 0; }
  next() {
    const A = this.lesson; if (!A) return; A.k++; const s = A.L.steps[A.k];
    A.m = {}; A.t = 0; A.ok = 0; A.hint = ''; A.hintT = 0;
    if (!s) { A.state = 'end'; A.step = null; if (!this.save.stamp[A.L.id]) { this.save.stamp[A.L.id] = 1; this.say('save'); } this.ui = { mode: 'end', L: A.L, say: A.L.end }; this.mark(); this.say('end', { id: A.L.id, text: A.L.end }); return; }
    A.step = s; A.state = 'do'; this.t0 = 0; if (s.set) s.set(this, A.m);
    if (s.board) {
      const b = { ...s.board }; if (b.cut) b.base = LINE.replace(/\n# 終端にワークがない間だけ動く.*\n.*OUT Y10/, '');
      const n = A.L.steps.findIndex((q, i) => i > A.k && q.board), room = A.L.steps.slice(A.k, n < 0 ? undefined : n).some((q) => q.card);      // 次に盤が変わるまでに教える物があれば、その場所をあけておく
      this.board.show({ ...b, card: s.card, room });
    } else if (s.card) this.board.card = s.card;
    this.ui = { mode: 'lesson', L: A.L, k: A.k, n: A.L.steps.length, say: s.say, do: s.do, at: s.at, look: typeof s.look === 'function' ? s.look(this) : s.look, meter: s.meter, both: !!s.both, state: 'do' };
    this.mark(); this.say('step', { say: s.say, do: s.do });
  }
  /* とばす：組み立ての歩なら答えを差し、メガネの歩ならかけてから進む */
  skip() {
    const A = this.lesson; if (!A) return; if (A.state === 'end') return;
    const b = this.board, s = A.step; if (b.mode === 'build' && !s.any) { if (!b.right) b.solve(); if (!s.fits) b.write(); }
    if (A.step.look === 'glass') this.glass = true;
    A.state = 'ok'; A.ok = 0.6; this.ui.state = 'ok'; this.mark();
  }
  quit(mode = 'list') { const had = !!this.lesson; this.stop(); if (had) { this.board.monitor(); this.sim.reset(true); } this.say('quit'); this.ui = { mode }; this.mark(); }
  open() { if (!this.lesson) { this.ui = { mode: 'list' }; this.mark(); this.say('open'); } }
  close() { if (!this.lesson) { this.ui = { mode: 'home' }; this.mark(); } }
  stop() { this.lesson = null; }
  fixed() { const P = this.sim.plant; return (P.tape.X10 ? 0 : 1) + (P.cut.X11 ? 0 : 1) + (this.board.on && this.board.right ? 1 : 0); }

  update(dt) {
    this.sim.advance(dt);
    const A = this.lesson; if (!A || A.state === 'end') return;
    A.t += dt; this.t0 = A.t;
    if (A.state === 'ok') { A.ok -= dt; if (A.ok <= 0 && (!this.busy || A.ok < -6)) this.next(); return; }      // ボタンを押したまま、ブロックを持ったままの間は、盤を変えずに待つ（busy は手の側が知らせる）
    const s = A.step;
    if (s.count) { const c = s.count(this, A.m), v = c.join('/'); if (v !== this.ui.cnt) { this.ui.cnt = v; this.mark(); if (A.t > 0.5) this.say('count'); } }
    const go = this.ready; if (go && A.t > (s.teach ? 2 : 0.35) && s.done(this, A.m)) { A.state = 'ok'; A.ok = 1.3; A.hint = this.ui.hint = ''; this.ui.state = 'ok'; this.mark(); this.say('ok'); return; }
    const h = A.t < 1.5 ? '' : this.halt ? this.halt[0] : !go ? (this.board.right ? STOPPED : CHANGED) : (s.hint && s.hint(this, A.m)) || '';
    if (h !== A.pend) { A.pend = h; A.hintT = 0; } else A.hintT += dt;
    if (h !== A.hint && A.hintT > (h ? 1.4 : 0.2)) { A.hint = h; this.ui.hint = h; this.mark(); if (h) this.say('hint', { text: h }); }
  }
}
export { LESSONS };
