/* PLC本体：デバイス、ラダーの内部表現、命令リストの読み込み、チェック、スキャン実行 */
(function (G) {
'use strict';

/* ---------- デバイス ---------- */
const SIZE = { X: 64, Y: 64, M: 1024, SM: 512, T: 64, ST: 64, C: 64, D: 1024, Z: 2 };
const devCache = new Map();

/* 文字列 → デバイス。X/Yは8進、ほかは10進。だめなら null */
function dev(str) {
  if (str == null) return null;
  const s = String(str).trim().toUpperCase();
  if (devCache.has(s)) return devCache.get(s);
  const d = parse(s);
  devCache.set(s, d);
  return d;
}
function parse(s) {
  let m;
  if ((m = /^K(-?\d{1,6})$/.exec(s))) {
    const v = +m[1];
    return v < -32768 || v > 32767 ? null : { k: 'K', v, s: 'K' + v };
  }
  if ((m = /^H([0-9A-F]{1,4})$/.exec(s))) {
    let v = parseInt(m[1], 16);
    if (v > 32767) v -= 65536;
    return { k: 'H', v, s };
  }
  if ((m = /^K([1-4])([XYM])(\d+)$/.exec(s))) {
    const b = parse(m[2] + m[3]);
    if (!b) return null;
    const n = +m[1] * 4;
    return b.n + n > SIZE[b.k] ? null : { k: 'KN', bk: b.k, n: b.n, w: n, s: 'K' + m[1] + b.s };
  }
  if ((m = /^(SM|ST|X|Y|M|T|C|D|Z)(\d{1,4})(Z[01])?$/.exec(s))) {
    const k = m[1];
    let n;
    if (k === 'X' || k === 'Y') {
      if (!/^[0-7]+$/.test(m[2])) return null;
      n = parseInt(m[2], 8);
    } else n = +m[2];
    if (n >= SIZE[k]) return null;
    if (m[3] && k !== 'D') return null;
    const lab = k + (k === 'X' || k === 'Y' ? n.toString(8) : n);
    return { k, n, z: m[3] ? +m[3][1] : -1, s: lab + (m[3] || '') };
  }
  return null;
}
const isBit = d => !!d && /^(X|Y|M|SM|T|ST|C)$/.test(d.k);
const isWordSrc = d => !!d && /^(K|H|KN|T|ST|C|D|Z)$/.test(d.k);
const isWordDst = d => !!d && (/^(T|ST|C|D|Z)$/.test(d.k) || (d.k === 'KN' && d.bk !== 'X'));
const oct = n => n.toString(8);

/* ---------- 命令の定義 ---------- */
/* ops: 出力側の命令。args は各オペランドの種類（b:書けるビット s:読めるワード d:書けるワード k:定数/ワード） */
const OPS = {
  OUT: { args: ['b'], name: '出力' },
  SET: { args: ['b'], name: 'セット' },
  RST: { args: ['r'], name: 'リセット' },
  PLS: { args: ['b'], name: '立上りパルス' },
  PLF: { args: ['b'], name: '立下りパルス' },
  ALT: { args: ['b'], name: '交互出力', p: 1 },
  MOV: { args: ['s', 'd'], name: '転送', p: 1 },
  ADD: { args: ['s', 's', 'd'], name: '加算', p: 1 },
  SUB: { args: ['s', 's', 'd'], name: '減算', p: 1 },
  MUL: { args: ['s', 's', 'd'], name: '乗算', p: 1 },
  DIV: { args: ['s', 's', 'd'], name: '除算', p: 1 },
  INC: { args: ['d'], name: '＋1', p: 1 },
  DEC: { args: ['d'], name: '−1', p: 1 },
  BCD: { args: ['s', 'd'], name: 'BCD変換', p: 1 },
  BIN: { args: ['s', 'd'], name: 'BIN変換', p: 1 },
  ZRST: { args: ['z', 'z'], name: '一括リセット', p: 1 },
  SFTL: { args: ['c', 'b', 's', 's'], name: 'ビット左シフト', p: 1 },
  PID: { args: ['s', 's', 'd', 'd'], name: 'PID演算' }
};
const CMP = { '=': 1, '<>': 1, '>': 1, '<': 1, '>=': 1, '<=': 1 };

function opInfo(op) {
  if (OPS[op]) return { base: op, pulse: false, ...OPS[op] };
  if (op && op.endsWith('P') && OPS[op.slice(0, -1)] && OPS[op.slice(0, -1)].p)
    return { base: op.slice(0, -1), pulse: true, ...OPS[op.slice(0, -1)] };
  return null;
}

/* ---------- 命令リスト(IL) → 回路（格子） ---------- */
/* 1行＝1回路。「LD X0, OR Y0, ANI X1, OUT Y0」。行頭 # は回路コメント、## は見出し。
   デバイスに ? を書くと穴埋め。LDQ / ANQ / ORQ / OUTQ は要素ごと空欄 */
function fromIL(text, minCols) {
  const rungs = [];
  let note = '', head = '';
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('##')) { head = line.slice(2).trim(); continue; }
    if (line.startsWith('#')) { note = line.slice(1).trim(); continue; }
    const r = layout(parseLine(line));
    if (head) r.head = head;
    if (note) r.note = note;
    rungs.push(r);
    note = head = '';
  }
  const cols = Math.max(minCols || 4, ...rungs.map(r => r.need));
  rungs.forEach(r => { finish(r, cols); delete r.need; });
  return { cols, rungs };
}
function contactOf(tok) {
  const p = tok.split(/\s+/);
  let op = p[0];
  let m;
  if ((m = /^(LD|AND|OR)(=|<>|>=|<=|>|<)$/.exec(op)))
    return { pos: m[1], cell: cellCmp(m[2], p[1], p[2]) };
  const T = {
    LD: 'NO', LDI: 'NC', LDP: 'P', LDF: 'F', AND: 'NO', ANI: 'NC', ANDP: 'P', ANDF: 'F',
    OR: 'NO', ORI: 'NC', ORP: 'P', ORF: 'F'
  };
  if (T[op]) {
    const c = { t: T[op], d: p[1] === '?' ? null : norm(p[1]) };
    if (p[1] === '?') c.q = 1;
    return { pos: op.startsWith('LD') ? 'LD' : op.startsWith('A') ? 'AND' : 'OR', cell: c };
  }
  if (op === 'LDQ' || op === 'ANQ' || op === 'ORQ')
    return { pos: op === 'LDQ' ? 'LD' : op === 'ANQ' ? 'AND' : 'OR', cell: { t: 'Q', q: 1 } };
  return null;
}
function cellCmp(t, a, b) {
  const c = { t, a: a === '?' ? null : norm(a), b: b === '?' ? null : norm(b) };
  if (a === '?' || b === '?') c.q = 1;
  return c;
}
function norm(s) {
  const d = dev(s);
  if (!d) throw new Error('デバイスが読めません: ' + s);
  return d.s;
}
function outOf(tok) {
  const p = tok.split(/\s+/);
  if (p[0] === 'OUTQ') return { op: 'Q', q: 1 };
  const inf = opInfo(p[0]);
  if (!inf) throw new Error('命令が読めません: ' + tok);
  const o = { op: p[0] };
  if (p.includes('?')) o.q = 1;
  const a = p.slice(1).map(x => (x === '?' ? null : norm(x)));
  if (p[0] === 'OUT') {
    o.a = [a[0]];
    if (a.length > 1) o.k = a[1];
    else if (a[0] && /^(T|ST|C)/.test(a[0])) throw new Error('設定値がありません: ' + tok);
  } else o.a = a;
  return o;
}
/* 行 → 木。seq = {pre:ブロック|null, fan:[seq|out]} */
function parseLine(line) {
  const toks = line.split(',').map(s => s.trim()).filter(Boolean);
  const S = (...k) => ({ s: 'ser', k });
  const P = (...k) => ({ s: 'par', k });
  let stack = [];
  const root = { pre: null, fan: [] };
  let cur = root;             // いま書き込んでいる枝
  const marks = [];           // MPS の記憶
  const flush = () => {       // スタックの内容を cur.pre へ
    if (!stack.length) return;
    let b = stack.pop();
    while (stack.length) b = S(stack.pop(), b);
    cur.pre = cur.pre ? S(cur.pre, b) : b;
  };
  for (const t of toks) {
    const op = t.split(/\s+/)[0];
    if (op === 'ANB') { const b = stack.pop(), a = stack.pop(); stack.push(a ? S(a, b) : b); continue; }
    if (op === 'ORB') { const b = stack.pop(), a = stack.pop(); stack.push(P(a, b)); continue; }
    if (op === 'MPS') {
      flush();
      if (cur.fan.length) { const n = { pre: null, fan: [] }; cur.fan.push(n); cur = n; }
      marks.push(cur);
      const n = { pre: null, fan: [] }; cur.fan.push(n); cur = n;
      continue;
    }
    if (op === 'MRD' || op === 'MPP') {
      const m = marks[marks.length - 1];
      if (op === 'MPP') marks.pop();
      const n = { pre: null, fan: [] }; m.fan.push(n); cur = n;
      stack = [];
      continue;
    }
    const c = contactOf(t);
    if (c) {
      if (cur.fan.length) {   // OUT のあとに AND：同じ節点から枝分かれ
        const n = { pre: null, fan: [] }; cur.fan.push(n); cur = n;
      }
      if (c.pos === 'LD') stack.push(S(c.cell));
      else if (c.pos === 'AND') {
        if (!stack.length) stack.push(S(c.cell));
        else { const a = stack.pop(); stack.push(a.s === 'ser' ? S(...a.k, c.cell) : S(a, c.cell)); }
      } else {
        const a = stack.pop();
        stack.push(a.s === 'par' ? P(...a.k, S(c.cell)) : P(a, S(c.cell)));
      }
      continue;
    }
    flush();
    cur.fan.push({ out: outOf(t) });
  }
  return root;
}
function layout(root) {
  const g = [];               // 行: {cells:[], out, v:[]}
  const row = r => { while (g.length <= r) g.push({ cells: [], v: [], out: null, lead: -1 }); return g[r]; };
  let maxCol = 0;
  const fanAt = [];
  function block(b, r, c) {   // → [幅, 高さ]
    if (!b.s) { row(r).cells[c] = b; maxCol = Math.max(maxCol, c + 1); return [1, 1]; }
    if (b.s === 'ser') {
      let w = 0, h = 1;
      for (const k of b.k) { const [kw, kh] = block(k, r, c + w); w += kw; h = Math.max(h, kh); }
      return [w, h];
    }
    const ws = [], rs = [];
    let h = 0;
    for (const k of b.k) { const [kw, kh] = block(k, r + h, c); ws.push(kw); rs.push(r + h); h += kh; }
    const W = Math.max(...ws);
    b.k.forEach((k, i) => { for (let x = c + ws[i]; x < c + W; x++) row(rs[i]).cells[x] = { t: 'H' }; });
    const last = rs[rs.length - 1];
    for (let y = r + 1; y <= last; y++) { if (c > 0) row(y).v[c] = 1; row(y).v[c + W] = 1; }
    return [W, h];
  }
  function seq(s, r, c) {     // → 使った行数
    let w = 0, h = 1;
    if (s.pre) [w, h] = block(s.pre, r, c);
    const b = c + w;
    const outsOnly = s.fan.every(f => f.out);
    if (outsOnly) {
      s.fan.forEach((f, i) => {
        row(r + i).out = f.out;
        if (i === 0) row(r).lead = b;
        else fanAt.push([r + i]);
      });
      return Math.max(h, s.fan.length);
    }
    let y = r, prev = r;
    s.fan.forEach((f, i) => {
      if (i) for (let q = prev + 1; q <= y; q++) row(q).v[b] = 1;
      let used = 1;
      if (f.out) { row(y).out = f.out; row(y).lead = b; }
      else used = seq(f, y, b);
      prev = y;
      y += used;
    });
    return Math.max(h, y - r);
  }
  seq(root, 0, 0);
  return { rows: g, need: Math.max(1, maxCol), fanAt };
}
function finish(r, cols) {
  r.cols = cols;
  r.rows.forEach(w => {
    const cells = [], v = [];
    for (let c = 0; c < cols; c++) cells.push(w.cells[c] || null);
    for (let c = 0; c <= cols; c++) v.push(w.v[c] || 0);
    if (w.lead >= 0) for (let c = w.lead; c < cols; c++) if (!cells[c]) cells[c] = { t: 'H' };
    w.cells = cells; w.v = v; delete w.lead;
  });
  r.fanAt.forEach(([y]) => { r.rows[y].v[cols] = 1; });
  delete r.fanAt;
}
function emptyRung(cols) {
  return { cols, rows: [{ cells: Array(cols).fill(null), v: Array(cols + 1).fill(0), out: null }] };
}
const clone = o => JSON.parse(JSON.stringify(o));
function widen(prog, cols) {    // 列数を増やす（コイルは右端のまま）
  if (cols <= prog.cols) return prog;
  prog.rungs.forEach(r => {
    r.rows.forEach(w => {
      const last = w.v[w.v.length - 1];
      while (w.cells.length < cols) { w.cells.push(w.out ? { t: 'H' } : null); w.v.push(0); }
      if (last && !w.cells[r.cols - 1] && w.out) {   // 枝分かれコイルの縦線を右端へ
        w.v[r.cols] = 0; w.v[cols] = 1;
        for (let c = r.cols; c < cols; c++) w.cells[c] = null;
      }
    });
    r.cols = cols;
  });
  prog.cols = cols;
  return prog;
}

/* ---------- チェック ---------- */
function rungEmpty(r) { return r.rows.every(w => !w.out && w.cells.every(c => !c || c.t === 'H')); }
function flow(r, on) {           // on(cell)→0/1 のときの各節点
  const n = r.cols, R = r.rows.length;
  const st = [];
  let cur = Array(R).fill(1);
  st.push(cur.slice());
  for (let c = 0; c < n; c++) {
    const nx = r.rows.map((w, y) => (w.cells[c] && cur[y] && on(w.cells[c]) ? 1 : 0));
    for (let y = 1; y < R; y++) if (r.rows[y].v[c + 1]) {
      let a = y - 1; while (a > 0 && r.rows[a].v[c + 1]) a--;
      let b = y; while (b + 1 < R && r.rows[b + 1].v[c + 1]) b++;
      let any = 0; for (let q = a; q <= b; q++) any |= nx[q];
      for (let q = a; q <= b; q++) nx[q] = any;
      y = b;
    }
    cur = nx; st.push(cur.slice());
  }
  return st;
}
function reach(r) {              // 各節点から出力へ届くか（右→左）
  const n = r.cols, R = r.rows.length;
  const need = Array.from({ length: n + 1 }, () => Array(R).fill(0));
  const join = c => {
    for (let y = 1; y < R; y++) if (c > 0 && r.rows[y].v[c]) {
      let a = y - 1; while (a > 0 && r.rows[a].v[c]) a--;
      let b = y; while (b + 1 < R && r.rows[b + 1].v[c]) b++;
      let any = 0; for (let q = a; q <= b; q++) any |= need[c][q];
      for (let q = a; q <= b; q++) need[c][q] = any;
      y = b;
    }
  };
  r.rows.forEach((w, y) => { if (w.out) need[n][y] = 1; });
  join(n);
  for (let c = n - 1; c >= 0; c--) {
    r.rows.forEach((w, y) => { if (w.cells[c] && need[c + 1][y]) need[c][y] = 1; });
    join(c);
  }
  return need;
}
function argOk(kind, d) {
  switch (kind) {
    case 'b': return isBit(d) && d.k !== 'X' && d.k !== 'SM';
    case 'r': return (isBit(d) && d.k !== 'X' && d.k !== 'SM') || (!!d && (d.k === 'D' || d.k === 'Z'));
    case 'c': return isBit(d);
    case 's': return isWordSrc(d);
    case 'd': return isWordDst(d);
    case 'z': return !!d && /^(Y|M|T|ST|C|D)$/.test(d.k);
  }
  return false;
}
function check(prog) {
  const out = [];
  const coils = {};
  const add = (rung, row, col, level, msg) => out.push({ rung, row, col, level, msg });
  prog.rungs.forEach((r, i) => {
    if (rungEmpty(r)) return;
    let hasOut = false, bad = false;
    r.rows.forEach((w, y) => {
      w.cells.forEach((c, x) => {
        if (!c || c.t === 'H') return;
        if (c.t === 'Q' || (CMP[c.t] ? !c.a || !c.b : !c.d)) { add(i, y, x, 'error', '空欄があります'); bad = true; return; }
        if (CMP[c.t]) {
          if (!isWordSrc(dev(c.a)) || !isWordSrc(dev(c.b))) { add(i, y, x, 'error', '比較できるのは数値（D・K・T・Cなど）だけです'); bad = true; }
        } else if (!isBit(dev(c.d))) { add(i, y, x, 'error', c.d + ' は接点に使えません'); bad = true; }
      });
      const o = w.out;
      if (!o) return;
      hasOut = true;
      if (o.op === 'Q' || !o.a || o.a.some(a => !a)) { add(i, y, -1, 'error', '出力側に空欄があります'); bad = true; return; }
      const inf = opInfo(o.op);
      if (!inf) { add(i, y, -1, 'error', '命令が正しくありません'); bad = true; return; }
      if (o.a.length !== inf.args.length) { add(i, y, -1, 'error', inf.name + '命令のオペランドの数が違います'); bad = true; return; }
      o.a.forEach((a, k) => {
        const d = dev(a);
        if (!argOk(inf.args[k], d)) {
          add(i, y, -1, 'error', d && d.k === 'X' ? 'X（入力）には書き込めません。出力はYかMへ' : a + ' は ' + o.op + ' の' + (k + 1) + '番目に使えません');
          bad = true;
        }
      });
      if (o.op === 'OUT') {
        const d = dev(o.a[0]);
        if (d && /^(T|ST|C)$/.test(d.k) && !isWordSrc(dev(o.k))) { add(i, y, -1, 'error', d.s + ' の設定値（K）がありません'); bad = true; }
        if (d) (coils[d.s] = coils[d.s] || []).push([i, y]);
      }
    });
    if (!hasOut) { add(i, 0, -1, 'error', 'コイル（出力）がありません'); return; }
    if (bad) return;
    const all = flow(r, () => 1), none = flow(r, c => (c.t === 'H' ? 1 : 0)), nd = reach(r);
    r.rows.forEach((w, y) => {
      if (w.out && !all[r.cols][y]) add(i, y, -1, 'error', 'コイルまで線がつながっていません');
      else if (w.out && none[r.cols][y]) add(i, y, -1, 'error', '母線に直結しています。常時ONなら SM400 の接点を入れます');
      w.cells.forEach((c, x) => {
        if (!c || c.t === 'H') return;
        if (!all[x][y] || !nd[x + 1][y]) add(i, y, x, 'error', '行き止まりの接点があります');
      });
    });
  });
  for (const k in coils) if (coils[k].length > 1)
    coils[k].forEach(([i, y]) => add(i, y, -1, 'warn', '二重コイル：' + k + ' の OUT が ' + coils[k].length + ' か所にあります'));
  return out;
}

/* ---------- CPU ---------- */
class Plc {
  constructor() {
    this.m = {
      X: new Uint8Array(SIZE.X), Y: new Uint8Array(SIZE.Y), M: new Uint8Array(SIZE.M), SM: new Uint8Array(SIZE.SM),
      T: new Uint8Array(SIZE.T), ST: new Uint8Array(SIZE.ST), C: new Uint8Array(SIZE.C),
      D: new Int16Array(SIZE.D), Z: new Int16Array(SIZE.Z)
    };
    this.tv = { T: new Float64Array(SIZE.T), ST: new Float64Array(SIZE.ST) };
    this.tc = { T: new Uint8Array(SIZE.T), ST: new Uint8Array(SIZE.ST) };
    this.cv = new Int32Array(SIZE.C);
    this.cp = new Uint8Array(SIZE.C);
    this.out = new Uint8Array(SIZE.Y);
    this.code = [];
    this.run = false;
    this.time = 0; this.scans = 0; this.err = null;
  }
  load(prog, keep) {
    const errs = check(prog).filter(e => e.level === 'error');
    if (errs.length) return errs;
    this.code = compile(prog, keep ? this : null);
    return [];
  }
  /* STOP→RUN：保持範囲（M500〜、C32〜、D200〜）以外を消す */
  start() {
    const m = this.m;
    m.Y.fill(0); m.M.fill(0, 0, 500); m.T.fill(0); m.C.fill(0, 0, 32); m.D.fill(0, 0, 200); m.Z.fill(0);
    this.tv.T.fill(0); this.tc.T.fill(0); this.cv.fill(0, 0, 32); this.cp.fill(0);
    this.time = 0; this.scans = 0; this.err = null;
    this.code.forEach(r => { r.prev.fill(0); r.oprev.fill(0); r.mem = []; });
    this.run = true;
  }
  clearAll() {
    const m = this.m;
    for (const k of ['Y', 'M', 'T', 'ST', 'C', 'D', 'Z']) m[k].fill(0);
    this.tv.T.fill(0); this.tv.ST.fill(0); this.tc.T.fill(0); this.tc.ST.fill(0); this.cv.fill(0); this.cp.fill(0); this.out.fill(0);
  }
  stop() { this.run = false; this.out.fill(0); this.m.Y.fill(0); }
  bit(s) { const d = dev(s); return d && this.m[d.k] ? (d.k === 'D' || d.k === 'Z' ? 0 : this.m[d.k][d.n]) : 0; }
  word(s) { const d = dev(s); return d ? this.rd(d) : 0; }
  rd(d) {
    switch (d.k) {
      case 'K': case 'H': return d.v;
      case 'D': return this.m.D[(d.n + (d.z >= 0 ? this.m.Z[d.z] : 0)) & 1023];
      case 'Z': return this.m.Z[d.n];
      case 'T': case 'ST': return Math.min(32767, Math.floor(this.tv[d.k][d.n] / 100 + 1e-6));
      case 'C': return this.cv[d.n];
      case 'KN': { let v = 0; const a = this.m[d.bk]; for (let i = 0; i < d.w; i++) v |= a[d.n + i] << i; return (v << 16) >> 16; }
    }
    return 0;
  }
  wr(d, v) {
    switch (d.k) {
      case 'D': this.m.D[(d.n + (d.z >= 0 ? this.m.Z[d.z] : 0)) & 1023] = v; break;
      case 'Z': this.m.Z[d.n] = v; break;
      case 'T': case 'ST': this.tv[d.k][d.n] = v * 100; break;
      case 'C': this.cv[d.n] = v; break;
      case 'KN': { const a = this.m[d.bk]; for (let i = 0; i < d.w; i++) a[d.n + i] = (v >> i) & 1; break; }
    }
  }
  refreshIn(phys) { this.m.X.set(phys); }
  refreshOut() { this.out.set(this.m.Y); }
  begin(dt) {
    const S = this.m.SM, t = this.time;
    this.dt = dt;
    S[400] = 1; S[401] = 0; S[402] = this.scans === 0 ? 1 : 0; S[403] = 1 - S[402];
    S[410] = t % 100 < 50 ? 0 : 1; S[411] = t % 200 < 100 ? 0 : 1; S[412] = t % 1000 < 500 ? 0 : 1; S[413] = t % 2000 < 1000 ? 0 : 1;
  }
  end() { this.time += this.dt; this.scans++; }
  scan(phys, dt) {
    if (!this.run) return this.out;
    this.refreshIn(phys);
    this.begin(dt);
    const c = this.code;
    for (let i = 0; i < c.length; i++) this.exec(c[i]);
    this.refreshOut();
    this.end();
    return this.out;
  }
  exec(r) {
    const { R, C, cells, inp, outp, on, links, prev } = r;
    let st = r.s0, nx = r.s1;
    st.fill(1);
    for (let c = 0; c < C; c++) {
      for (let y = 0; y < R; y++) {
        const k = y * C + c, e = cells[k];
        if (!e) { inp[k] = 0; outp[k] = 0; nx[y] = 0; continue; }
        let v;
        switch (e.t) {
          case 0: v = 1; break;
          case 1: v = e.arr[e.n]; break;
          case 2: v = 1 - e.arr[e.n]; break;
          case 3: { const b = e.arr[e.n]; v = b & (1 - prev[k]); prev[k] = b; break; }
          case 4: { const b = e.arr[e.n]; v = (1 - b) & prev[k]; prev[k] = b; break; }
          default: {
            const a = this.rd(e.a), b = this.rd(e.b);
            v = (e.t === 5 ? a === b : e.t === 6 ? a !== b : e.t === 7 ? a > b : e.t === 8 ? a < b : e.t === 9 ? a >= b : a <= b) ? 1 : 0;
          }
        }
        on[k] = v;
        inp[k] = st[y];
        nx[y] = outp[k] = st[y] & v;
      }
      const L = links[c + 1];
      for (let i = 0; i < L.length; i++) {
        const a = L[i][0], b = L[i][1];
        let any = 0;
        for (let q = a; q <= b; q++) any |= nx[q];
        for (let q = a; q <= b; q++) nx[q] = any;
        L[i][2] = any;
      }
      const t = st; st = nx; nx = t;
    }
    for (let i = 0; i < r.outs.length; i++) {
      const o = r.outs[i];
      o.on = st[o.y];
      this.drive(r, o, st[o.y], i);
    }
  }
  drive(r, o, on, i) {
    const was = r.oprev[i];
    r.oprev[i] = on;
    const up = on && !was;
    const a = o.a, m = this.m;
    switch (o.op) {
      case 'OUT': {
        const d = a[0];
        if (d.k === 'T') {
          if (!on) { this.tv.T[d.n] = 0; m.T[d.n] = 0; this.tc.T[d.n] = 0; }
          else this.tick('T', d.n, o.k);
        } else if (d.k === 'ST') { if (on) this.tick('ST', d.n, o.k); else this.tc.ST[d.n] = 0; }
        else if (d.k === 'C') {
          if (on && !this.cp[d.n] && !m.C[d.n]) this.cv[d.n]++;
          this.cp[d.n] = on;
          const k = this.rd(o.k);
          if (on && this.cv[d.n] >= Math.max(1, k)) m.C[d.n] = 1;
        } else m[d.k][d.n] = on;
        return;
      }
      case 'PLS': m[a[0].k][a[0].n] = up ? 1 : 0; return;
      case 'PLF': m[a[0].k][a[0].n] = !on && was ? 1 : 0; return;
    }
    if (!on || (o.pulse && !up)) { if (o.op === 'PID' && !on) r.mem[i] = null; return; }
    switch (o.op) {
      case 'SET': m[a[0].k][a[0].n] = 1; break;
      case 'RST': this.reset(a[0]); break;
      case 'ALT': m[a[0].k][a[0].n] ^= 1; break;
      case 'MOV': this.wr(a[1], this.rd(a[0])); break;
      case 'ADD': this.wr(a[2], this.rd(a[0]) + this.rd(a[1])); break;
      case 'SUB': this.wr(a[2], this.rd(a[0]) - this.rd(a[1])); break;
      case 'MUL': { const v = Math.imul(this.rd(a[0]), this.rd(a[1])); this.wr(a[2], v); this.next(a[2], v >> 16); break; }
      case 'DIV': {
        const p = this.rd(a[0]), q = this.rd(a[1]);
        if (!q) { this.err = '0で割り算しました（回路' + (r.i + 1) + '）'; break; }
        this.wr(a[2], Math.trunc(p / q)); this.next(a[2], p % q); break;
      }
      case 'INC': this.wr(a[0], this.rd(a[0]) + 1); break;
      case 'DEC': this.wr(a[0], this.rd(a[0]) - 1); break;
      case 'BCD': {
        const v = this.rd(a[0]);
        if (v < 0 || v > 9999) { this.err = 'BCDに変換できるのは0〜9999です'; break; }
        this.wr(a[1], parseInt(String(v), 16)); break;
      }
      case 'BIN': this.wr(a[1], parseInt((this.rd(a[0]) & 0xffff).toString(16), 10) || 0); break;
      case 'ZRST': {
        const d = a[0], e = a[1];
        if (d.k !== e.k) break;
        for (let n = d.n; n <= e.n; n++) this.reset({ k: d.k, n, z: -1 });
        break;
      }
      case 'SFTL': {
        const n1 = this.rd(a[2]), n2 = this.rd(a[3]), A = m[a[1].k], b = a[1].n;
        if (n1 < 1 || n2 < 1 || n2 > n1 || b + n1 > A.length) break;
        for (let q = n1 - 1; q >= n2; q--) A[b + q] = A[b + q - n2];
        for (let q = 0; q < n2; q++) A[b + q] = m[a[0].k][a[0].n + q] || 0;
        break;
      }
      case 'PID': this.pid(r, a, i); break;
    }
  }
  next(d, v) { if (d.k === 'D') this.m.D[(d.n + 1 + (d.z >= 0 ? this.m.Z[d.z] : 0)) & 1023] = v; }
  tick(k, n, K) {
    const set = Math.max(0, this.rd(K)) * 100;
    if (this.tc[k][n] && !this.m[k][n]) this.tv[k][n] += this.dt;
    this.tc[k][n] = 1;
    if (this.tv[k][n] >= set - 1e-6) { this.tv[k][n] = set; this.m[k][n] = 1; }
  }
  reset(d) {
    const m = this.m;
    if (d.k === 'D' || d.k === 'Z') this.wr(d, 0);
    else {
      m[d.k][d.n] = 0;
      if (d.k === 'T' || d.k === 'ST') { this.tv[d.k][d.n] = 0; this.tc[d.k][d.n] = 0; }
      if (d.k === 'C') this.cv[d.n] = 0;
    }
  }
  /* 速度形PID。S3: サンプリング時間ms / +1 動作方向(1=逆動作) / +3 比例ゲイン% / +4 積分時間×100ms / +6 微分時間×10ms
     +22 出力上限 / +23 出力下限（+1 の b5 がONのとき）。上下限の指定がなければ 0〜4000 に収める */
  pid(r, a, i) {
    const D = this.m.D, p = a[2].n;
    let s = r.mem[i];
    const pv = this.rd(a[1]), sv = this.rd(a[0]);
    const Ts = Math.max(10, D[p]), act = D[p + 1];
    const sgn = act & 1 ? 1 : -1;
    if (!s) { s = r.mem[i] = { t: 0, e: sgn * (sv - pv), p1: pv, p2: pv, mv: this.rd(a[3]) }; }
    s.t += this.dt;
    if (s.t < Ts) return;
    s.t -= Ts;
    const Kp = D[p + 3] / 100, Ti = D[p + 4] * 100, Td = D[p + 6] * 10;
    const e = sgn * (sv - pv);
    const d = Td ? (Td / Ts) * sgn * (2 * s.p1 - pv - s.p2) : 0;
    s.mv += Kp * (e - s.e + (Ti ? (Ts / Ti) * e : 0) + d);
    const lim = act & 32, hi = lim ? D[p + 22] : 4000, lo = lim ? D[p + 23] : 0;
    s.mv = Math.min(hi, Math.max(lo, s.mv));
    s.e = e; s.p2 = s.p1; s.p1 = pv;
    this.wr(a[3], Math.round(s.mv));
  }
}
const TT = { H: 0, NO: 1, NC: 2, P: 3, F: 4, '=': 5, '<>': 6, '>': 7, '<': 8, '>=': 9, '<=': 10 };
function compile(prog, live) {
  const mem = live ? live.m : null;
  const out = [];
  return prog.rungs.map((r, i) => ({ r, i })).filter(o => !rungEmpty(o.r)).map(({ r, i }) => {
    const R = r.rows.length, C = r.cols;
    const o = {
      i, R, C, cells: [], outs: [], links: [], mem: [],
      inp: new Uint8Array(R * C), outp: new Uint8Array(R * C), on: new Uint8Array(R * C), prev: new Uint8Array(R * C),
      s0: new Uint8Array(R), s1: new Uint8Array(R)
    };
    r.rows.forEach((w, y) => {
      w.cells.forEach((c, x) => {
        if (!c) { o.cells.push(null); return; }
        const t = TT[c.t];
        if (t === 0) o.cells.push({ t });
        else if (t <= 4) {
          const d = dev(c.d);
          o.cells.push({ t, d, n: d.n, arr: null });
          if (mem) o.prev[y * C + x] = mem[d.k][d.n];
        } else o.cells.push({ t, a: dev(c.a), b: dev(c.b) });
      });
      if (w.out) {
        const inf = opInfo(w.out.op);
        o.outs.push({ y, op: inf.base, pulse: inf.pulse, a: w.out.a.map(dev), k: w.out.k ? dev(w.out.k) : null, on: 0 });
      }
    });
    o.oprev = new Uint8Array(o.outs.length).fill(live ? 1 : 0);
    for (let c = 0; c <= C; c++) {
      const L = [];
      for (let y = 1; y < R; y++) if (r.rows[y].v[c]) {
        const a = y - 1; let b = y;
        while (b + 1 < R && r.rows[b + 1].v[c]) b++;
        L.push([a, b, 0]); y = b;
      }
      o.links.push(L);
    }
    return o;
  });
}
/* compile 済みの接点へ実メモリを結び付ける */
const rawLoad = Plc.prototype.load;
Plc.prototype.load = function (prog, keep) {
  const e = rawLoad.call(this, prog, keep);
  if (!e.length) this.code.forEach(r => r.cells.forEach(c => { if (c && c.d) c.arr = this.m[c.d.k]; }));
  return e;
};

/* 保存・書き出し用の短い文字列 */
const C2 = { NO: 'a', NC: 'b', P: 'p', F: 'f' }, R2 = { a: 'NO', b: 'NC', p: 'P', f: 'F' };
function pack(p) {
  const cell = c => !c ? '' : c.t === 'H' ? '-' : c.t === 'Q' ? '?' : CMP[c.t] ? c.t + ' ' + (c.a || '?') + ' ' + (c.b || '?') : C2[c.t] + (c.d || '?');
  const out = o => !o ? '' : o.op === 'Q' ? 'Q' : [o.op, ...(o.a || []).map(x => x || '?')].join(' ') + (o.k ? ' /' + o.k : '');
  return JSON.stringify({ n: p.cols, cm: p.cm, r: p.rungs.map(r => [r.note || '', r.head || '', ...r.rows.map(w => [w.cells.map(cell).join('|'), out(w.out), w.v.join('')].join('~'))]) });
}
function unpack(s) {
  const o = typeof s === 'string' ? JSON.parse(s) : s, n = o.n;
  const cell = t => { if (!t) return null; if (t === '-') return { t: 'H' }; if (t === '?') return { t: 'Q', q: 1 }; const m = /^(=|<>|>=|<=|>|<) (\S+) (\S+)$/.exec(t); const f = x => (x === '?' ? null : norm(x)); if (m) return { t: m[1], a: f(m[2]), b: f(m[3]) }; if (!R2[t[0]]) throw new Error('読めない接点: ' + t); return { t: R2[t[0]], d: f(t.slice(1)) }; };
  const out = t => { if (!t) return null; if (t === 'Q') return { op: 'Q', q: 1 }; const [b, k] = t.split(' /'), p = b.split(' '); if (!opInfo(p[0])) throw new Error('読めない命令: ' + t); const r = { op: p[0], a: p.slice(1).map(x => (x === '?' ? null : norm(x))) }; if (k) r.k = norm(k); return r; };
  const rungs = o.r.map(r => { const g = { cols: n, rows: r.slice(2).map(w => { const [c, u, v] = w.split('~'); const cs = c.split('|').map(cell); while (cs.length < n) cs.push(null); const vs = [...(v || '')].map(Number); while (vs.length <= n) vs.push(0); return { cells: cs, out: out(u), v: vs }; }) }; if (r[0]) g.note = r[0]; if (r[1]) g.head = r[1]; return g; });
  const p = { cols: n, rungs }; if (o.cm) p.cm = o.cm; return p;
}
G.PLC = { pack, unpack, dev, isBit, isWordSrc, isWordDst, oct, OPS, CMP, opInfo, fromIL, emptyRung, widen, check, rungEmpty, clone, Plc, SIZE };
})(typeof window !== 'undefined' ? window : globalThis);
