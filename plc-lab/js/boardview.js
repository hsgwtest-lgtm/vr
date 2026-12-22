// ラダー盤の3D：回路を盤に刷り、通電を光らせ、差しこめるブロックを並べる
import * as THREE from 'three';
import { Kit, C, FONT, Screen, rr } from './kit.js';
import { BOARD } from './layout.js';
import { IO } from './io.js';
import { block, dev } from './ladder.js';
import { LESSONS } from './lessons.js';
import { WORD, explain } from './words.js';

const W = 1.92, H = 1.16, PX = 860, X0 = -0.89, X1 = 0.89, CO = 0.36, RH = 0.158, NH = 0.05, CARD = 0.18;
const MEMO = { M0: '運転中', M1: '運転', M2: '運転中', M90: '異常', M50: '不良', T0: 'タイマ', C0: '回数', M100: '1つ目', M101: '2つ目', M102: '3つ目', M103: '4つ目', M106: '6個先', M112: '12個先', M115: '15個先', M20: '入口通過', M21: '来る時期', M25: '照合休み', M26: '検査通過', M31: '来る時期', M32: '良品', M33: '手直し', M35: '照合休み', M42: '良品を運搬', M43: '手直しを運搬', M91: 'リセット', D0: '数の箱', D2: '異常コード', D200: '置き位置' };
const MAIN = { M0: '準備OK', M1: '自動運転', T0: '起動予告', T1: '供給パルス', C1: '供給の間隔', T3: '排出の待ち', M27: '排出の確認中', T4: '起動の待ち', M40: 'パレット交換', T7: '渋滞', T9: '排出の遅れ', T10: 'ブザー時間', C2: '休む長さ', C3: '休む長さ', M92: '記憶を消す', M112: '12個先', M222: '来なかった', M301: '来なかった', D0: '生産数', D1: '目標', D3: '手直し数' };
/* 番号の呼び名。names：その歩だけの呼び名　main：ふだんのラインでの呼び名 */
export const cm = (d, main, names) => names?.[d] || IO[d] || (main && MAIN[d]) || MEMO[d] || '';
export const kv = (o) => (o.k ? (o.a[0][0] === 'C' ? `${o.k.slice(1)}回` : `${(+o.k.slice(1) / 10).toFixed(1)}秒`) : '');

/* 記号を描く。中心 (x,y)、col＝線の色 */
function sym(c, t, x, y, col, s = 1) {
  c.strokeStyle = col; c.lineWidth = 5 * s; c.lineCap = 'round'; c.beginPath(); const g = 12 * s, h = 21 * s; c.moveTo(x - g, y - h); c.lineTo(x - g, y + h); c.moveTo(x + g, y - h); c.lineTo(x + g, y + h);
  if (t === 'NC') { c.moveTo(x - g * 1.7, y + h); c.lineTo(x + g * 1.7, y - h); } if (t === 'P') { c.moveTo(x, y + h * 0.8); c.lineTo(x, y - h * 0.8); c.moveTo(x - 7 * s, y - h * 0.35); c.lineTo(x, y - h * 0.85); c.lineTo(x + 7 * s, y - h * 0.35); } if (t === 'F') { c.moveTo(x, y - h * 0.8); c.lineTo(x, y + h * 0.8); c.moveTo(x - 7 * s, y + h * 0.35); c.lineTo(x, y + h * 0.85); c.lineTo(x + 7 * s, y + h * 0.35); } c.stroke();
}
const text = (c, t, x, y, s, f, max, a = 'center') => { c.fillStyle = f; c.textAlign = a; c.textBaseline = 'middle'; c.font = `${s}px ${FONT}`; const m = c.measureText(t).width; if (max && m > max) c.font = `${s * max / m}px ${FONT}`; c.fillText(t, x, y); };
const CMP = { '=': '＝', '<>': '≠', '>': '＞', '<': '＜', '>=': '≧', '<=': '≦' };

/* ---- 差しこみブロック ---- */
const BLK = { w: 0.176, h: 0.118, d: 0.046 }, geos = new Map();
const face = (b, name) => (g, w, h) => {
  g.fillStyle = '#fbfaf3'; g.fillRect(0, 0, w, h); const c = { X: '#1d5fbf', Y: '#d1571a', M: '#2b8a57', T: '#7a4fc0', C: '#7a4fc0', D: '#7a4fc0' }[b.d[0]] || C.graph; g.fillStyle = c; g.fillRect(0, 0, w, h * 0.3); text(g, b.d, w / 2, h * 0.16, h * 0.25, '#fff', w * 0.9);
  const y = h * 0.55, cut = b.c ? 14 : b.op === 'OUT' ? 44 : 46; g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.moveTo(4, y); g.lineTo(w / 2 - cut, y); g.moveTo(w / 2 + cut, y); g.lineTo(w - 4, y); g.stroke();
  if (b.c) sym(g, b.t, w / 2, y, C.ink, 0.92); else if (b.op !== 'OUT') { g.lineWidth = 4; rr(g, w / 2 - 44, y - 19, 88, 38, 4); g.stroke(); text(g, b.op, w / 2, y + 1, h * 0.24, C.ink, 76); } else { g.lineWidth = 5; g.beginPath(); g.arc(w / 2 - 14, y, 28, 2.2, 4.08); g.stroke(); g.beginPath(); g.arc(w / 2 + 14, y, 28, -0.94, 0.94); g.stroke(); if (b.k) text(g, kv(b.out), w / 2, y + 1, h * 0.18, C.ink, 62); }
  text(g, [b.c ? { NO: 'a接点', NC: 'b接点', P: '立上り' }[b.t] : b.k ? '' : b.op === 'OUT' ? 'コイル' : '', name].filter(Boolean).join('　'), w / 2, h * 0.88, h * 0.155, '#3b4a48', w * 0.94);
};
function blockGeo(id, name) {
  const key = `${id}|${name}`; if (geos.has(key)) return geos.get(key); const b = block(id), k = new Kit(), { w, h, d } = BLK, col = b.c ? '#e9e5d6' : '#f0d9c0';
  if (b.c) k.box(w, h, d, 0, 0, 0, col, { c: 0.008, m: 'paint' }); else { const r = h / 2, p = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + Math.PI * i / 8; p.push([w / 2 - r * 0.62 + Math.cos(a) * r * 0.62, Math.sin(a) * r]); } for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + Math.PI * i / 8; p.push([-w / 2 + r * 0.62 + Math.cos(a) * r * 0.62, Math.sin(a) * r]); } k.ext(p, d, 0, 0, 0, col, { c: 0.007, m: 'paint' }); }
  k.label(b.c ? w - 0.016 : w - 0.03, h - 0.016, 0, 0, d / 2 + 0.0008, face(b, name), { dpm: 1150, key: 'blk' + key, under: '#fbfaf3' }); for (const x of [-1, 1]) k.cyl(0.007, 0.018, x * (w / 2 - 0.02), 0, -d / 2 - 0.006, C.amber, { ax: 'z', seg: 8, m: 'metal' }); const g = k.geo(); g.computeBoundingSphere(); geos.set(key, g); return g;
}
export function boardStatic(k) {
  for (const L of LESSONS) for (const s of L.steps) for (const id of s.board?.blocks || []) blockGeo(id, cm(id.split(' ')[1], false, s.board.names));
  k.push(BOARD.x, 0, BOARD.z, 0, BOARD.ry); const y = BOARD.y; k.box(W + 0.12, H + 0.12, 0.05, 0, y, -0.005, C.alu, { m: 'metal' }); k.box(W + 0.02, H + 0.02, 0.01, 0, y, 0.022, '#214f45', { c: 0, g: 0.1 });
  for (const q of [-1, 1]) { k.box(0.06, y - 0.5, 0.06, q * (W / 2 - 0.02), (y - 0.5) / 2 + 0.06, -0.01, C.alu, { m: 'metal' }); k.box(0.07, 0.06, 0.62, q * (W / 2 - 0.02), 0.1, 0.08, C.alu, { m: 'metal' }); for (const z of [-0.18, 0.34]) k.cyl(0.045, 0.035, q * (W / 2 - 0.02), 0.045, z, C.black, { ax: 'x', m: 'rubber' }); }
  k.box(W + 0.06, 0.03, 0.34, 0, 0.76, 0.2, C.wood, { m: 'matte', c: 0.006 }); k.box(W + 0.06, 0.05, 0.02, 0, 0.775, 0.37, C.wood, { m: 'matte', c: 0.004 }); for (let i = 0; i < 4; i++) { k.push(-0.74 + i * 0.215, 0.805, 0.22, -0.75); k.box(0.195, 0.135, 0.02, 0, 0, -0.03, C.graph, { c: 0.004 }); k.box(0.195, 0.014, 0.05, 0, -0.066, -0.01, C.graph, { c: 0.003 }); k.pop(); }
  k.label(0.3, 0.05, -0.42, 0.766, 0.3815, 'ブロック置き場', { dpm: 700, under: C.wood }); k.label(0.28, 0.05, 0.62, 0.766, 0.3815, '手元のボタン', { dpm: 700, under: C.wood });
  k.box(0.186, 0.86, 0.03, W / 2 + 0.153, y + 0.13, 0.004, C.beige, { c: 0.006, m: 'paint' }); k.box(0.1, 0.34, 0.06, W / 2 + 0.115, y + 0.12, 0, C.graph, { c: 0.01, m: 'paint' }); k.label(0.166, 0.06, W / 2 + 0.153, y + 0.5, 0.0195, '▲ PLC停止', { dpm: 900, line: C.red, under: C.beige }); k.label(0.166, 0.09, W / 2 + 0.153, y - 0.22, 0.0195, '▼ PLCへ\n書き込み', { dpm: 900, line: C.green, under: C.beige }); k.pop();
}

export class BoardView {
  constructor(scene, mat, shadow) {
    this.g = new THREE.Group(); this.g.position.set(BOARD.x, 0, BOARD.z); this.g.rotation.y = BOARD.ry; scene.add(this.g); this.g.updateMatrixWorld(true); this.mat = mat;
    this.scr = new Screen(W, H, Math.round(W * PX), Math.round(H * PX), (c, w, h) => this.print(c, w, h), { alpha: true }); this.scr.m.position.set(0, BOARD.y, 0.0345); this.scr.m.renderOrder = 2; this.g.add(this.scr.m);
    const N = 260; this.wire = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), N); this.wire.count = 0; this.wire.frustumCulled = false; for (let i = 0; i < N; i++) this.wire.setColorAt(i, new THREE.Color(0, 0, 0)); this.g.add(this.wire);
    this.blocks = Array.from({ length: 4 }, (_, i) => { const m = new THREE.Mesh(blockGeo('a X0', IO.X0), mat); m.visible = false; this.g.add(m); shadow.add(m); return { m, i, held: null, p: new THREE.Vector3(), q: new THREE.Quaternion() }; });
    const k = new Kit(); k.cyl(0.03, 0.09, 0, 0, 0, C.steel, { ax: 'x', m: 'metal' }); k.box(0.024, 0.25, 0.024, 0, 0.125, 0, C.steel, { m: 'metal' }); k.rev([[0, 0], [0.026, 0.008], [0.036, 0.034], [0.026, 0.06], [0, 0.068]], 0, 0.23, 0, C.red, { m: 'paint' }); this.lever = k.mesh(mat); this.lever.position.set(W / 2 + 0.115, BOARD.y + 0.12, 0.05); this.g.add(this.lever); shadow.add(this.lever); this.la = 1; this.pull = null; this.edit = 0; this.editT = 0;
    /* 南京錠：盤を見るだけのときは、レバーを動かせない */
    const n = new Kit(), am = { m: 'metal', c: 0.004 }; n.box(0.062, 0.05, 0.024, 0, 0, 0, C.amber, am); n.cyl(0.007, 0.004, 0, -0.002, 0.013, C.black, { ax: 'z', seg: 10 }); n.pipe([[-0.019, 0.02, 0], [-0.019, 0.05, 0], [-0.01, 0.063, 0], [0.01, 0.063, 0], [0.019, 0.05, 0], [0.019, 0.02, 0]], 0.0055, C.steel, { m: 'metal' }); n.label(0.13, 0.05, 0, -0.055, 0.012, '学習で使います', { dpm: 1000, line: C.amber }); this.lock = n.mesh(mat); this.lock.position.set(W / 2 + 0.115, BOARD.y - 0.02, 0.045); this.g.add(this.lock); shadow.add(this.lock);
    /* 記号を指さしたときに出る、説明の札 */
    this.tipS = new Screen(0.88, 0.2, 1320, 300, (c, w, h) => this.printTip(c, w, h), { alpha: true }); const t = this.tipM = this.tipS.m; t.visible = false; t.renderOrder = 26; t.material.depthTest = false; this.g.add(t); this.tip = null; this.tipT = 0; this.near = null; this.nearT = 0; this.o1 = new THREE.Vector3(); this.d1 = new THREE.Vector3(); this.m1 = new THREE.Matrix4();
    this.ver = -1; this.card = ''; this.parts = []; this.sock = []; this.items = []; this.o = new THREE.Object3D(); this.col = new THREE.Color(); this.tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0, 0)); this.iq = new THREE.Quaternion(); this.v = new THREE.Vector3();
  }
  /* 手 h が指している記号かブロック。指先が盤に近ければ指先、遠ければ手の向く先を見る */
  ask(h) {
    const b = this.b; if (!b) return null; const t = h.hover; if (t && t.kind === 'block') { const B = b.blocks[t.i], m = this.blocks[t.i]; return B ? { key: `b${t.i}${B.id}`, q: B.c ? B.cell : B.out, x: m.p.x, y: m.p.y - BOARD.y, z: m.p.z, w: 0.1, h: 0.075, up: B.at < 0 } : null; }
    this.m1.copy(this.g.matrixWorld).invert(); const o = this.o1.copy(h.tip).applyMatrix4(this.m1); if (h.flat || Math.abs(o.z - 0.06) > 0.09 || Math.abs(o.x) > W / 2) { o.copy(h.org).applyMatrix4(this.m1); const d = this.d1.copy(h.dir).transformDirection(this.m1), k = (0.035 - o.z) / d.z; if (o.z < 0.05 || d.z > -0.08 || k > (h.flat ? 6 : 3.2)) return null; o.addScaledVector(d, k); }
    return this.pick(o.x, o.y - BOARD.y);
  }
  pick(x, y) {
    const b = this.b; let best = null, s = 9; for (const [i, q] of this.items.entries()) { if (q.note) continue; const w = q.sock ? 0.1 : q.c ? Math.max(0.085, Math.min(0.12, q.w * 0.4)) : q.box ? 0.155 : 0.1, dx = Math.abs(x - q.x), dy = Math.abs(y - q.y); if (dx > w || dy > 0.075) continue; const d = dx + dy; if (d < s) { s = d; best = { key: `${b.ver}.${i}`, w, h: 0.075, x: q.x, y: q.y, z: 0.05, q: q.c || q.o }; if (q.sock) { const k = b.sockets[q.s], B = k && k.has >= 0 ? b.blocks[k.has] : null; best.q = B ? (B.c ? B.cell : B.out) : { t: 'Q' }; } } }
    return best;
  }
  /* 札を出す・しまう。少しの間、指しつづけたら出る。stay：離したあとも残す秒数 */
  point(q, dt, stay = 0.5) {
    if (q && q.key !== this.tip?.key) { if (q.key !== this.near) { this.near = q.key; this.nearT = 0; } this.nearT += dt; if (this.nearT > 0.35) this.show(q); } else if (!q) this.near = null;
    if (q && this.tip && q.key === this.tip.key) { this.tip.x = q.x; this.tip.y = q.y; this.tip.z = q.z; this.tipT = Math.max(this.tipT, stay); } else this.tipT -= dt; if (this.tip && this.tipT <= 0) this.tip = null;
    const m = this.tipM, t = this.tip; m.visible = !!t && !this.flat; if (!m.visible) return; const lim = W / 2 - 0.44, low = t.up || t.y < -0.2; m.position.set(Math.max(-lim, Math.min(lim, t.x)), BOARD.y + t.y + (t.up ? 0.215 : low ? 0.195 : -0.195), Math.max(0.11, t.z + 0.05));
  }
  show(q, stay = 0.5) { const b = this.b, [a, c] = explain(q.q, (d) => cm(d, b.mode === 'watch', b.names)); this.tip = { ...q, a, c }; this.tipT = stay; this.tipS.want(`${a}|${c}`); return this.tip; }
  /* 記号の説明ではない、ひとことの知らせ */
  note(a, c, stay = 4, x = 0) { this.tip = { key: 'note', q: null, x, y: 0, z: 0, a, c }; this.tipT = stay; this.tipS.want(`${a}|${c}`); }
  printTip(c, w, h) { const t = this.tip; if (!t) return; c.clearRect(0, 0, w, h); c.fillStyle = '#fbfaf3'; rr(c, 6, 6, w - 12, h - 12, 26); c.fill(); c.lineWidth = 9; c.strokeStyle = '#ffd23d'; c.stroke(); text(c, t.a, w / 2, h * 0.34, 72, C.ink, w - 70); text(c, t.c, w / 2, h * 0.7, 54, '#2b5c86', w - 70); }
  home(i, out) { return out.set(-0.74 + i * 0.215, 0.815, 0.232); }
  /* 差しこみ口 s の位置（盤の座標） */
  at(s, out) { const q = this.sock[s]; return out.set(q.X, BOARD.y + q.Y, 0.052); }
  layout(b) {
    const R = b.rungs, cols = b.prog.cols, used = Math.max(1, ...R.map((r) => Math.max(...r.rows.map((w) => { let m = 0; w.cells.forEach((c, i) => { if (c && c.t !== 'H') m = i + 1; }); w.v.forEach((v, i) => { if (v && i < cols) m = Math.max(m, i); }); return m; })))), n = Math.max(2, used), cw = Math.min(0.46, (X1 - X0 - CO) / n), xc = X1 - CO, cx = (c) => (c >= cols ? xc : X0 + Math.min(c, n) * cw);
    const total = R.reduce((s, r) => s + r.rows.length * RH + (r.note ? NH : 0.012), 0); const cap = this.cap = b.room && total <= 0.9 ? CARD : 0; let Y = cap ? Math.min(H / 2 - 0.11 - cap, total / 2 - 0.035 - cap / 2) : Math.min(H / 2 - 0.15, total / 2 - 0.02); this.items = []; this.sock = []; const P = this.parts = [], th = 0.0075;
    const wire = (xa, ya, xb, yb, i, f) => P.push({ x: (xa + xb) / 2, y: (ya + yb) / 2, w: Math.abs(xb - xa) + (ya === yb ? 0.001 : th), h: Math.abs(yb - ya) + th, i, f, k: 0 });
    /* 差しこみ口：通電すると、ブロックのまわりの枠が光る */
    const frame = (x, y, i, f) => { for (const q of [-1, 1]) { P.push({ x, y: y + q * 0.07, w: 0.205, h: 0.011, i, f, k: 1, b: 1 }); P.push({ x: x + q * 0.097, y, w: 0.011, h: 0.14, i, f, k: 1, b: 1 }); } };
    R.forEach((r, i) => {
      if (r.note) { this.items.push({ note: r.note, n: (b.mode === 'watch' ? b.first : 0) + i + 1, y: Y + 0.012 }); Y -= NH; } else Y -= 0.012; const y0 = Y - RH / 2 + 0.03;
      r.rows.forEach((w, y) => {
        const yy = y0 - y * RH; let end = cols; while (end > 0 && w.cells[end - 1] && w.cells[end - 1].t === 'H' && end > n) end--;
        w.cells.forEach((c, x) => {
          if (!c || x >= n && x !== end) return; const a = cx(x), e = x >= n ? xc : cx(x + 1), id = y * cols + x, sock = b.sockets.findIndex((s) => s.i === i && s.y === y && s.x === x && s.c); if (x >= n) { wire(a, yy, e, yy, i, (q) => q.inp[id]); return; }
          const m = (a + e) / 2; if (c.t === 'H') { wire(a, yy, e, yy, i, (q) => q.inp[id]); return; } const g = sock >= 0 ? 0.095 : CMP[c.t] ? 0.085 : 0.02; wire(a, yy, m - g, yy, i, (q) => q.inp[id]); wire(m + g, yy, e, yy, i, (q) => q.outp[id]);
          if (sock >= 0) { this.sock[sock] = { X: m, Y: yy }; this.items.push({ sock: 1, s: sock, x: m, y: yy }); frame(m, yy, i, (q) => q.on[id]); } else { this.items.push({ c, x: m, y: yy, w: e - a }); P.push({ x: m, y: yy, w: CMP[c.t] ? 0.165 : 0.034, h: 0.05, i, f: (q) => q.on[id], k: 1 }); }
        });
        w.v.forEach((v, c) => { if (v && y) wire(cx(c), yy + RH, cx(c), yy, i, (q) => { for (const L of q.links[c]) if (y > L[0] && y <= L[1]) return L[2]; return 0; }); });
        if (w.out) {
          const m = (xc + X1) / 2, f = (q) => { const o = q.outs.find((u) => u.y === y); return o ? o.on : 0; }, sock = b.sockets.findIndex((s) => s.i === i && s.y === y && !s.c), box = !['OUT', 'Q'].includes(w.out.op), g = sock >= 0 ? 0.095 : box ? 0.15 : 0.062; wire(xc, yy, m - g, yy, i, f); wire(m + g, yy, X1, yy, i, f);
          if (sock >= 0) { this.sock[sock] = { X: m, Y: yy }; this.items.push({ sock: 1, s: sock, x: m, y: yy, coil: 1 }); frame(m, yy, i, f); P.push({ x: m, y: yy - 0.088, w: 0.16, h: 0.012, sk: sock, i, k: 2 }); } else { this.items.push({ o: w.out, x: m, y: yy, box }); P.push({ x: m, y: yy, w: box ? 0.29 : 0.1, h: box ? 0.07 : 0.062, i, f, k: 1 }); }
          const d = w.out.op === 'OUT' && w.out.a && dev(w.out.a[0]); if (d && /^(T|C)$/.test(d.k)) P.push({ x: m, y: yy - 0.05, w: 0.14, h: 0.011, bar: d, set: dev(w.out.k), i, k: 2 });
        }
      });
      Y -= r.rows.length * RH;
    });
    this.wire.count = P.length; P.forEach((p, i) => { this.o.position.set(p.x, BOARD.y + p.y, p.k ? 0.029 : 0.031); this.o.scale.set(p.w, p.h, 0.004); this.o.updateMatrix(); this.wire.setMatrixAt(i, this.o.matrix); p.v = -1; }); this.wire.instanceMatrix.needsUpdate = true;
  }
  print(c, w, h) {
    const b = this.b, X = (x) => (x + W / 2) * PX, Y = (y) => (H / 2 - y) * PX; const watch = b.mode === 'watch', rest = b.mode === 'rest', u = this.ui, here = !watch && !rest && u && u.do && u.at === 'board', ok = here && u.state === 'ok', hint = here && !ok && u.hint, head = rest ? b.note : watch ? (b.pages[b.page]?.head || '回路はありません') : ok ? '✓ できました' : hint ? `！ ${hint}` : here ? u.do : b.on ? 'いま動いている回路' : 'ブロックを差して、回路をつくる'; c.clearRect(0, 0, w, h); c.fillStyle = ok ? '#1e8a55' : hint ? '#a3480f' : '#1f6a53'; c.fillRect(0, 0, w, 74); text(c, watch ? 'いま動いているラダー' : 'ラダー盤', 30, 38, 40, '#ffe9a8', 460, 'left'); text(c, head, watch ? 520 : 250, 38, 38, '#fff', watch ? w - 900 : w - (rest ? 280 : 560), 'left');
    if (!watch && !rest) { const [t, f, g] = !b.on ? ['■ PLC停止中', '#fbfaf3', '#c3271e'] : this.editT > 0 ? ['✓ 反映しました', '#ffd23d', C.ink] : ['● PLC動作中', '#fbfaf3', '#12703c']; c.fillStyle = f; rr(c, w - 288, 8, 274, 58, 12); c.fill(); text(c, t, w - 151, 39, 33, g, 254); }      // 盤とPLCの関係を、いつも出しておく
    if (watch && b.pages.length > 1) { for (const [q, t] of [[0, '◀ 前'], [1, '次 ▶']]) { c.fillStyle = '#f6c61d'; rr(c, w - 330 + q * 165, 8, 150, 58, 10); c.fill(); text(c, t, w - 255 + q * 165, 38, 32, C.ink, 140); } text(c, `${b.page + 1}/${b.pages.length}`, w - 400, 38, 30, '#dff0e8', 100); }
    const cap = Math.round(this.cap * PX); c.strokeStyle = '#f2efe2'; c.lineWidth = 9; c.beginPath(); c.moveTo(X(X0) - 4, 96 + cap); c.lineTo(X(X0) - 4, h - 22); c.moveTo(X(X1) + 4, 96 + cap); c.lineTo(X(X1) + 4, h - 22); c.stroke(); if (cap && b.card) this.printCard(c, X(X0) - 8, 88, X(X1) - X(X0) + 16, cap - 12, WORD[b.card]); const cr = '#f7f4e6', su = '#9fc6b6';
    if (b.more) text(c, `＋ この盤に出していない回路：${b.more}`, X(X0) + 14, h - 36, 27, '#ffe9a8', X(X1) - X(X0) - 28, 'left');
    for (const q of this.items) {
      const x = X(q.x || 0), y = Y(q.y);
      if (q.note) { text(c, `${q.n}`, X(X0) + 14, y + 4, 24, '#ffe9a8', 60, 'left'); text(c, q.note, X(X0) + 62, y + 4, 26, su, w - 260, 'left'); }
      else if (q.sock) { c.setLineDash([12, 9]); c.lineWidth = 5; c.strokeStyle = '#ffd23d'; rr(c, x - 78, y - 54, 156, 108, q.coil ? 46 : 10); c.stroke(); c.setLineDash([]); text(c, '？', x, y + 2, 58, '#ffd23d'); }
      else if (q.c) { const k = q.c; if (CMP[k.t]) { c.strokeStyle = cr; c.lineWidth = 4; rr(c, x - 73, y - 27, 146, 54, 6); c.stroke(); text(c, `${k.a}${CMP[k.t]}${k.b}`, x, y + 1, 27, cr, 136); } else { sym(c, k.t, x, y, cr); text(c, k.d, x, y - 42, 33, cr, q.w * PX - 10); text(c, cm(k.d, watch, b.names), x, y + 42, 23, su, q.w * PX - 8); } }
      else if (q.o) { const o = q.o; if (q.box) { c.strokeStyle = cr; c.lineWidth = 4; rr(c, x - 127, y - 31, 254, 62, 6); c.stroke(); text(c, `${o.op} ${o.a.join(' ')}`, x, y + (o.a.length === 1 && cm(o.a[0], watch, b.names) ? -9 : 1), 28, cr, 240); if (o.a.length === 1) text(c, cm(o.a[0], watch, b.names), x, y + 17, 20, su, 236); } else { c.strokeStyle = cr; c.lineWidth = 5; c.beginPath(); c.arc(x - 16, y, 38, 2.35, 3.93); c.stroke(); c.beginPath(); c.arc(x + 16, y, 38, -0.79, 0.79); c.stroke(); text(c, o.a[0], x, y + 1, 32, cr, 78); text(c, [kv(o), cm(o.a[0], watch, b.names)].filter(Boolean).join('　'), x, y - 47, 23, su, 260); } }
    }
  }
  /* 「新しく習うこと」：大きな見本と、ひとことの説明 */
  printCard(c, x, y, w, h, q) {
    c.fillStyle = '#fbfaf3'; rr(c, x, y, w, h, 16); c.fill(); c.fillStyle = '#ffd23d'; rr(c, x, y, 214, h, 16); c.fill(); c.fillRect(x + 190, y, 24, h); text(c, '新しく', x + 107, y + h * 0.34, 36, C.ink, 190); text(c, '習うこと', x + 107, y + h * 0.68, 36, C.ink, 190);
    const m = x + 214 + 190, my = y + h * 0.6, I = C.ink, line = (...p) => { c.strokeStyle = I; c.lineWidth = 5; c.beginPath(); for (let i = 0; i < p.length; i += 4) { c.moveTo(p[i], p[i + 1]); c.lineTo(p[i + 2], p[i + 3]); } c.stroke(); }, con = (t, d, a, b, s = 1.2) => { sym(c, t, a, b, I, s); text(c, d, a, b - 25 * s - 14, 30, I, 130); };
    const coil = (d, a, b, k) => { c.strokeStyle = I; c.lineWidth = 6; c.beginPath(); c.arc(a - 18, b, 42, 2.35, 3.93); c.stroke(); c.beginPath(); c.arc(a + 18, b, 42, -0.79, 0.79); c.stroke(); text(c, d, a, b + 1, 34, I, 84); if (k) text(c, k, a, b - 50, 28, I, 160); };
    if (q.sym === '直列') { line(m - 150, my, m - 74, my, m - 42, my, m + 42, my, m + 74, my, m + 150, my); con('NO', 'X0', m - 58, my); con('NO', 'X3', m + 58, my); }
    else if (q.sym === '並列' || q.sym === '保持') { const a = q.sym === '保持' ? m - 62 : m, y1 = y + h * 0.32, y2 = y + h * 0.77, e = q.sym === '保持' ? m + 60 : m + 140; line(m - 150, y1, a - 13, y1, a + 13, y1, e, y1, a - 62, y1, a - 62, y2, a + 62, y1, a + 62, y2, a - 62, y2, a - 13, y2, a + 13, y2, a + 62, y2); for (const [d, b] of [['X0', y1], [q.sym === '保持' ? 'Y10' : 'X3', y2]]) { sym(c, 'NO', a, b, I, 0.8); text(c, d, a - 38, b - 18, 24, I, 48); } if (q.sym === '保持') { coil('Y10', m + 116, y1 + 2); } }
    else if (q.sym === '送り') { const bw = 62; for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const a = m - 124 + i * bw, b = y + 14 + r * (h * 0.5 + 2), on = i === r; c.fillStyle = on ? '#2b8a57' : '#e4e8e0'; c.strokeStyle = I; c.lineWidth = 4; c.beginPath(); c.rect(a, b, bw, 42); c.fill(); c.stroke(); if (on) text(c, 'ON', a + bw / 2, b + 22, 28, '#fff', 54); } c.fillStyle = '#d1571a'; const a = m - 124 + bw, b = y + 14 + 42; c.beginPath(); c.moveTo(a - 16, b + 3); c.lineTo(a + 30, b + h * 0.5 - 42); c.lineWidth = 7; c.strokeStyle = '#d1571a'; c.stroke(); c.beginPath(); c.arc(a + 30, b + h * 0.5 - 42, 8, 0, 7); c.fill(); }
    else { const b = block(q.sym); if (b.c) { line(m - 130, my, m - 20, my, m + 20, my, m + 130, my); con(b.t, b.d, m, my, 1.45); } else if (b.op === 'OUT') { line(m - 130, my, m - 62, my, m + 62, my, m + 130, my); coil(b.d, m, my, b.k ? kv(b.out) : ''); } else { const v = y + h * 0.5; line(m - 140, v, m - 96, v, m + 96, v, m + 140, v); c.lineWidth = 5; rr(c, m - 96, v - 34, 192, 68, 8); c.stroke(); text(c, `${b.op} ${b.d}`, m, v + 2, 38, I, 176); } }
    const tx = x + 214 + 390, tw = w - 214 - 420; text(c, q.name, tx, y + h * 0.31, 50, C.deep, tw, 'left'); text(c, q.text, tx, y + h * 0.71, 42, C.ink, tw, 'left');
  }
  sync(g, dt, held) {
    const b = this.b = g.board; this.ui = g.ui; if (b.edit !== this.edit) { this.edit = b.edit; this.editT = 1.6; } this.editT -= dt; const dk = [g.ui.do, g.ui.state, g.ui.hint, b.on, this.editT > 0].join('|'); if (this.dk !== dk) { this.dk = dk; this.scr.dirty = true; } if (b.card !== this.card) { this.card = b.card; this.scr.dirty = true; } if (b.ver !== this.ver) { this.ver = b.ver; this.layout(b); this.scr.dirty = true; this.tip = null; this.pull = null; this.editT = 0; this.blocks.forEach((q, i) => { const B = b.blocks[i]; q.m.visible = !!B; q.held = null; if (B) { q.m.geometry = blockGeo(B.id, cm(B.d, false, b.names)); if (B.at >= 0) { this.at(B.at, q.p); q.q.identity(); } else { this.home(i, q.p); q.q.copy(this.tq); } } }); }
    /* 通電 */
    let ch = false; const plc = g.sim.plc, lv = b.rungs.map((r, i) => b.live(i)); this.parts.forEach((p, i) => {
      const q = lv[p.i]; if (p.k === 2) { const B = p.sk != null ? b.blocks[b.sockets[p.sk]?.has] : null, d = p.sk == null ? p.bar : B && B.op === 'OUT' && /^[TC]/.test(B.d) ? dev(B.d) : null, on = q && d ? Math.min(1, plc.rd(d) / Math.max(1, plc.rd(p.set || dev(B.k)))) : 0, s = d ? Math.max(0.02, on) : 0; if (p.s == null || Math.abs(s - p.s) > 0.01) { p.s = s; this.o.position.set(p.x - p.w * (1 - s) / 2, BOARD.y + p.y, 0.03); this.o.scale.set(p.w * s, d ? p.h : 0, 0.004); this.o.updateMatrix(); this.wire.setMatrixAt(i, this.o.matrix); this.wire.instanceMatrix.needsUpdate = true; this.wire.setColorAt(i, this.col.setRGB(1, 0.75, 0.1)); ch = true; } return; }
      const v = q ? (p.f(q) ? 1 : 0) : 0; if (v === p.v) return; p.v = v; ch = true; this.wire.setColorAt(i, p.k && !(p.b && v) ? (v ? this.col.setRGB(0.02, 0.5, 0.62) : this.col.setRGB(0.015, 0.062, 0.048)) : v ? this.col.setRGB(0.15, 0.95, 1.0) : this.col.setRGB(0.16, 0.24, 0.21));
    }); if (ch) this.wire.instanceColor.needsUpdate = true;
    /* ブロック：差した所か、置き場へ、すっと動く */
    const e = 1 - Math.exp(-dt * 16); this.blocks.forEach((q, i) => { const B = b.blocks[i]; if (!B) return; if (!q.held) { if (B.at >= 0) { this.at(B.at, this.v); q.q.slerp(this.iq.identity(), e); } else { this.home(i, this.v); q.q.slerp(this.tq, e); } q.p.lerp(this.v, e); } q.m.position.copy(q.p); q.m.quaternion.copy(q.q); });
    /* レバー：下がっていれば、PLCは盤のとおりに動いている。上がっていれば、止まっている。盤を使わないときは、下がったまま動かない */
    this.lock.visible = b.mode !== 'build'; if (!this.grip) this.la += ((this.pull ?? (b.mode !== 'build' || b.on ? 1 : 0)) - this.la) * (1 - Math.exp(-dt * 10)); if (this.pull != null && Math.abs(this.la - this.pull) < 0.04) { this.pull = null; this.fire = 1; } this.lever.rotation.x = 0.25 + this.la * 1.75;
  }
}
export { W as BW, H as BH, BLK };
