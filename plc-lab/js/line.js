// 手前のライン：コンベア・供給・検査・排出・ロボットの柵・安全レーザー・パレット
import * as THREE from 'three';
import { Kit, C, FONT, lathe, cylProf } from './kit.js';
import { PART, BELT, S, sx, EYES, REJ, RED, FIX, CART, TABLE, PALLET, ROBOT, CELL, CURTAIN, DOOR, WARN } from './layout.js';
import { pedestal } from './robot.js';

const TOP = BELT.top, BZ = BELT.z, W = BELT.w, ME = { m: 'metal' }, P = { m: 'paint' };
const X0 = BELT.x0 - 0.02, X1 = BELT.x0 + BELT.len, XC = (X0 + X1) / 2, L = X1 - X0;
export const EZ = BZ - 0.2;                                          // 投光器のならび（奥）
const ruler = (g, w, h) => { g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, w, h); g.fillStyle = C.ink; const n = 12; for (let i = 0; i <= n; i++) { const x = 3 + (w - 6) * i / n; g.fillRect(x - 1.5, 0, 3, i % 2 ? h * 0.24 : h * 0.4); } g.font = `${h * 0.46}px ${FONT}`; g.textBaseline = 'middle'; for (let i = 0; i <= 6; i++) { g.textAlign = i ? i === 6 ? 'right' : 'center' : 'left'; g.fillText(i * 10, 3 + (w - 6) * i / 6, h * 0.71); } };

/* ================= 動かない部分 ================= */
export function lineStatic(k, gl, glass) {
  /* 骨組み */
  for (const q of [-1, 1]) { const z = BZ + q * (W / 2 + 0.034); k.box(L, 0.08, 0.036, XC, TOP - 0.046, z, C.alu, ME); k.box(L, 0.016, 0.004, XC, TOP - 0.046, z + q * 0.02, C.graph, { c: 0 }); }
  const legs = [-2.85, -1.75, -0.35, 0.95]; for (const x of legs) { for (const q of [-1, 1]) { k.box(0.048, TOP - 0.09, 0.048, x, (TOP - 0.09) / 2 + 0.02, BZ + q * (W / 2 + 0.03), C.alu, ME); k.cyl(0.04, 0.024, x, 0.014, BZ + q * (W / 2 + 0.03), C.black); } k.box(0.042, 0.042, W, x, 0.24, BZ, C.alu, ME); } k.box(3.8, 0.035, 0.035, -0.95, 0.24, BZ - W / 2 - 0.03, C.alu, ME);
  k.box(L, 0.012, W, XC, TOP - 0.078, BZ, C.graph, { c: 0 });
  /* モータ */
  k.box(0.15, 0.13, 0.13, 0.55, TOP - 0.17, BZ + 0.2, C.graph); k.cyl(0.06, 0.19, 0.55, TOP - 0.17, BZ + 0.35, '#4d8a78', { ax: 'z', m: 'paint' }); k.cyl(0.054, 0.034, 0.55, TOP - 0.17, BZ + 0.46, C.graph, { ax: 'z' }); for (let i = 0; i < 5; i++) k.cyl(0.064, 0.007, 0.55, TOP - 0.17, BZ + 0.3 + i * 0.028, '#4d8a78', { ax: 'z', c: 0 });
  /* 終端の止めと幅寄せガイド */
  const st = sx(S.end) + 0.066; k.box(0.022, 0.075, W + 0.03, st + 0.011, TOP + 0.036, BZ, C.yellow, P); for (let i = -2; i <= 2; i++) k.box(0.0235, 0.076, 0.028, st + 0.011, TOP + 0.036, BZ + i * 0.06, C.black, { c: 0 });
  for (const q of [-1, 1]) { k.push(sx(S.gate) + 0.02, TOP + 0.05, BZ + q * 0.108, 0, q * 0.1); k.box(0.62, 0.045, 0.012, 0, 0, 0, C.steel, ME); k.pop(); k.box(0.62, 0.045, 0.012, sx(3.62), TOP + 0.05, BZ + q * 0.076, C.steel, ME); for (const x of [sx(S.gate) - 0.1, sx(3.4), sx(3.85)]) k.box(0.014, 0.014, 0.1, x, TOP + 0.035, BZ + q * 0.13, C.steel, ME); }
  /* 光電センサ：投光器が奥、反射板が手前 */
  const sens = (x, h, tall) => { const H = tall || h; k.box(0.014, H + 0.13, 0.034, x, TOP + H / 2 - 0.02, EZ - 0.026, C.steel, ME); k.box(0.038, 0.034, 0.034, x, TOP + h, EZ, C.black); k.box(0.014, H + 0.11, 0.034, x, TOP + H / 2 - 0.03, BZ + 0.215, C.steel, ME); k.box(0.044, 0.034, 0.012, x, TOP + h, BZ + 0.2, C.red); if (tall) { k.box(0.038, 0.034, 0.034, x, TOP + tall, EZ, C.black); k.box(0.044, 0.034, 0.012, x, TOP + tall, BZ + 0.2, C.red); } };
  sens(EYES.X10[0], 0.05); sens(EYES.X11[0], 0.05, 0.11); sens(EYES.X12[0], 0.05);
  const fz = BZ + W / 2 + 0.0545, tag = (x, t) => k.label(0.15, 0.048, x, TOP - 0.046, fz, t, { dpm: 900 }); tag(EYES.X10[0], '入口 X10'); tag(EYES.X11[0] - 0.13, '検査 X11'); tag(REJ.x + 0.15, '排出 Y12'); tag(EYES.X12[0] - 0.1, '終端 X12'); tag(sx(S.feed) - 0.1, '供給 Y13'); k.label(0.6, 0.036, (EYES.X11[0] + REJ.x) / 2, TOP - 0.02, fz + 0.001, ruler, { dpm: 1100, key: 'ruler' });
  /* 供給マガジン */
  const fx = sx(S.feed); for (const q of [-1, 1]) glass.box(0.155, 0.7, 0.008, fx, TOP + 0.53, BZ + q * 0.078, C.white, { c: 0 }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.017, 0.72, 0.017, fx + a * 0.075, TOP + 0.53, BZ + b * 0.09, C.alu, ME); k.box(0.21, 0.02, 0.22, fx, TOP + 0.185, BZ, C.graph, { c: 0.003 }); for (const a of [-1, 1]) k.box(0.022, 0.3, 0.022, fx + a * 0.095, TOP + 0.05, BZ - 0.185, C.alu, ME); k.box(0.2, 0.035, 0.1, fx, TOP + 0.175, BZ - 0.15, C.alu, ME); k.label(0.17, 0.05, fx, TOP + 0.18, BZ + 0.1115, '供給', { dpm: 800 });
  /* 排出シリンダ、すべり台、赤箱 */
  const rx = REJ.x; k.box(0.075, 0.075, 0.24, rx, TOP + 0.06, BZ - 0.36, C.alu, ME); k.box(0.055, 0.24, 0.055, rx, TOP - 0.09, BZ - 0.36, C.alu, ME); k.box(0.13, 0.022, 0.12, rx, TOP - 0.02, BZ - 0.29, C.steel, ME); for (const z of [-0.27, -0.45]) k.box(0.016, 0.016, 0.022, rx + 0.02, TOP + 0.105, BZ + z, C.black); for (const x of [-0.02, 0.02]) k.pipe([[rx + x, TOP + 0.1, BZ - 0.42], [rx + x * 2, TOP + 0.17, BZ - 0.5], [rx + x * 2, 0.55, BZ - 0.52], [rx + x * 2, 0.26, BZ - 0.3]], 0.006, C.sky);
  k.push(rx, TOP - 0.11, BZ + W / 2 + 0.13, 0.7); k.box(0.24, 0.01, 0.26, 0, 0, 0, C.steel, ME); for (const x of [-1, 1]) k.box(0.01, 0.06, 0.26, x * 0.12, 0.03, 0, C.steel, ME); k.pop();
  const bin = (b, col, t, fg) => { const y = b.y, o = 0.02; k.box(b.w + 2 * o, 0.018, b.d + 2 * o, b.x, y - 0.01, b.z, col, P); for (const q of [-1, 1]) { k.box(b.w + 2 * o, b.h, o, b.x, y + b.h / 2, b.z + q * (b.d / 2 + o / 2), col, P); k.box(o, b.h, b.d, b.x + q * (b.w / 2 + o / 2), y + b.h / 2, b.z, col, P); } k.label(0.26, 0.09, b.x, y + b.h * 0.5, b.z + b.d / 2 + o + 0.0015, t, { bg: '#fff', fg, dpm: 600, under: col }); for (const a of [-1, 1]) for (const c of [-1, 1]) k.box(0.03, y - 0.02, 0.03, b.x + a * (b.w / 2 - 0.02), (y - 0.02) / 2, b.z + c * (b.d / 2 - 0.02), C.graph); };
  bin(RED, C.red, '不良品', '#c3271e'); bin(FIX, C.yellow, '手直し', C.ink);
  k.box(0.02, 0.02, 0.05, RED.x - RED.w / 2 - 0.02, RED.y + RED.h + 0.03, RED.z - 0.12, C.black); k.box(0.02, 0.02, 0.05, RED.x + RED.w / 2 + 0.02, RED.y + RED.h + 0.03, RED.z - 0.12, C.black);
  /* 手元のワーク台車 */
  k.push(CART.x, 0, CART.z); k.box(CART.w, 0.03, CART.d, 0, CART.y - 0.015, 0, '#5d8fb8', { ...P, c: 0.006 }); k.box(CART.w, 0.03, CART.d, 0, 0.24, 0, '#5d8fb8', { ...P, c: 0.006 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(0.026, CART.y - 0.1, 0.026, a * (CART.w / 2 - 0.02), CART.y / 2 + 0.04, b * (CART.d / 2 - 0.02), C.steel, ME); k.cyl(0.045, 0.03, a * (CART.w / 2 - 0.03), 0.046, b * (CART.d / 2 - 0.03), C.black, { ax: 'x', m: 'rubber' }); } k.label(0.2, 0.05, 0, CART.y - 0.05, CART.d / 2 + 0.002, 'ワーク置き場', { dpm: 700 }); k.box(0.36, 0.2, 0.26, 0, 0.36, 0, '#b98e5c', { m: 'matte' }); k.pop();

  /* ---- ロボットの柵 ---- */
  pedestal(k, ROBOT.x, ROBOT.z, ROBOT.k); const fh = CELL.h, post = (x, z, h = fh) => { k.box(0.05, h, 0.05, x, h / 2, z, C.yellow, P); k.box(0.13, 0.014, 0.13, x, 0.009, z, C.yellow, P); };
  const pane = (ax, az, bx, bz, y0 = 0.14, y1 = fh) => { const n = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax); k.push((ax + bx) / 2, 0, (az + bz) / 2, 0, ry); for (const y of [y0, y1 - 0.03]) k.box(n - 0.05, 0.028, 0.022, 0, y, 0, C.yellow, P); glass.push((ax + bx) / 2, 0, (az + bz) / 2, 0, ry); glass.box(n - 0.06, y1 - y0 - 0.06, 0.006, 0, (y0 + y1) / 2, 0, C.white, { c: 0 }); glass.pop(); k.pop(); };
  const { x0: a, x1: b, z0: c, z1: d } = CELL; for (const x of [a, 1.65, b]) post(x, c); for (const [x, z] of [[a, BZ - 0.28], [a, BZ + 0.28], [a, d], [b, -1.55], [b, -0.45], [CURTAIN.x0, d], [DOOR.x0 - 0.05, d], [b, d]]) post(x, z);
  pane(a, c, 1.65, c); pane(1.65, c, b, c); pane(a, c, a, BZ - 0.28); pane(a, BZ + 0.28, a, d); pane(a, BZ - 0.28, a, BZ + 0.28, 1.2); pane(b, c, b, -1.55); pane(b, -0.45, b, d); pane(b, -1.55, b, -0.45, 1.05); pane(a, d, CURTAIN.x0, d);
  k.label(0.4, 0.2, 1.2, 1.45, c + 0.006, '可動範囲内\n立入禁止', { bg: '#f6c61d', dpm: 420, under: '#d6ded6' }); k.label(0.24, 0.17, 0.125, 1.32, d + 0.006, 'レーザー\n安全装置', { bg: '#f6c61d', dpm: 520, under: '#d6ded6' });
  /* ワークの通り穴（手が届かないトンネル） */
  k.push(a - 0.17, TOP + 0.13, BZ); k.box(0.36, 0.02, 0.42, 0, 0.11, 0, C.yellow, P); for (const q of [-1, 1]) k.box(0.36, 0.24, 0.02, 0, 0, q * 0.21, C.yellow, P); for (let i = 0; i < 4; i++) k.box(0.03, 0.0215, 0.422, -0.14 + i * 0.09, 0.11, 0, C.black, { c: 0 }); k.pop();
  /* 安全レーザーの柱：左が投光、右が受光 */
  for (const [x, q] of [[CURTAIN.x0, 1], [CURTAIN.x1 + 0.05, -1]]) { const y0 = CURTAIN.y0 - 0.06, y1 = CURTAIN.y0 + (CURTAIN.n - 1) * CURTAIN.dy + 0.06; k.box(0.05, y1 - y0, 0.06, x + q * 0.036, (y0 + y1) / 2, d, C.yellow, P); k.box(0.006, y1 - y0 - 0.04, 0.03, x + q * 0.0625, (y0 + y1) / 2, d, C.black, { c: 0, g: 0.8 }); }
  k.label(0.26, 0.062, CURTAIN.x0 + 0.02, 1.98, d + 0.03, '安全レーザー X6', { dpm: 800 });
  /* 足元のエリアセンサ */
  k.box(0.13, 0.1, 0.12, DOOR.x0 - 0.05, 0.1, d + 0.09, C.yellow, P); k.cyl(0.05, 0.06, DOOR.x0 - 0.05, 0.18, d + 0.09, C.black, { m: 'paint' }); k.cyl(0.054, 0.02, DOOR.x0 - 0.05, 0.22, d + 0.09, C.yellow, P);
  /* 積層信号灯の柱 */
  k.cyl(0.018, 0.2, a, fh + 0.09, d, C.steel, { ...ME, seg: 10 }); k.cyl(0.064, 0.026, a, fh + 0.2, d, C.graph); k.cyl(0.056, 0.022, a, fh + 0.62, d, C.graph);
  /* ロボット制御装置 */
  k.box(0.52, 0.72, 0.42, 2.9, 0.38, -2.25, C.white, { c: 0.015, m: 'paint' }); k.box(0.44, 0.13, 0.01, 2.9, 0.6, -2.036, C.dark); k.cyl(0.02, 0.024, 2.76, 0.44, -2.03, C.red, { ax: 'z', seg: 12 }); k.label(0.34, 0.075, 2.9, 0.28, -2.038, 'ロボット制御装置', { dpm: 600, under: C.white });
  /* パレット台・ローラ・梱包機 */
  const y = PALLET.top - 0.1, r1 = PALLET.x + 1.6; for (const q of [-1, 1]) { k.box(1.95, 0.07, 0.04, PALLET.x + 0.6, y - 0.03, PALLET.z + q * 0.27, C.alu, ME); for (const x of [-0.3, 0.55]) k.box(0.045, y - 0.06, 0.045, PALLET.x + x, (y - 0.06) / 2, PALLET.z + q * 0.27, C.alu, ME); } for (let i = 0; i < 21; i++) k.cyl(0.019, 0.5, PALLET.x - 0.33 + i * 0.09, y - 0.005, PALLET.z, C.steel, { ...ME, ax: 'z', seg: 9, c: 0 });
  k.push(r1 + 0.1, 0, PALLET.z); k.box(0.95, 0.42, 1.05, 0, 0.23, 0, C.white, { c: 0.02, m: 'paint' }); for (const q of [-1, 1]) k.box(0.95, 0.5, 0.18, 0, 0.7, q * 0.435, C.white, { c: 0.02, m: 'paint' }); k.box(0.95, 0.24, 1.05, 0, 1.06, 0, C.white, { c: 0.03, m: 'paint' }); k.box(0.955, 0.06, 1.055, 0, 0.955, 0, C.orange, { c: 0.004, m: 'paint' }); k.box(0.5, 0.5, 0.69, 0.2, 0.68, 0, C.graph, { c: 0 }); k.label(0.4, 0.12, 0, 0.6, 0.527, '梱包機', { screws: 1, dpm: 500, under: C.white }); k.box(0.3, 0.14, 0.01, 0, 0.3, 0.528, C.dark); for (let i = 0; i < 9; i++) k.box(0.004, 0.26, 0.068, -0.478, 0.8, -0.3 + i * 0.075, '#27312f', { c: 0, m: 'matte' }); k.pop();
  /* センサの線：ベルトの下の溝を通って、制御盤へ */
  k.box(4.05, 0.05, 0.06, -1.0, 0.6, BZ - W / 2 - 0.045, C.duct, { c: 0.004 }); k.pipe([[-3.02, 0.6, BZ - 0.19], [-3.3, 0.58, BZ - 0.25], [-3.45, 0.2, -1.6], [-3.6, 0.03, -1.8], [-4.4, 0.03, -2.1], [-4.8, 0.1, -2.25]], 0.024, C.black, { m: 'rubber', n: 40 });
  for (const n of ['X10', 'X11', 'X12']) k.pipe([[EYES[n][0], TOP + 0.03, EZ - 0.03], [EYES[n][0] + 0.02, TOP - 0.06, EZ - 0.05], [EYES[n][0], 0.62, EZ - 0.02]], 0.006, C.black, { seg: 5 });
}

/* ================= 動く部分 ================= */
export class LineMove {
  constructor(scene, mat, inst, glassMat, shadow) {
    this.scene = scene; const one = (f, o = {}) => { const q = new Kit(); f(q); const m = q.mesh(o.mat || mat); scene.add(m); if (!o.noShadow) shadow.add(m); return m; };
    /* ワーク：良品と、蓋の浮いた不良品 */
    const work = (ng) => { const q = new Kit(), t = { m: 'tint', c: 0.008 }, h = (ng ? PART.hng : PART.h) / 2; q.push(0, -h, 0); q.box(0.118, 0.072, 0.118, 0, 0.036, 0, C.part, t); if (ng) { q.box(0.07, 0.04, 0.07, 0, 0.085, 0, '#8a6a43', { m: 'tint', c: 0.004 }); q.push(0.004, 0.116, 0, 0, 0.12, 0.13); q.box(0.121, 0.03, 0.121, 0, 0, 0, C.cap, { m: 'tint', c: 0.007 }); q.box(0.05, 0.004, 0.05, 0, 0.016, 0, C.red, { m: 'tint', c: 0 }); q.pop(); } else { q.box(0.121, 0.03, 0.121, 0, 0.0855, 0, C.cap, { m: 'tint', c: 0.007 }); q.box(0.05, 0.003, 0.05, 0, 0.101, 0, C.sky, { m: 'tint', c: 0 }); } const g = q.geo(); g.setAttribute('itint', new THREE.InstancedBufferAttribute(new Float32Array(44 * 3).fill(1), 3)); const m = new THREE.InstancedMesh(g, inst, 44); m.count = 0; m.frustumCulled = false; scene.add(m); shadow.add(m); return m; };
    this.works = [work(0), work(1)];
    /* ベルト：進んだぶんだけ模様を送る */
    this.beltMat = mat.clone(); this.beltMat.uniforms = { ...mat.uniforms, uPos: { value: 0 } }; this.beltMat.fragmentShader = mat.fragmentShader.replace('void main() {', 'uniform float uPos;\nvoid main() {').replace('float ao = vA.x', `float bx = fract((vW.x - uPos) / .1), e = abs(vW.z - (${BZ.toFixed(3)})); c *= 1. + .28 * (1. - smoothstep(.0, .06, abs(bx - .5))); c = mix(c, vec3(.62), step(${(W / 2 - 0.02).toFixed(3)}, e) * step(e, ${(W / 2 - 0.008).toFixed(3)}) * step(abs(bx - .5), .18)); float ao = vA.x`);
    this.belt = one((q) => { q.box(L, 0.006, W, XC, TOP - 0.003, BZ, C.belt, { c: 0, m: 'rubber' }); }, { mat: this.beltMat, noShadow: 1 });
    this.rollers = new THREE.InstancedMesh((() => { const q = new Kit(); q.raw(lathe(cylProf(0.036, W, 0.004), 14), C.belt, 0, 0, 0, { rx: Math.PI / 2, m: 'rubber' }); q.box(0.074, 0.008, W + 0.004, 0, 0, 0, '#dfe3d6', { c: 0 }); return q.geo(); })(), mat, 2); this.rollers.frustumCulled = false; scene.add(this.rollers);
    this.rod = one((q) => { q.cyl(0.012, 0.3, 0, 0, -0.17, C.steel, { ax: 'z', m: 'chrome', seg: 10 }); q.box(0.2, 0.075, 0.016, 0, 0, -0.008, C.orange, { m: 'paint', c: 0.004 }); }); this.rod.position.set(REJ.x, TOP + 0.052, REJ.back);
    this.pal = one((q) => { for (const z of [-1, 0, 1]) q.box(0.56, 0.022, 0.1, 0, -0.011, z * 0.14, C.wood, { m: 'matte' }); for (const x of [-1, 0, 1]) q.box(0.06, 0.03, 0.38, x * 0.24, -0.037, 0, '#b08654', { m: 'matte' }); for (let n = 0; n < 6; n++) q.box(0.13, 0.002, 0.13, ((n % 3) - 1) * PALLET.px, 0.001, (Math.floor(n / 3) - 0.5) * PALLET.pz, '#d9b98a', { c: 0, m: 'matte' }); });
    /* 扉：手前へ開く。右側が蝶つがい */
    const dw = DOOR.x1 - DOOR.x0 - 0.06, dh = CELL.h - 0.06; this.door = one((q) => { for (const x of [-0.03, -dw + 0.02]) q.box(0.04, dh, 0.04, x, dh / 2 + 0.05, 0, C.yellow, P); for (const y of [0.1, 1.0, dh]) q.box(dw - 0.04, 0.034, 0.034, -dw / 2, y, 0, C.yellow, P); q.box(0.05, 0.13, 0.05, -dw + 0.02, 1.12, 0.03, C.red, P); q.pipe([[-dw + 0.1, 0.94, 0.02], [-dw + 0.1, 0.95, 0.075], [-dw + 0.1, 1.27, 0.075], [-dw + 0.1, 1.28, 0.02]], 0.013, C.black, { t: 0.1 }); q.label(0.3, 0.1, -dw / 2, 1.5, 0.006, '安全扉 X5', { dpm: 500, bg: '#f6c61d', under: '#d6ded6' }); }); this.door.position.set(DOOR.x1 - 0.02, 0, CELL.z1); this.dw = dw;
    const dg = new Kit(); dg.box(dw - 0.05, dh - 0.12, 0.006, -dw / 2, dh / 2 + 0.05, 0, C.white, { c: 0 }); const g = dg.mesh(glassMat); g.renderOrder = 5; this.door.add(g);
    /* 学習で使う作業台 */
    this.table = one((q) => { q.box(TABLE.w, 0.03, TABLE.d, 0, TABLE.y - 0.015, 0, C.wood, { m: 'matte', c: 0.006 }); for (let i = -1; i <= 1; i++) q.box(0.135, 0.003, 0.135, i * 0.155, TABLE.y + 0.001, 0, '#f4f2ea', { c: 0, m: 'matte' }); for (const a of [-1, 1]) for (const b of [-1, 1]) q.box(0.03, TABLE.y - 0.03, 0.03, a * (TABLE.w / 2 - 0.02), (TABLE.y - 0.03) / 2, b * (TABLE.d / 2 - 0.02), C.graph); }); this.table.position.set(TABLE.x, 0, TABLE.z); this.table.visible = false;
    /* 抜き差しできるコネクタ：X6（レーザー）・X11（検査センサ） */
    this.plugs = {}; for (const [n, x, py, z] of [['X6', CURTAIN.x0 + 0.03, 0.62, CELL.z1 + 0.075], ['X11', EYES.X11[0] + 0.16, 0.63, BZ + 0.215]]) { const m = one((q) => { q.box(0.05, 0.05, 0.06, 0, 0, 0.03, C.red, { m: 'paint', c: 0.008 }); q.box(0.036, 0.036, 0.03, 0, 0, 0.074, C.dark); q.cyl(0.012, 0.05, 0, 0, 0.1, C.black, { ax: 'z', seg: 8, m: 'rubber' }); q.label(0.044, 0.022, 0, 0.0255, 0.03, n, { rx: -Math.PI / 2, dpm: 1600, under: C.red }); }); m.position.set(x, py, z); this.plugs[n] = { m, home: m.position.clone(), n, out: 0 }; }
    /* センサに貼りついた紙（卒業課題の故障） */
    this.paper = one((q) => { q.box(0.09, 0.12, 0.002, 0, 0, 0, '#f3ecd2', { c: 0, m: 'matte' }); q.label(0.08, 0.1, 0, 0, 0.0015, '伝票\n至急', { dpm: 500, bg: '#f3ecd2', fg: '#7a6a45' }); }); this.paper.visible = false;
    this.o = new THREE.Object3D(); this.m4 = new THREE.Matrix4(); this.glow = new Map();
  }
  sockets(k) { for (const n in this.plugs) { const p = this.plugs[n].home; k.box(0.066, 0.066, 0.03, p.x, p.y, p.z - 0.016, C.graph); k.box(0.02, p.y > 0.6 && n === 'X6' ? 0.02 : 0.1, 0.02, p.x, p.y + 0.05, p.z - 0.03, C.graph); } }
  sync(P, time) {
    const cnt = [0, 0], put = (w, p, q) => { const m = this.works[w.ng ? 1 : 0], i = cnt[w.ng ? 1 : 0]++; if (i >= 44) return; this.o.position.set(p.x, p.y, p.z); this.o.quaternion.set(q.x, q.y, q.z, q.w); this.o.updateMatrix(); m.setMatrixAt(i, this.o.matrix); const t = m.geometry.attributes.itint, g = w === this.hot || w === this.hot2 ? 1.9 : 1; t.setXYZ(i, g, g, g); };
    const Z = { x: 0, y: 0, z: 0, w: 1 }, fd = P.feed; for (const w of P.parts) put(w, w.p, w.q);
    const up = fd.busy > 0 ? (fd.busy / 0.4) * 0.103 : 0; for (let i = 0; i < 5; i++) put({ ng: 0 }, { x: sx(S.feed), y: TOP + 0.2 + PART.h / 2 + i * 0.103 + up, z: BZ }, Z);
    this.works.forEach((m, i) => { m.count = Math.min(44, cnt[i]); m.instanceMatrix.needsUpdate = true; m.geometry.attributes.itint.needsUpdate = true; });
    this.beltMat.uniforms.uPos.value = P.pos % 1; [BELT.x0 - 0.02, BELT.x0 + BELT.len].forEach((x, i) => { this.o.position.set(x, TOP - 0.037, BZ); this.o.quaternion.identity(); this.o.rotation.z = -P.pos / 0.037; this.o.updateMatrix(); this.rollers.setMatrixAt(i, this.o.matrix); }); this.rollers.instanceMatrix.needsUpdate = true;
    this.rod.position.z = REJ.back + REJ.stroke * P.rej.ext; const c = P.slot(1), d = P.slot(4); this.pal.position.set(c.x, PALLET.top, (c.z + d.z) / 2); this.door.rotation.y = P.door; this.table.visible = !!this.showTable;
    this.paper.visible = !!P.tape.X10 || this.paperT > 0; if (P.tape.X10 && !this.paperHeld) { this.paper.position.set(EYES.X10[0], TOP + 0.06, BZ - 0.165); this.paper.rotation.set(0, 0, 0.12); }
  }
}
export { TOP, BZ };
