// 形づくりの道具。箱・筒・玉に色をつけて1つにまとめる
import * as THREE from 'three';
const c = new THREE.Color(), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), N3 = new THREE.Matrix3(), v = new THREE.Vector3();
export class Kit {
  constructor() { this.p = []; this.n = []; this.t = []; this.a = []; this.i = []; this.ax = []; this.m = new THREE.Matrix4(); }
  /* 中身をずらして置く */
  at(x, y, z, f, rx = 0, ry = 0, rz = 0, s = 1) { const w = this.m.clone(); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s))); f(this); this.m.copy(w); return this; }
  /* o.g つや ／ o.e 光る強さ ／ o.ao かげり ／ o.axis 曲がる棒の芯をおぼえる */
  add(geo, hex, mat, o = {}) {
    const T = M.multiplyMatrices(this.m, mat); N3.getNormalMatrix(T); const b = this.p.length / 3, pos = geo.attributes.position, nor = geo.attributes.normal; c.set(hex).convertLinearToSRGB(); const col = [c.r * 255, c.g * 255, c.b * 255];
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const y = v.y; v.applyMatrix4(T); this.p.push(v.x, v.y, v.z); if (o.axis) { v.set(0, y, 0).applyMatrix4(T); this.ax.push(v.x, v.y, v.z, o.axis); } else this.ax.push(0, 0, 0, 0); v.fromBufferAttribute(nor, i).applyMatrix3(N3).normalize(); this.n.push(v.x, v.y, v.z); const j = o.j ? 1 + (Math.random() - 0.5) * o.j : 1; this.t.push(...col.map((q) => Math.min(255, q * j)), 255); this.a.push((o.g ?? 0.2) * 255, (o.ao ?? 1) * 255, (o.e || 0) * 255, 0); }
    const ix = geo.index; if (ix) for (let i = 0; i < ix.count; i++) this.i.push(ix.getX(i) + b); else for (let i = 0; i < pos.count; i++) this.i.push(i + b); return this;
  }
  mat(x, y, z, o) { return new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), Array.isArray(o.s) ? S.set(...o.s) : S.setScalar(o.s || 1)); }
  box(w, h, d, x, y, z, hex, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), hex, this.mat(x, y, z, o), o); }
  ball(r, x, y, z, hex, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg || 12, o.rows || 8), hex, this.mat(x, y, z, o), o); }
  ring(R, r, x, y, z, hex, o = {}) { return this.add(new THREE.TorusGeometry(R, r, o.tube || 6, o.seg || 18, o.arc || Math.PI * 2), hex, this.mat(x, y, z, o), o); }
  cyl(r1, r2, h, x, y, z, hex, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r2, h, o.seg || 12, o.cut || 1, !!o.open), hex, this.mat(x, y, z, o), o); }
  /* 2点を結ぶ棒 */
  rod(a, b, r, hex, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(); return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, l, o.seg || 6, o.cut || 1, !o.cap), hex, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)), o); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('tint', new THREE.BufferAttribute(new Uint8Array(this.t), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(this.a), 4, true)); g.setIndex(this.i); g.userData.axis = new Float32Array(this.ax); return g; }
}
export const build = (f) => { const k = new Kit(); f(k); return k.geo(); };
