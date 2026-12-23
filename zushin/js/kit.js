// 3D部品をつくる道具。面取りした箱・回転体・断面をつないだ体を、色とつやを頂点に持たせて1つにまとめる
import * as THREE from 'three';

// 配色。ロボはニワトリ、隊長はひよこ
export const C = {
  cream: '#f3e5c8', cream2: '#d9c6a0', navy: '#2b4c7e', navy2: '#1d3358', coral: '#e8592f', coral2: '#b23d1c', gold: '#ffc23d', gold2: '#c98a1e',
  grey: '#868d9b', grey2: '#5b6270', dark: '#2a2f3b', black: '#171a22', white: '#fbf6e9', mint: '#7fd0bd', cyan: '#7deeff', red: '#e2382a', green: '#3fae6b', beige: '#e2d6b9', beige2: '#c5b792',
};
let seed = 7;
export const reseed = (s) => { seed = s; };
export function rnd(a = 0, b = 1) { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); }
export const pick = (list) => list[Math.floor(rnd(0, list.length - 1e-6))];

// 同じ平面の三角形は同じ明るさ、ちがう面は少しだけちがう明るさにする（紙細工の感じ）
function facet(n, p) {
  const q = (v, k) => Math.round(v * k), h = Math.sin(q(n.x, 40) * 12.99 + q(n.y, 40) * 78.23 + q(n.z, 40) * 37.72 + q(n.dot(p), 24) * 4.17) * 43758.5453;
  return h - Math.floor(h) - 0.5;
}

/* 角を落とした箱。4面×3方向＋面取り12本＋かど8つ */
export function chamferBox(w, h, d, c) {
  const H = [w / 2, h / 2, d / 2], pos = [], S = [-1, 1], V = (ax, s) => [0, 1, 2].map((i) => s[i] * (i === ax ? H[i] : H[i] - c));
  const tri = (a, b, e) => {
    const u = b.map((v, i) => v - a[i]), v = e.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n.reduce((t, x, i) => t + x * (a[i] + b[i] + e[i]), 0) < 0) pos.push(...a, ...e, ...b); else pos.push(...a, ...b, ...e);
  };
  const quad = (a, b, e, f) => { tri(a, b, e); tri(a, e, f); };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, e = (a + 2) % 3;
    for (const sa of S) {
      const s = (x, y) => { const o = [0, 0, 0]; o[a] = sa; o[b] = x; o[e] = y; return o; };
      quad(V(a, s(-1, -1)), V(a, s(1, -1)), V(a, s(1, 1)), V(a, s(-1, 1)));
      if (c > 0) for (const sb of S) quad(V(a, s(sb, -1)), V(a, s(sb, 1)), V(b, s(sb, 1)), V(b, s(sb, -1)));
    }
  }
  if (c > 0) for (const x of S) for (const y of S) for (const z of S) tri(V(0, [x, y, z]), V(1, [x, y, z]), V(2, [x, y, z]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}
/* 断面（同じ数の点の輪）を順につなぐ。はじめと終わりにふたをする */
function skin(rings, open) {
  const pos = [], n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % n], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % n];
    if ((i + k) % 2) pos.push(...a, ...b, ...c, ...b, ...d, ...c); else pos.push(...a, ...b, ...d, ...a, ...d, ...c);
  }
  if (!open) for (const [r, f] of [[rings[0], 1], [rings[rings.length - 1], 0]]) {
    const m = [0, 1, 2].map((j) => r.reduce((t, p) => t + p[j], 0) / n);
    for (let k = 0; k < n; k++) { const a = r[k], b = r[(k + 1) % n]; if (f) pos.push(...m, ...b, ...a); else pos.push(...m, ...a, ...b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}
/* Z方向にのびる八角断面の筒：[[z, 幅, 高さ, かど, dx, dy], …]。先細りの装甲に使う */
export function taper(list) {
  return skin(list.map(([z, w, h, c = 0.2, dx = 0, dy = 0]) => {
    const x = w / 2, y = h / 2, a = Math.min(c, x * 0.95, y * 0.95);
    return [[x, -y + a], [x, y - a], [x - a, y], [-x + a, y], [-x, y - a], [-x, -y + a], [-x + a, -y], [x - a, -y]].map(([p, r]) => [p + dx, r + dy, z]);
  }));
}
/* 背骨にそって輪を並べた体：[[x, y, z, 横半径, 縦半径, かく張り], …]。角度 -90°が腹側 */
export function spine(list, sides, o = {}) {
  const P = list.map((r) => new THREE.Vector3(r[0], r[1], r[2])), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), ref = new THREE.Vector3(...(o.right || [1, 0, 0]));
  return skin(list.map((r, i) => {
    t.copy(P[Math.min(i + 1, P.length - 1)]).sub(P[Math.max(i - 1, 0)]).normalize();
    u.copy(ref).addScaledVector(t, -ref.dot(t)).normalize(); v.crossVectors(t, u);
    const e = r[5] || 2;
    return Array.from({ length: sides }, (_, k) => {
      const a = ((k + (o.off ?? 0.5)) / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** e + Math.abs(s) ** e) ** (-1 / e), n = o.rough ? 1 + o.rough * (Math.sin(i * 12.9 + Math.abs(c) * 41.3 + s * 27.1) * 0.5) : 1;
      return [P[i].x + (u.x * c * r[3] + v.x * s * r[4]) * q * n, P[i].y + (u.y * c * r[3] + v.y * s * r[4]) * q * n, P[i].z + (u.z * c * r[3] + v.z * s * r[4]) * q * n];
    });
  }), o.open);
}

const cache = new Map(), memo = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, g = f()); return g; };
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3(), col = new THREE.Color(), MT = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const ONE = new THREE.Vector3(1, 1, 1);

// 材質：[つや, 面ごとの明るさの差]
const MAT = { paint: [0.55, 0.05], matte: [0.06, 0.07], metal: [0.85, 0.05], rubber: [0.12, 0.05], skin: [0.16, 0.12], shell: [0.42, 0.13], glass: [1, 0], rock: [0.03, 0.16] };

export class Kit {
  constructor() { this.P = []; this.N = []; this.T = []; this.A = []; this.M = new THREE.Matrix4(); this.flip = false; }
  /* 場所と向きをずらして f の中身を置く */
  at(x, y, z, f, rx = 0, ry = 0, rz = 0, s = 1) {
    const was = this.M.clone(), fl = this.flip, S = Array.isArray(s) ? s : [s, s, s];
    this.M.multiply(MT.compose(a.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), b.set(...S))); if (S[0] * S[1] * S[2] < 0) this.flip = !this.flip;
    f(this); this.M.copy(was); this.flip = fl; return this;
  }
  /* 左右対称に2つ置く */
  both(f) { f(this, 1); return this.at(0, 0, 0, (k) => f(k, -1), 0, 0, 0, [-1, 1, 1]); }
  raw(geo, hex, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, [gl, jit] = MAT[o.m || 'paint'], J = o.j ?? jit, fn = typeof hex === 'function' ? hex : null;
    const T = MT.compose(m.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), o.s ? b.set(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s])) : ONE).premultiply(this.M);
    let cr = 0, cg = 0, cb = 0; const set = (q) => { col.set(q).convertLinearToSRGB(); cr = col.r; cg = col.g; cb = col.b; }; if (!fn) set(hex);
    for (let i = 0; i < p.length; i += 9) {
      a.set(p[i], p[i + 1], p[i + 2]); b.set(p[i + 3], p[i + 4], p[i + 5]); c.set(p[i + 6], p[i + 7], p[i + 8]);
      if (fn) set(fn(m.copy(a).add(b).add(c).divideScalar(3), n.copy(b).sub(a).cross(m.copy(c).sub(a)).normalize(), m.copy(a).add(b).add(c).divideScalar(3)));
      a.applyMatrix4(T); b.applyMatrix4(T); c.applyMatrix4(T); if (this.flip) { m.copy(b); b.copy(c); c.copy(m); }
      n.copy(b).sub(a).cross(m.copy(c).sub(a)); if (n.lengthSq() < 1e-14) continue; n.normalize();
      const k = 1 + facet(n, a) * 2 * J, R = Math.min(255, cr * k * 255), G = Math.min(255, cg * k * 255), B = Math.min(255, cb * k * 255);
      for (const q of [a, b, c]) { this.P.push(q.x, q.y, q.z); this.N.push(n.x, n.y, n.z); this.T.push(R, G, B, 255); this.A.push(255, (o.g ?? gl) * 255, (o.e || 0) * 255, (o.night || 0) * 255); }
    }
    return this;
  }
  box(w, h, d, x, y, z, hex, o = {}) { const q = o.c ?? Math.min(w, h, d) * 0.14; return this.raw(memo(`b${w},${h},${d},${q}`, () => (q ? chamferBox(w, h, d, q) : new THREE.BoxGeometry(w, h, d).toNonIndexed())), hex, x, y, z, o); }
  /* 円柱。ax で向き、c でふちの面取り */
  cyl(r, h, x, y, z, hex, o = {}) {
    const r2 = o.r2 ?? r, s = o.seg || 10, q = Math.min(o.c ?? Math.min(r, r2, h / 2) * 0.16, h / 2), P = q ? [[r - q, -h / 2], [r, -h / 2 + q], [r2, h / 2 - q], [r2 - q, h / 2]] : [[r, -h / 2], [r2, h / 2]];
    const g = memo(`c${r},${r2},${h},${s},${q}`, () => skin(P.map(([R, Y]) => Array.from({ length: s }, (_, k) => { const t = (-(k + 0.5) / s) * Math.PI * 2; return [Math.max(R, 1e-4) * Math.cos(t), Y, Math.max(R, 1e-4) * Math.sin(t)]; }))));
    return this.raw(g, hex, x, y, z, { ...(o.ax === 'x' ? { rz: -Math.PI / 2 } : o.ax === 'z' ? { rx: Math.PI / 2 } : {}), ...o });
  }
  ball(r, x, y, z, hex, o = {}) { return this.raw(memo(`i${o.d ?? 1}`, () => new THREE.IcosahedronGeometry(1, o.d ?? 1).toNonIndexed()), hex, x, y, z, { ...o, s: Array.isArray(r) ? r : [r, r, r] }); }
  ring(R, r, x, y, z, hex, o = {}) { return this.raw(memo(`t${(r / R).toFixed(3)},${o.seg || 16},${o.tube || 5}`, () => new THREE.TorusGeometry(1, r / R, o.tube || 5, o.seg || 16).toNonIndexed()), hex, x, y, z, { ...o, s: R }); }
  taper(list, x, y, z, hex, o) { return this.raw(taper(list), hex, x, y, z, o); }
  /* 箱の角の形に沿って巻く帯。c は巻かれる箱と同じ値にする */
  band(w, h, d, x, y, z, hex, c, o = {}) { const e = Math.min(0.12, h * 0.3); return this.raw(taper([[-h / 2, w - e, d - e, c], [-h / 2 + e, w, d, c], [h / 2 - e, w, d, c], [h / 2, w - e, d - e, c]]), hex, x, y, z, { ...o, rx: -Math.PI / 2 }); }
  spine(list, sides, hex, o = {}) { return this.raw(spine(list, sides, o), hex, 0, 0, 0, { m: 'skin', ...o }); }
  /* 三角形・四角形をそのまま置く（両面） */
  tri(p, q, r, hex, o = {}) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.one ? [...p, ...q, ...r] : [...p, ...q, ...r, ...p, ...r, ...q], 3)); return this.raw(g, hex, 0, 0, 0, o); }
  quad(p, q, r, s, hex, o = {}) { return this.tri(p, q, r, hex, o).tri(p, r, s, hex, o); }
  /* 2点を結ぶ角材 */
  strut(p, q, w, h, hex, o = {}) {
    const z = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = z.length(); z.normalize(); const x = new THREE.Vector3(...(o.up || [0, 1, 0])).cross(z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
    const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z)), c = o.c ?? Math.min(w, h) * 0.2;
    return this.raw(c ? chamferBox(w, h, l, c) : new THREE.BoxGeometry(w, h, l).toNonIndexed(), hex, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { ...o, rx: e.x, ry: e.y, rz: e.z });
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(this.T), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(this.A), 4, true));
    g.computeBoundingSphere();
    return g;
  }
}
export const build = (f) => { const k = new Kit(); f(k); return k.geo(); };
