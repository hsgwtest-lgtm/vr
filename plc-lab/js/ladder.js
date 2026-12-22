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
/* 空いた所は、電気の通らない接点・どこにもつながらないコイルとして、PLCへ渡す */
const GAP = 'M1022', END = 'M1023';
/* その回路が動かしている番号 */
const drives = (p) => { const s = new Set(); for (const r of p.rungs) for (const { out: o } of r.rows) { if (!o || !o.a) continue; const d = dev(o.a[['MOV', 'SFTL'].includes(o.op) ? 1 : 0]); if (['RST', 'ZRST'].includes(o.op) || !d) continue; for (let i = 0; i < (o.op === 'SFTL' ? dev(o.a[2]).v : 1); i++) s.add(d.k + '.' + (d.n + i)); } return s; };

/* 盤とPLCの決まり：レバーが下がっている間（on）、PLCは、いつも盤に見えている回路のとおりに動く。
   ブロックを抜き差しすれば、その場で変わる。レバーが上がっている間、PLCは止まっている。前の回路が、見えない所で動き続けることはない */
export class Board {
  constructor(sim) { this.sim = sim; this.ver = 0; this.edit = 0; this.on = false; this.page = 0; this.clear(); this.monitor(); }
  clear() { this.snap = new Map(); this.pages = []; this.card = this.more = this.note = ''; this.room = false; this.names = null; this.ans = []; this.swap = []; this.blocks = []; this.sockets = []; this.base = { rungs: [] }; this.first = 0; }
  /* 学習：tpl の「？」が差しこみ口になる。base は盤に出さない残りの回路で、more はその説明。names は番号の呼び名、card は「新しく習うこと」として説明することば、room はその場所をあけておくか
     put はもう差してあるブロック　link：前の歩の回路の続き（つないだまま）　write：はじめから書き込んである　どちらでもなければ、レバーが上がって、PLCは止まる */
  show({ tpl, base = '', blocks = [], ans = [], swap = [], names = null, card = '', room = false, more = '', put = [], link = false, write = false }) {
    const on = this.on && this.mode === 'build'; this.clear(); this.mode = 'build'; Object.assign(this, { names, card, room, more, ans, swap }); this.prog = fromIL(tpl); if (base) this.base = fromIL(base);
    this.blocks = blocks.map((s, i) => ({ ...block(s), i, at: -1 }));
    this.prog.rungs.forEach((r, i) => r.rows.forEach((w, y) => { w.cells.forEach((c, x) => { if (c && c.t !== 'H' && (c.t === 'Q' || c.q)) this.sockets.push({ i, y, x, c: 1, has: -1 }); }); if (w.out && w.out.q) this.sockets.push({ i, y, x: r.cols, c: 0, has: -1 }); }));
    this.rungs = this.prog.rungs; this.first = this.base.rungs.length; this.page = 0; this.ver++;
    put.forEach((n, i) => { if (this.place(n, i)) this.blocks[n].put = 1; }); this.mem = null; if (link && on) this.renew(); else if (write) { this.save(); this.on = false; this.write(); } else this.halt();
  }
  /* 学習で、まだ盤を使わないとき：何も書かずに休ませておく（習っていない記号を見せない）。PLCは、前もって入れてある回路で動いている */
  rest(note = '') { this.clear(); this.mode = 'rest'; this.on = false; this.note = note; this.prog = { cols: 4, rungs: [] }; this.rungs = []; this.ver++; }
  /* ふだん：いま動いているプログラムを、見出しごとにめくって見る */
  monitor(prog) {
    this.clear(); this.mode = 'watch'; this.on = false; this.prog = prog || this.sim.main;
    let cur = null, h = 0, head = '';
    this.prog.rungs.forEach((r, i) => { const n = r.rows.length + 0.45; if (r.head) head = r.head; if (!cur || r.head || h + n > 5.9) { cur = { from: i, n: 0, head }; this.pages.push(cur); h = 0; } cur.n++; h += n; });
    this.turn(0, true);
  }
  turn(d, abs) { if (this.mode !== 'watch') return; this.snap.clear(); const n = this.pages.length || 1; this.page = abs ? d : (this.page + d + n) % n; const p = this.pages[this.page] || { from: 0, n: 0 }; this.first = p.from; this.rungs = this.prog.rungs.slice(p.from, p.from + p.n); this.ver++; }
  /* ブロック b を差しこみ口 s に差す。形が合わなければ false。先に差してある物は、置き場へ戻す */
  plug(b, s) { if (!this.place(b, s)) return false; this.renew(); if (this.on) this.edit++; return true; }
  place(b, s) {
    const B = this.blocks[b], S = this.sockets[s]; if (!B || !S || B.c !== S.c || S.has === b) return false; if (S.has >= 0) this.out(S.has);
    this.out(b); S.has = b; B.at = s; const w = this.prog.rungs[S.i].rows[S.y]; if (S.c) w.cells[S.x] = { ...B.cell }; else w.out = { ...B.out }; return true;
  }
  pull(b) { if (!this.out(b)) return false; this.renew(); if (this.on) this.edit++; return true; }
  out(b) {
    const B = this.blocks[b]; if (!B || B.at < 0) return false; const S = this.sockets[B.at], w = this.prog.rungs[S.i].rows[S.y];
    if (S.c) w.cells[S.x] = { t: 'Q', q: 1 }; else w.out = { op: 'Q', q: 1 }; S.has = -1; B.at = -1; B.put = 0; return true;
  }
  get full() { return this.sockets.every((s) => s.has >= 0); }
  /* 答えとの照らし合わせ。違っているブロックの番号を返す */
  wrong() {
    const got = this.sockets.map((s) => (s.has >= 0 ? this.blocks[s.has].id : null)), want = this.ans.slice();
    for (const g of this.swap) { const w = g.map((i) => want[i]); for (const i of g) { const k = w.indexOf(got[i]); if (k >= 0) { w.splice(k, 1); want[i] = got[i]; } else want[i] = null; } }
    return got.findIndex((v, i) => v !== want[i]);
  }
  get right() { return this.mode === 'build' && this.full && this.wrong() < 0; }
  solve() { this.blocks.forEach((b, i) => this.out(i)); this.ans.forEach((a, i) => { const k = this.blocks.findIndex((b) => b.id === a && b.at < 0); if (k >= 0) this.place(k, i); }); this.renew(); this.ver++; }
  /* 盤に見えているとおりの回路 */
  get circuit() { return { cols: this.prog.cols, rungs: [...this.base.rungs, ...this.prog.rungs.map((r) => ({ ...r, rows: r.rows.map((w) => ({ ...w, cells: w.cells.map((c) => (c && c.t === 'Q' ? { t: 'NO', d: GAP } : c)), out: w.out && w.out.op === 'Q' ? { op: 'OUT', a: [END] } : w.out })) }))] }; }
  /* レバーを下げる：書き込んで、動かす */
  write() { if (this.mode !== 'build' || this.on) return false; const c = this.circuit; if (this.sim.load(c).length) return false; this.on = true; this.drv = drives(c); for (const [q, v] of this.mem || []) { const n = +q.slice(2); if (q[0] === 'C') this.sim.plc.cv[n] = v; else this.sim.plc.m[q[0]][n] = v; } this.mem = null; return true; }
  /* レバーを上げる：PLCを止める。出力は切れ、メモ・時間・回数も0に戻る */
  off() { this.save(); this.halt(); }
  halt() { const P = this.sim.plc; this.on = false; P.start(); P.stop(); }
  /* 盤に出していない回路の覚え（ワークの場所、積んだ数など）は、とっておく。書き込み直したとき、実物とずれないように */
  save() { this.mem = this.base.rungs.length ? [...drives(this.base)].filter((q) => /^[MCD]/.test(q) && !['M.1', 'M.2'].includes(q)).map((q) => [q, q[0] === 'C' ? this.sim.plc.cv[+q.slice(2)] : this.sim.plc.m[q[0]][+q.slice(2)]]) : null; }
  /* つないだまま書き換える。動かす回路がなくなった番号は、OFF（数は0）に戻す */
  renew() { if (!this.on) return; const c = this.circuit, P = this.sim.plc; if (this.sim.load(c, true).length) return; const d = drives(c); for (const k of this.drv) if (!d.has(k)) { const [a, n] = k.split('.'); P.reset({ k: a, n: +n, z: -1 }); } this.drv = d; }
  /* 回路 i（盤に出ている順）の、いまの通電。PLCが止まっていれば null */
  live(i) { if (this.mode === 'build' && !this.on) return null; const n = this.first + i, s = this.snap.get(n); return s && this.sim.ms - s.t < 90 ? s : this.code(n); }
  code(n) { return this.sim.plc.code.find((c) => c.i === n) || null; }
  /* 立上り接点が通るのは、1スキャン（0.01秒）だけ。目に見えるように、通った瞬間の姿を、少しの間とっておく */
  peek() {
    if (this.mode === 'build' && !this.on) return; this.rungs.forEach((r, i) => { if (!r.rows.some((w) => w.cells.some((c) => c && c.t === 'P'))) return; const n = this.first + i, q = this.code(n); if (q && q.cells.some((c, k) => c && c.t === 3 && q.on[k] && q.inp[k])) this.snap.set(n, { t: this.sim.ms, inp: q.inp.slice(), outp: q.outp.slice(), on: q.on.slice(), links: q.links.map((L) => L.map((a) => a.slice())), outs: q.outs.map((o) => ({ y: o.y, on: o.on })) }); });
  }
}
export { dev, opInfo, fromIL };
