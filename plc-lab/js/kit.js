// 3D部品をつくる道具。色・つや・文字を頂点に持たせ、1つのメッシュにまとめて描画回数を減らす
import * as THREE from 'three';
export const C = {
  beige: '#cbc5b0', beige2: '#b7b09a', white: '#f1f0e8', steel: '#aeb8b5', alu: '#c9d0cd', dark: '#2d3638', graph: '#3c474a', black: '#1f2628',
  orange: '#f0641f', orange2: '#cf4c10', red: '#d7332a', green: '#22a45d', amber: '#f2a21c', yellow: '#f6c61d', blue: '#2267cf', sky: '#7fb8dd',
  belt: '#33413d', wood: '#c99f6b', duct: '#8f9a98', part: '#2b6fd6', cap: '#f4f2ea', line: '#f2efe2', wall: '#e7e2d1', mint: '#8fb5a2', deep: '#1f6a53', ink: '#17231e',
};
// つや・金属の組：m を省くと satin
const MAT = { matte: [0.03, 0], satin: [0.28, 0], paint: [0.62, 0], metal: [0.6, 1], chrome: [0.9, 1], rubber: [0.1, 0], tint: [0.3, 1] };
export const FONT = '"Kosugi Maru","Hiragino Maru Gothic ProN","Noto Sans CJK JP","Noto Sans JP",sans-serif';

export function chamferBox(w, h, d, c) {
  const H = [w / 2, h / 2, d / 2], pos = [], V = (ax, s) => [0, 1, 2].map((i) => s[i] * (i === ax ? H[i] : H[i] - c)), S = [-1, 1];
  const tri = (a, b, q) => { const u = b.map((v, i) => v - a[i]), v = q.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = [0, 1, 2].map((i) => a[i] + b[i] + q[i]); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) pos.push(...a, ...q, ...b); else pos.push(...a, ...b, ...q); };
  const quad = (a, b, q, r) => { tri(a, b, q); tri(a, q, r); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, e = (a + 2) % 3; for (const sa of S) { const s = (x, y) => { const o = [0, 0, 0]; o[a] = sa; o[b] = x; o[e] = y; return o; }; quad(V(a, s(-1, -1)), V(a, s(1, -1)), V(a, s(1, 1)), V(a, s(-1, 1))); if (c > 0) for (const sb of S) quad(V(a, s(sb, -1)), V(a, s(sb, 1)), V(b, s(sb, 1)), V(b, s(sb, -1))); } }
  if (c > 0) for (const x of S) for (const y of S) for (const z of S) tri(V(0, [x, y, z]), V(1, [x, y, z]), V(2, [x, y, z]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
/* 回転体。prof: [[半径, 高さ], …]（下→上）。まわりはなめらか、段は角ばらせる */
export function lathe(prof, seg) {
  const pos = [], nor = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, b = ((k + 1) / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const p = [[r0 * ca, y0, r0 * sa], [r1 * ca, y1, r1 * sa], [r1 * cb, y1, r1 * sb], [r0 * cb, y0, r0 * sb]], n = [[nr * ca, ny, nr * sa], [nr * ca, ny, nr * sa], [nr * cb, ny, nr * sb], [nr * cb, ny, nr * sb]];
      for (const q of r0 < 1e-6 ? [0, 1, 2] : r1 < 1e-6 ? [0, 1, 3] : [0, 1, 2, 0, 2, 3]) { pos.push(...p[q]); nor.push(...n[q]); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
export function cylProf(r, h, c, r2 = r) { c = Math.min(c || 0, h / 2, r, r2); return c ? [[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r2, h / 2 - c], [r2 - c, h / 2], [0, h / 2]] : [[0, -h / 2], [r, -h / 2], [r2, h / 2], [0, h / 2]]; }
export function link(len, r0, r1, n = 7) { const a = Math.acos((r0 - r1) / len), o = []; for (let i = 0; i <= n; i++) { const t = a + (2 * Math.PI - 2 * a) * i / n; o.push([r0 * Math.cos(t), r0 * Math.sin(t)]); } for (let i = 0; i <= n; i++) { const t = -a + 2 * a * i / n; o.push([len + r1 * Math.cos(t), r1 * Math.sin(t)]); } return o; }

/* ---- 文字の地図：すべての銘板を1枚の絵に描く ---- */
export class Atlas {
  constructor(size) {
    this.n = size; const c = this.cv = document.createElement('canvas'); c.width = c.height = size; this.g = c.getContext('2d'); this.x = 4; this.y = 4; this.row = 0; this.seen = new Map();   // 左上のかどは「文字なし」用に空けておく
    const t = this.tex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false;
  }
  add(w, h, draw, key) {
    if (key && this.seen.has(key)) return this.seen.get(key);
    w = Math.ceil(w); h = Math.ceil(h); if (this.x + w + 4 > this.n) { this.x = 4; this.y += this.row + 4; this.row = 0; }
    if (this.y + h > this.n) { console.warn('文字の地図がいっぱいです', w, h); this.y = 4; }
    const r = [this.x, this.y, w, h], g = this.g; this.x += w + 4; this.row = Math.max(this.row, h);
    g.save(); g.translate(r[0], r[1]); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore(); if (key) this.seen.set(key, r); return r;
  }
  uv(r) { const n = this.n; return [(r[0] + 0.5) / n, (r[1] + 0.5) / n, (r[0] + r[2] - 0.5) / n, (r[1] + r[3] - 0.5) / n]; }
}
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
/* 銘板：白い板に黒文字 */
export function plate(text, o = {}) {
  return (g, w, h) => {
    if (o.bg !== 'none') { g.fillStyle = o.bg || '#f7f6f0'; rr(g, 0, 0, w, h, o.r == null ? h * 0.14 : o.r); g.fill(); if (o.line) { g.strokeStyle = o.line; g.lineWidth = Math.max(2, h * 0.05); rr(g, g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth, h * 0.12); g.stroke(); } }
    const L = String(text).split('\n'); let fs = (o.size || 0.62) * h / L.length; g.font = `${fs}px ${FONT}`; const mw = Math.max(...L.map((t) => g.measureText(t).width)), lim = w * (o.screws ? 0.78 : 0.92); if (mw > lim) { fs *= lim / mw; g.font = `${fs}px ${FONT}`; }
    g.fillStyle = o.fg || C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (L.length - 1) / 2) * (h * 0.94 / L.length) * (L.length > 1 ? 0.92 : 1) + fs * 0.04));
    if (o.screws) for (const x of [h * 0.28, w - h * 0.28]) { g.fillStyle = '#b8b5a8'; g.beginPath(); g.arc(x, h / 2, h * 0.11, 0, 7); g.fill(); g.strokeStyle = '#77756b'; g.lineWidth = h * 0.035; g.beginPath(); g.moveTo(x - h * 0.07, h / 2 - h * 0.05); g.lineTo(x + h * 0.07, h / 2 + h * 0.05); g.stroke(); }
  };
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _1 = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(), _m = new THREE.Matrix4(), _n = new THREE.Matrix3();
const cache = new Map(), memo = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, g = f()); return g; };
export class Kit {
  static atlas = null;
  constructor() { this.b = { P: [], N: [], T: [], A: [], U: [] }; this.side = {}; this.M = new THREE.Matrix4(); this.st = []; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.st.push(this.M.clone()); this.M.multiply(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.M = this.st.pop(); return this; }
  raw(geo, hex, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, m = _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _1).premultiply(this.M); _n.setFromMatrix4(m);
    const b = o.bin ? this.side[o.bin] || (this.side[o.bin] = { P: [], N: [], T: [], A: [], U: [] }) : this.b, p = g.attributes.position.array, n = g.attributes.normal.array, e = m.elements, f = _n.elements, [gl, me] = MAT[o.m || 'satin'], rep = 1 / Math.hypot(f[0], f[1], f[2]);
    _c.set(hex || '#fff'); const cr = Math.round(_c.clone().convertLinearToSRGB().r * 255), cg = Math.round(_c.clone().convertLinearToSRGB().g * 255), cb = Math.round(_c.clone().convertLinearToSRGB().b * 255), u = o.uv;
    for (let i = 0, k = 0; i < p.length; i += 3, k++) {
      const X = p[i], Y = p[i + 1], Z = p[i + 2], a = n[i], c = n[i + 1], d = n[i + 2];
      b.P.push(e[0] * X + e[4] * Y + e[8] * Z + e[12], e[1] * X + e[5] * Y + e[9] * Z + e[13], e[2] * X + e[6] * Y + e[10] * Z + e[14]); b.N.push((f[0] * a + f[3] * c + f[6] * d) * rep, (f[1] * a + f[4] * c + f[7] * d) * rep, (f[2] * a + f[5] * c + f[8] * d) * rep);
      b.T.push(cr, cg, cb, 255); b.A.push(255, 255, Math.round((o.g ?? gl) * 255), me * 255); if (u) b.U.push(u[k * 2] * 32767, u[k * 2 + 1] * 32767); else b.U.push(-32767, -32767);
    }
    return this;
  }
  box(w, h, d, x, y, z, hex, o = {}) { const c = o.c == null ? Math.min(0.012, Math.min(w, h, d) * 0.22) : o.c, k = `b${w.toFixed(4)},${h.toFixed(4)},${d.toFixed(4)},${c}`; return this.raw(memo(k, () => (Math.min(w, h, d) < 0.012 || !c ? new THREE.BoxGeometry(w, h, d).toNonIndexed() : chamferBox(w, h, d, c))), hex, x, y, z, o); }
  cyl(r, h, x, y, z, hex, o = {}) { const rot = o.ax === 'x' ? { rz: -Math.PI / 2 } : o.ax === 'z' ? { rx: Math.PI / 2 } : {}, c = o.c == null ? Math.min(0.006, r * 0.2) : o.c, k = `c${r},${h},${c},${o.r2 ?? ''},${o.seg || 16}`; return this.raw(memo(k, () => lathe(cylProf(r, h, c, o.r2), o.seg || 16)), hex, x, y, z, { ...rot, ...o }); }
  rev(prof, x, y, z, hex, o = {}) { return this.raw(lathe(prof, o.seg || 18), hex, x, y, z, o); }
  pipe(pts, r, hex, o = {}) { const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', o.t == null ? 0.3 : o.t); return this.raw(new THREE.TubeGeometry(cv, o.n || pts.length * 5, r, o.seg || 6, false), hex, 0, 0, 0, o); }
  /* 平面形 pts を厚み t で押し出す（面取り付き、中心そろえ） */
  ext(pts, t, x, y, z, hex, o = {}) {
    const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), b = o.c == null ? 0.01 : o.c; for (const h of o.holes || []) sh.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: t - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1, steps: 1 }); g.translate(0, 0, -t / 2 + b); g.computeVertexNormals(); return this.raw(g, hex, x, y, z, o);
  }
  label(w, h, x, y, z, draw, o = {}) {
    const d = o.dpm || 520, A = Kit.atlas, key = typeof draw === 'string' ? `${draw}|${w}|${h}|${JSON.stringify(o, (k, v) => (['rx', 'ry', 'rz', 'under'].includes(k) ? undefined : v))}` : o.key, r = A.uv(A.add(w * d, h * d, typeof draw === 'string' ? plate(draw, o) : draw, key));
    return this.raw(memo(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h).toNonIndexed()), o.under || '#f7f6f0', x, y, z, { m: 'satin', g: 0.18, ...o, bin: o.decal ? 'decal' : undefined, uv: [r[0], r[1], r[0], r[3], r[2], r[1], r[0], r[3], r[2], r[3], r[2], r[1]] });
  }
  geo(b = this.b) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.N), 3));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(b.T), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(b.A), 4, true)); g.setAttribute('uvl', new THREE.BufferAttribute(new Int16Array(b.U), 2, true)); return g;
  }
  mesh(mat, b) { const g = this.geo(b), m = new THREE.Mesh(g, mat); g.computeBoundingSphere(); return m; }
  /* 三角形を場所ごとに分ける。見えていない区画は描かれない */
  split(fn) {
    const b = this.b, bins = {}; for (let t = 0; t < b.P.length; t += 9) {
      const k = fn((b.P[t] + b.P[t + 3] + b.P[t + 6]) / 3, (b.P[t + 2] + b.P[t + 5] + b.P[t + 8]) / 3), o = bins[k] || (bins[k] = { P: [], N: [], T: [], A: [], U: [] }), v = t / 3;
      for (let i = 0; i < 9; i++) { o.P.push(b.P[t + i]); o.N.push(b.N[t + i]); } for (let i = 0; i < 12; i++) { o.T.push(b.T[v * 4 + i]); o.A.push(b.A[v * 4 + i]); } for (let i = 0; i < 6; i++) o.U.push(b.U[v * 2 + i]);
    }
    return Object.values(bins).map((o) => this.geo(o));
  }
}
/* 画面（キャンバス）1枚。draw(g, w, h) は dirty のときだけ、1フレームに1枚ずつ描く */
export class Screen {
  static all = [];
  constructor(w, h, pw, ph, draw, o = {}) {
    this.w = w; this.h = h; this.pw = pw; this.ph = ph; this.draw = draw; const c = document.createElement('canvas'); c.width = pw; c.height = ph; this.g = c.getContext('2d', { alpha: !!o.alpha });
    const t = this.tex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    this.mat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: !!o.alpha, depthWrite: !o.alpha, side: o.side || THREE.FrontSide }); this.m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.dirty = true; this.key = ''; Screen.all.push(this);
  }
  /* 中身を表す文字列 k が変わったときだけ描き直す */
  want(k) { if (k !== this.key) { this.key = k; this.dirty = true; } }
  paint() { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.globalAlpha = 1; this.draw(this.g, this.pw, this.ph); this.tex.needsUpdate = true; this.dirty = false; }
  static tick(n = 1) { for (const s of Screen.all) if (s.dirty && s.m.visible && n-- > 0) s.paint(); }
}
