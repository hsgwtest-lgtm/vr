// ラダー盤の中身：空いた所にブロックを差して回路を作り、PLCへ書き込む
import './plc.js';
const { fromIL, dev, opInfo } = globalThis.PLC;

const T = { a: 'NO', b: 'NC', p: 'P' };
// 'a X0'=a接点　'b X1'=b接点　'p M112'=立上り　'o Y0'=コイル　'o T0 K30'=タイマ　's Y30'=SET　'r Y30'=RST　'i D0'=INC
export function block(s) {
  const [k, d, v] = s.split(' ');
  if (T[k]) return { id: s, c: 1, t: T[k], d, cell: { t: T[k], d } };
  const op = { o: 'OUT', s: 'SET', r: 'RST', i: 'INC' }[k];
  return { id: s, c: 0, op, d, k: v, out: v ? { op, a: [d], k: v } : { op, a: [d] } };
}
export class Board {
  constructor(sim) { this.sim = sim; this.ver = 0; this.page = 0; this.pages = []; this.card = ''; this.names = null; this.ans = []; this.swap = []; this.monitor(); }
  /* 学習：tpl の「？」が差しこみ口になる。base は盤に出さない残りの回路。names は番号の呼び名、card は「新しく習うこと」として説明することば、room はその場所をあけておくか */
  show({ tpl, base = '', blocks = [], ans = [], swap = [], names = null, card = '', room = false, write = false }) {
    this.mode = 'build'; this.names = names; this.card = card; this.room = room; this.prog = fromIL(tpl); this.base = base ? fromIL(base) : { rungs: [] };
    this.blocks = blocks.map((s, i) => ({ ...block(s), i, at: -1 })); this.ans = ans; this.swap = swap; this.written = false; this.msg = '';
    this.sockets = [];
    this.prog.rungs.forEach((r, i) => r.rows.forEach((w, y) => { w.cells.forEach((c, x) => { if (c && c.t !== 'H' && (c.t === 'Q' || c.q)) this.sockets.push({ i, y, x, c: 1, has: -1 }); }); if (w.out && w.out.q) this.sockets.push({ i, y, x: r.cols, c: 0, has: -1 }); }));
    this.rungs = this.prog.rungs; this.first = this.base.rungs.length; this.page = 0; this.ver++;
    if (write) this.write();
  }
  /* 学習で、まだ盤を使わないとき：何も書かずに休ませておく（習っていない記号を見せない） */
  rest(note = '') { this.mode = 'rest'; this.note = note; this.prog = { cols: 4, rungs: [] }; this.base = this.prog; this.blocks = []; this.sockets = []; this.ans = []; this.pages = []; this.rungs = []; this.first = 0; this.card = ''; this.room = false; this.names = null; this.written = false; this.msg = ''; this.ver++; }
  /* ふだん：いま動いているプログラムを、見出しごとにめくって見る */
  monitor(prog) {
    this.card = ''; this.room = false; this.names = null; this.mode = 'watch'; this.prog = prog || this.sim.main; this.base = { rungs: [] }; this.blocks = []; this.sockets = []; this.pages = [];
    let cur = null, h = 0, head = '';
    this.prog.rungs.forEach((r, i) => { const n = r.rows.length + 0.45; if (r.head) head = r.head; if (!cur || r.head || h + n > 5.9) { cur = { from: i, n: 0, head }; this.pages.push(cur); h = 0; } cur.n++; h += n; });
    this.turn(0, true);
  }
  turn(d, abs) { if (this.mode !== 'watch') return; const n = this.pages.length || 1; this.page = abs ? d : (this.page + d + n) % n; const p = this.pages[this.page] || { from: 0, n: 0 }; this.first = p.from; this.rungs = this.prog.rungs.slice(p.from, p.from + p.n); this.ver++; }
  /* ブロック b を差しこみ口 s に差す。形が合わなければ false */
  plug(b, s) {
    const B = this.blocks[b], S = this.sockets[s]; if (!B || !S || B.c !== S.c || S.has >= 0) return false;
    this.pull(b); S.has = b; B.at = s; const w = this.prog.rungs[S.i].rows[S.y]; if (S.c) w.cells[S.x] = { ...B.cell }; else w.out = { ...B.out }; this.written = false; this.msg = ''; return true;
  }
  pull(b) {
    const B = this.blocks[b]; if (!B || B.at < 0) return false; const S = this.sockets[B.at], w = this.prog.rungs[S.i].rows[S.y];
    if (S.c) w.cells[S.x] = { t: 'Q', q: 1 }; else w.out = { op: 'Q', q: 1 }; S.has = -1; B.at = -1; B.put = 0; this.written = false; return true;
  }
  get full() { return this.sockets.every((s) => s.has >= 0); }
  /* 答えとの照らし合わせ。違っているブロックの番号を返す */
  wrong() {
    const got = this.sockets.map((s) => (s.has >= 0 ? this.blocks[s.has].id : null)), want = this.ans.slice();
    for (const g of this.swap) { const w = g.map((i) => want[i]); for (const i of g) { const k = w.indexOf(got[i]); if (k >= 0) { w.splice(k, 1); want[i] = got[i]; } else want[i] = null; } }
    return got.findIndex((v, i) => v !== want[i]);
  }
  get right() { return this.mode === 'build' && this.full && this.wrong() < 0; }
  solve() { this.blocks.forEach((b, i) => this.pull(i)); this.ans.forEach((a, i) => { const k = this.blocks.findIndex((b) => b.id === a && b.at < 0); if (k >= 0) this.plug(k, i); }); this.ver++; }
  /* PLCへ書き込んで動かす。動いている途中でも、いったん止めてから */
  write() {
    if (this.mode !== 'build') return false;
    if (!this.full) { this.msg = 'まだ、空いた所があります'; return false; }
    const e = this.sim.load({ cols: this.prog.cols, rungs: [...this.base.rungs, ...this.prog.rungs] });
    this.written = !e.length; this.msg = e.length ? e[0].msg : ''; return this.written;
  }
  /* 回路 i（盤に出ている順）の、いまの通電。書き込む前は null */
  live(i) { if (this.mode === 'build' && !this.written) return null; const n = this.first + i; return this.sim.plc.code.find((c) => c.i === n) || null; }
}
export { dev, opInfo, fromIL };
