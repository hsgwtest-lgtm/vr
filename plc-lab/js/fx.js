// 目に見えるようにする物：安全レーザー、センサの光、信号の札と流れ、PLCの記憶、矢印
import * as THREE from 'three';
import { Rays, Tags, Glows } from './parts.js';
import { IO } from './io.js';
import { FONT, C, rr } from './kit.js';
import { BELT, S, sx, EYES, REJ, RED, PART, CURTAIN, CELL, WARN, DOOR, PALLET, CART, TABLE, BOARD, FIX, ROBOT } from './layout.js';

const TOP = BELT.top, BZ = BELT.z, HALF = PART.a / 2, EZ = BZ - 0.18, SCAN = [DOOR.x0 - 0.05, 0.03, CELL.z1 + 0.09];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* 信号の通り道。設備から溝を通って制御盤へ */
const DUCT = [V(-3.02, 0.6, BZ - 0.19), V(-3.45, 0.2, -1.6), V(-4.5, 0.05, -2.1)], VIA = {
  panel: [V(-0.2, 0.4, -0.42), V(-0.35, 0.05, -0.8), V(-0.35, 0.6, BZ - 0.19)], line: [], gate: [V(0.25, 0.05, -0.5), V(0.2, 0.05, -0.95), V(0.2, 0.6, BZ - 0.19)], robot: [V(2.3, 0.05, -2.3), V(1.0, 0.05, -2.2), V(0.95, 0.6, BZ - 0.19)], pal: [V(2.3, 0.05, -1.4), V(1.2, 0.05, -1.9), V(0.95, 0.6, BZ - 0.19)],
};
/* 札を出す番号：[位置, 通り道, 札の高さ, 札の位置のずらし] */
const spots = (d) => {
  const o = {}, on = (n, p, via, h = 0.05, up = 0.12) => { o[n] = { p, via, h, t: p.clone().add(V(0, up, 0)) }; }, bw = (b) => b.at.getWorldPosition(V(0, 0, 0));
  d.btn.filter((b) => !b.pen && b.id !== 'all').forEach((b, i) => { on('X' + b.id, bw(b), 'panel', 0.029, 0.05 + (i % 2) * 0.0); }); d.lamp.slice(0, 4).forEach(([, p], i) => on('Y' + i, p, 'panel', 0.029, 0.035)); on('X7', d.es[0].at.getWorldPosition(V(0, 0, 0)), 'panel', 0.029, 0.09);
  on('X10', V(EYES.X10[0], TOP + 0.05, EZ), 'line', 0.05, 0.24); on('X11', V(EYES.X11[0], TOP + 0.05, EZ), 'line', 0.05, 0.24); on('X13', V(EYES.X13[0], TOP + 0.11, EZ), 'line', 0.05, 0.245); on('X12', V(EYES.X12[0], TOP + 0.05, EZ), 'line', 0.05, 0.24);
  on('Y12', V(REJ.x, TOP + 0.1, BZ - 0.4), 'line', 0.05, 0.16); on('Y13', V(sx(S.feed), TOP + 0.2, BZ + 0.08), 'line', 0.05, -0.08); on('Y10', V(0.55, TOP - 0.17, BZ + 0.42), 'line', 0.05, 0.14); on('X24', V(RED.x + 0.24, RED.y + RED.h + 0.03, RED.z - 0.12), 'line', 0.04, 0.07);
  on('X6', V(CURTAIN.x0, 1.2, CELL.z1), 'gate', 0.05, 0.98); on('X5', V(DOOR.x0 + 0.08, 1.12, CELL.z1), 'gate', 0.05, 0.2); on('X21', V(SCAN[0], 0.22, SCAN[2]), 'gate', 0.045, 0.12);
  ['Y30', 'X30', 'X31', 'X32', 'X33'].forEach((n, i) => { on(n, V(2.9, 0.62, -2.02), 'robot', 0.06, 0.62 - i * 0.075); }); on('Y37', V(2.9, 0.62, -2.02), 'robot', 0.06, 0.695); on('X35', V(PALLET.x, PALLET.top, PALLET.z + 0.3), 'pal', 0.05, -0.12); ['Y7', 'Y6', 'Y5'].forEach((n, i) => { const p = d.tower[2 - i][2]; on(n, p, 'gate', 0.05, 0); o[n].t.x -= 0.19; });
  o.X13.t.x += 0.18; o.X11.t.x -= 0.02; return o;
};
export class Fx {
  constructor(scene, desk) {
    this.rays = new Rays(scene, 420, { w: 0.0046 });
    /* レーザーの幕：面としても、うっすら赤く見せる */
    const q = CURTAIN, h = (q.n - 1) * q.dy; this.veil = new THREE.Mesh(new THREE.PlaneGeometry(q.x1 - q.x0, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0.1 }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float a, t; void main() { float s = exp(-pow((fract(u.y * 1. - t) - .5) * 9., 2.)); gl_FragColor = vec4(1., .10, .06, a * (.75 + s * .9)); }' })); this.veil.position.set((q.x0 + q.x1) / 2, q.y0 + h / 2, q.z); this.veil.renderOrder = 7; scene.add(this.veil); this.glow = new Glows(scene, 160); this.tags = new Tags(scene, 130); this.desk = desk; this.at = spots(desk); this.pulse = []; this.was = {}; this.bits = []; this.time = 0;
    for (const n in this.at) for (const on of [0, 1]) this.tags.name(n + on, n, IO[n], on);
    const card = (t, bg) => (g, w, h) => { g.fillStyle = bg; rr(g, 3, 3, w - 6, h - 6, 14); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; g.font = `44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h * 0.54); };
    this.tags.def('mem', 150, 76, card('記憶', '#0f63c9')); this.tags.def('ng', 150, 76, card('不良', '#c3271e'));
    this.tags.def('arrow', 110, 120, (g, w, h) => { g.beginPath(); g.moveTo(w * 0.32, 6); g.lineTo(w * 0.68, 6); g.lineTo(w * 0.68, h * 0.48); g.lineTo(w * 0.95, h * 0.48); g.lineTo(w / 2, h - 6); g.lineTo(w * 0.05, h * 0.48); g.lineTo(w * 0.32, h * 0.48); g.closePath(); g.fillStyle = '#ffd23d'; g.fill(); g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = C.ink; g.stroke(); }); this.tags.def('bit', 24, 24, (g) => { g.fillStyle = '#fff'; g.fillRect(2, 2, 20, 20); }); this.tags.def('dot', 64, 64, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = C.ink; g.stroke(); });
    /* 学習で指す場所 */
    const L = this.look = {}; for (const n in this.at) L[n] = this.at[n].p; const bp = (x, y, z) => V(BOARD.x + z, y, BOARD.z - x); desk.btn.filter((b) => b.pen).forEach((b) => { L[`X${b.id}b`] = b.at.getWorldPosition(V(0, 0, 0)); }); L.X7b = desk.es[1].at.getWorldPosition(V(0, 0, 0)); this.face = { X7: desk.es[0], X7b: desk.es[1] }; for (const b of desk.btn) if (b.id !== 'all') this.face[`X${b.id}${b.pen ? 'b' : ''}`] = b;      // ボタンは、頭のまわりを輪で囲む
    L.lever = bp(1.075, 1.85, 0.05); L.plc = desk.plc.clone(); L.cart = V(CART.x, CART.y + 0.12, CART.z); L.table = V(TABLE.x, TABLE.y + 0.12, TABLE.z); L.warn = V(1.6, 0.05, 0.2); L.lane = V(sx(1.1), TOP + 0.12, BZ); L.rej = V(REJ.x, TOP + 0.2, BZ); L.X6 = V(1.2, 1.35, CELL.z1); L.plugX6 = V(CURTAIN.x0 + 0.03, 0.66, CELL.z1 + 0.14); L.Y30 = this.at.X11.p;
  }
  /* 札を出してよい信号か。出力Yは、習うまで見せない */
  shown(g, n) { return g.glass && (n[0] === 'X' || g.knows('Y')); }
  /* 信号が変わった：光の粒を走らせる */
  send(n, up) { const a = this.at[n]; if (!a || this.pulse.length > 40) return; let pts = [a.p, ...(VIA[a.via] || []), ...DUCT, this.desk.plc]; if (a.via === 'line') pts = [a.p, V(a.p.x, 0.6, BZ - 0.19), ...DUCT, this.desk.plc]; if (n[0] === 'Y') pts = pts.slice().reverse(); let l = 0; const d = [0]; for (let i = 1; i < pts.length; i++) d.push(l += pts[i].distanceTo(pts[i - 1])); this.pulse.push({ pts, d, l, u: 0, c: n[0] === 'X' ? [0.25, 0.75, 1.4] : [1.5, 0.6, 0.15], k: up ? 1 : 0.35 }); }
  burst(p, n = 60) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 0.6 + Math.random() * 1.6, c = new THREE.Color().setHSL(Math.random(), 0.85, 0.55); this.bits.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s, vy: 1.6 + Math.random() * 2.2, vz: Math.sin(a) * s, t: 1.6 + Math.random() * 0.8, c }); } }
  sync(g, dt, eye, look) {
    const P = g.sim.plant, R = this.rays, G = this.glow, T = this.tags, t = this.time += dt, m = g.sim.plc.m; R.begin(); T.begin(); const pow = P.k;
    /* 安全レーザー */
    const Q = CURTAIN, cut = !P.curtain; this.veil.visible = !P.cut.X6; this.veil.material.uniforms.t.value = (t * 0.28) % 1; this.veil.material.uniforms.a.value += ((cut ? 0.2 + 0.1 * Math.sin(t * 14) : 0.085) - this.veil.material.uniforms.a.value) * 0.3; for (let i = 0; i < Q.n; i++) { const y = Q.y0 + i * Q.dy, b = P.beam[i], hit = b === b, dead = P.cut.X6; if (dead) break; const k = cut ? (hit ? 1 : 0.6) : 0.86 + 0.1 * Math.sin(t * 3 - i * 0.5), x1 = hit ? b : Q.x1; R.line(Q.x0 + 0.004, y, Q.z, x1, y, Q.z, 1.0 * k, 0.05 * k, 0.03 * k, hit ? 1.7 : 1.15); if (hit) G.put(x1, y, Q.z, 0.05, 1.6, 0.25, 0.15); }
    /* 光電センサ */
    for (const n in EYES) { const e = P.eye[n], [x, h] = EYES[n], z1 = e.z == null ? BZ + 0.195 : e.z; if (P.cut[n]) continue; R.line(x, TOP + h, EZ + 0.02, x, TOP + h, z1, 1, 0.08, 0.05, 0.75); if (e.z != null) G.put(x, TOP + h, z1, 0.03, 1.3, 0.3, 0.2); }
    /* 床のエリアセンサ：回る光と、入ったときの枠 */
    for (let k = 0; k < 5; k++) { const a = ((t * 1.7 - k * 0.035) % 1) * Math.PI, dx = Math.cos(a), dz = Math.sin(a), l = Math.min(dx > 0 ? (WARN.x1 - SCAN[0]) / dx : dx < 0 ? (WARN.x0 - SCAN[0]) / dx : 9, (WARN.z1 - SCAN[2]) / Math.max(1e-3, dz)), f = (P.warn ? 0.3 : 0.75) * (1 - k * 0.19); R.line(SCAN[0], 0.02, SCAN[2], SCAN[0] + dx * l, 0.02, SCAN[2] + dz * l, f, f * 0.7, 0.05, 1.4); }
    const box = (a, b, c, d, r, g1, b1) => { R.line(a, 0.02, c, b, 0.02, c, r, g1, b1, 3); R.line(a, 0.02, d, b, 0.02, d, r, g1, b1, 3); R.line(a, 0.02, c, a, 0.02, d, r, g1, b1, 3); R.line(b, 0.02, c, b, 0.02, d, r, g1, b1, 3); }; const bl = 0.7 + 0.3 * Math.sin(t * 9); if (!P.warn) box(WARN.x0, WARN.x1, CELL.z1 + 0.02, WARN.z1, bl, bl * 0.72, 0.05); if (!P.zone) box(CELL.x0, CELL.x1, CELL.z0, CELL.z1, bl, 0.08, 0.05);
    /* 信号メガネ */
    const X = P.X, Y = g.sim.plc.out; for (const n in this.at) { const v = (n[0] === 'X' ? X : Y)[parseInt(n.slice(1), 8)]; const see = this.shown(g, n); if (this.was[n] !== undefined && this.was[n] !== v && see) this.send(n, v); this.was[n] = v; if (see) { const a = this.at[n], hot = g.touch === n && g.touchT > t ? 1.35 : 1; T.put(n + v, a.t.x, a.t.y, a.t.z, a.h * hot); if (a.h > 0.03 && a.t.distanceToSquared(a.p) > 0.002) R.line(a.p.x, a.p.y, a.p.z, a.t.x, a.t.y, a.t.z, v ? 0.5 : 0.16, v ? 0.6 : 0.2, v ? 0.7 : 0.22, 0.4); } }
    this.pulse = this.pulse.filter((q) => { q.u += dt * 5.5 * Math.max(0.15, g.sim.rate); if (!g.glass || q.u > q.l + 0.5) return false; for (let k = 0; k < 5; k++) { const u = q.u - k * 0.07; if (u < 0 || u > q.l) continue; let i = 1; while (q.d[i] < u) i++; const f = (u - q.d[i - 1]) / Math.max(1e-6, q.d[i] - q.d[i - 1]), a = q.pts[i - 1], b = q.pts[i], w = (1 - k * 0.18) * q.k; G.put(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, 0.055 * (1 - k * 0.12), q.c[0] * w, q.c[1] * w, q.c[2] * w); } return true; });
    if (g.glass) {
      for (const via of ['panel', 'gate', 'robot']) { const p = VIA[via]; for (let i = 1; i < p.length; i++) R.line(p[i - 1].x, p[i - 1].y, p[i - 1].z, p[i].x, p[i].y, p[i].z, 0.08, 0.3, 0.42, 1.2); } const p = [V(1.05, 0.6, BZ - 0.19), ...DUCT, this.desk.plc]; for (let i = 1; i < p.length; i++) R.line(p[i - 1].x, p[i - 1].y, p[i - 1].z, p[i].x, p[i].y, p[i].z, 0.1, 0.36, 0.5, 1.6);
      /* PLCの記憶：5cmごとに1つ進むビットを、ベルトの上に浮かべる */
      const fr = (((P.pos - 0.025) / 0.05) % 1 + 1) % 1, M = m.M, mem = (base, n, s0, id, up) => { if (!g.memo) return; for (let i = 0; i < n; i++) if (M[base + i]) { const s = s0 - HALF + (i + fr + 0.5) * 0.05; if (s > S.end + 0.05) continue; const x = sx(s), y = TOP + up; T.put(id, x, y, BZ, 0.062, 1, 1, 1, 0.95); R.line(x, TOP + 0.008, BZ, x, y - 0.03, BZ, id === 'ng' ? 0.8 : 0.1, id === 'ng' ? 0.12 : 0.45, id === 'ng' ? 0.1 : 0.9, 0.5); if (id === 'mem' && s < S.gate) for (const q of [-1, 1]) R.line(x - 0.1 - HALF, TOP + 0.006, BZ + q * 0.075, x + 0.1 + HALF, TOP + 0.006, BZ + q * 0.075, 0.08, 0.38, 0.8, 1.2); } };
      mem(200, 23, S.in, 'mem', 0.27); mem(250, 51, S.insp, 'mem', 0.27); mem(100, 13, S.insp, 'ng', 0.345);
    }
    /* 学習：次に触る所の矢印 */
    const q = look && this.look[look]; if (q) { const b = 0.045 * Math.abs(Math.sin(t * 3.2)); T.put('arrow', q.x, q.y + 0.17 + b, q.z, 0.13); const f = this.face[look]; if (f) { const r = f.r * (1.45 + 0.35 * ((t * 0.8) % 1)), at = (i) => V(Math.cos(i * 0.314) * r, Math.sin(i * 0.314) * r, 0.004).applyMatrix4(f.at.matrixWorld); let p = at(0); for (let i = 1; i <= 20; i++) { const e = at(i); R.line(p.x, p.y, p.z, e.x, e.y, e.z, 1, 0.78, 0.15, 1.6); p = e; } } else for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, c = ((i + 1) / 14) * 6.283, r = 0.075 + 0.03 * ((t * 0.8) % 1); R.line(q.x + Math.cos(a) * r, q.y, q.z + Math.sin(a) * r, q.x + Math.cos(c) * r, q.y, q.z + Math.sin(c) * r, 1, 0.78, 0.15, 1.2); } }
    this.bits = this.bits.filter((b) => { b.t -= dt; b.vy -= 5 * dt; b.vx *= 0.99; b.vz *= 0.99; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t <= 0 || b.y < 0) return false; T.put('bit', b.x, b.y, b.z, 0.024, b.c.r, b.c.g, b.c.b, Math.min(1, b.t * 2)); return true; });
  }
  end() { this.rays.end(); this.tags.end(); this.glow.end(); }
}
