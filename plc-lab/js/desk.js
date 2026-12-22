// 操作盤・手元の押しボタン箱・制御盤・アンドン
import * as THREE from 'three';
import { Kit, C, FONT, Screen, lathe, rr } from './kit.js';
import { PANEL, DESK, PEN, BOARD, CABINET, CELL } from './layout.js';
import { ALARM, IO } from './io.js';

const D2R = Math.PI / 180, DT = 68.2 * D2R, UT = 15.9 * D2R;
const U = DESK.u, ME = { m: 'metal' }, BK = '#8d8a7d';
const NAMES = ['起動 X0', '停止 X1', 'リセット X2', '白 X3'], LAMPS = ['緑 Y0', '赤 Y1', '黄 Y2', '白 Y3'];
const LC = [['#30ff8a', '#0f4a2a'], ['#ff4b3a', '#4a1512'], ['#ffc61f', '#4f3d0c'], ['#fffbe9', '#5a584f']], CAP = ['#12984b', '#d32a1e', '#eab308', '#ece9dd'];

export function deskStatic(k) {
  /* ---- 操作盤 ---- */
  k.push(PANEL.x, 0, PANEL.z, 0, PANEL.ry); k.box(0.7, 0.08, 0.38, 0, 0.04, 0, C.graph);
  k.ext([[-0.2, 0.08], [0.19, 0.08], [0.19, 0.8], [0.25, 0.88], [0.25, 0.935], [0, 1.035], [-0.11, 1.42], [-0.2, 1.42]], 0.74, 0, 0, 0, C.beige, { ry: -Math.PI / 2, c: 0.012, m: 'paint' }); k.box(0.6, 0.56, 0.012, 0, 0.44, 0.192, C.beige2, { c: 0.004 }); k.cyl(0.016, 0.03, 0.25, 0.46, 0.205, C.graph, { ax: 'z' }); k.label(0.28, 0.07, 0, 0.64, 0.2, '操作盤', { screws: 1, dpm: 700, under: C.beige2 });
  k.push(0, 0.985, 0.125, -DT); k.box(0.7, 0.255, 0.01, 0, 0, 0.002, C.white, { c: 0.003, m: 'matte' });
  U.forEach((u, i) => { k.cyl(0.026, 0.01, u, 0.078, 0.011, C.steel, { ...ME, ax: 'z' }); k.cyl(0.037, 0.016, u, -0.008, 0.013, C.steel, { ...ME, ax: 'z' }); k.label(0.075, 0.026, u, 0.113, 0.0085, LAMPS[i], { dpm: 1300, under: C.white, bg: 'none' }); k.label(0.104, 0.032, u, -0.074, 0.0085, NAMES[i], { dpm: 1300, line: BK, under: C.white }); });
  k.cyl(0.034, 0.016, 0.152, -0.008, 0.012, C.steel, { ...ME, ax: 'z' }); k.label(0.1, 0.028, 0.152, -0.074, 0.0085, '手動−自動', { dpm: 1300, line: BK, under: C.white }); k.label(0.05, 0.024, 0.152, 0.05, 0.0085, 'X4', { dpm: 1300, bg: 'none', under: C.white });
  k.cyl(0.066, 0.008, 0.272, 0.012, 0.01, C.yellow, { ax: 'z', seg: 28, m: 'paint' }); k.label(0.12, 0.03, 0.272, -0.078, 0.0085, '非常停止 X7', { dpm: 1300, line: BK, fg: '#c3271e', under: C.white }); k.pop();
  k.push(0, 1.2275, -0.055, -UT); k.box(0.53, 0.33, 0.02, -0.083, 0.002, 0.004, C.dark, { c: 0.008, m: 'paint' }); k.box(0.142, 0.19, 0.006, 0.272, 0.07, 0.003, C.white, { c: 0.002, m: 'matte' }); k.cyl(0.044, 0.018, 0.272, 0.075, 0.012, C.steel, { ...ME, ax: 'z' }); k.label(0.128, 0.056, 0.272, 0.005, 0.0068, '全リセット\n2秒 長押し', { dpm: 1200, line: '#1d5fbf', fg: '#1d4f9e', under: C.white }); k.cyl(0.04, 0.016, 0.272, -0.09, 0.008, C.graph, { ax: 'z' }); for (let i = -2; i <= 2; i++) k.box(0.05, 0.003, 0.003, 0.272, -0.09 + i * 0.01, 0.017, C.black, { c: 0 }); k.label(0.1, 0.028, 0.272, -0.15, 0.003, 'ブザー Y4', { dpm: 1200, line: BK, under: C.beige }); k.pop(); k.pop();
  /* ---- 手元の押しボタン箱（ラダー盤の棚） ---- */
  k.push(BOARD.x, 0, BOARD.z, 0, BOARD.ry); k.push(PEN.x, PEN.y, PEN.z, -PEN.th); k.box(0.48, 0.17, 0.07, 0, 0, -0.036, C.beige, { m: 'paint' }); k.box(0.47, 0.16, 0.006, 0, 0, 0.001, C.white, { c: 0.002, m: 'matte' });
  PEN.u.forEach((u, i) => { k.cyl(0.017, 0.008, u, 0.052, 0.006, C.steel, { ...ME, ax: 'z' }); k.cyl(0.03, 0.012, u, -0.004, 0.008, C.steel, { ...ME, ax: 'z' }); k.label(0.08, 0.026, u, -0.054, 0.0045, NAMES[i], { dpm: 1400, line: BK, under: C.white }); }); k.cyl(0.05, 0.007, PEN.es, 0.012, 0.007, C.yellow, { ax: 'z', seg: 24, m: 'paint' }); k.label(0.09, 0.024, PEN.es, -0.056, 0.0045, '非常停止 X7', { dpm: 1300, fg: '#c3271e', under: C.white, bg: 'none' }); k.pop(); k.pop();
  cabinet(k);
  /* ---- アンドン（天井から下がる表示板） ---- */
  k.push(-1.25, 2.62, -2.45, 0.1); k.box(2.66, 0.78, 0.12, 0, 0, -0.065, C.graph, { c: 0.02, m: 'paint' }); for (const x of [-1.1, 1.1]) k.cyl(0.018, 2.3, x, 1.5, -0.12, C.steel, { ...ME, seg: 8, c: 0, rx: -0.1 }); k.pop();
}

/* 制御盤：扉を開けた状態。PLC実験室と同じ並び */
function cabinet(k) {
  k.push(CABINET.x, 0, CABINET.z, 0, CABINET.ry); const W = 1.2, H = 1.92, D = 0.4, y0 = 0.1, yc = y0 + H / 2, z = -0.14; k.box(W, 0.1, D, 0, 0.05, 0, C.graph); k.box(W, H, 0.02, 0, yc, -D / 2 + 0.01, C.beige); for (const x of [-1, 1]) k.box(0.025, H, D, x * (W / 2 - 0.0125), yc, 0, C.beige, { m: 'paint' }); for (const y of [y0 + 0.0125, y0 + H - 0.0125]) k.box(W, 0.025, D, 0, y, 0, C.beige); k.box(W - 0.09, H - 0.1, 0.012, 0, yc, -0.15, '#e6dfc6', { m: 'matte' });
  k.push(-W / 2 + 0.01, yc, D / 2, 0, -112 * D2R); k.box(W - 0.02, H, 0.03, W / 2, 0, 0, C.beige, { c: 0.012, m: 'paint' }); k.label(0.36, 0.09, W / 2, 0.72, 0.0165, '制御盤 CP-1', { screws: 1, under: C.beige }); k.cyl(0.03, 0.02, W - 0.1, 0, 0.022, C.graph, { ax: 'z' }); k.pop();
  const duct = (w, h, x, y) => { k.box(w, h, 0.07, x, y, z + 0.035, C.duct, { c: 0.004 }); }; [1.565, 1.05, 0.64, 0.27].forEach((y) => duct(0.98, 0.062, 0, y)); for (const x of [-1, 1]) duct(0.062, 1.62, x * 0.52, 1.08);
  const rail = (y) => k.box(0.96, 0.035, 0.012, 0, y, z + 0.008, C.steel, { ...ME, c: 0 }), wires = (a, b, y, d, n, c) => { for (let i = 0; i < n; i++) k.box(0.006, 0.055, 0.006, a + (b - a) * i / (n - 1), y + d * 0.02, z + 0.06, Array.isArray(c) ? c[i % c.length] : c, { c: 0 }); };
  rail(1.76); k.box(0.13, 0.22, 0.1, -0.37, 1.76, z + 0.06, C.dark); k.box(0.035, 0.06, 0.04, -0.37, 1.76, z + 0.12, C.black); k.label(0.1, 0.04, -0.37, 1.84, z + 0.1115, '漏電遮断器', { dpm: 900, under: C.dark }); for (let i = 0; i < 5; i++) { k.box(0.04, 0.15, 0.09, -0.235 + i * 0.044, 1.76, z + 0.055, C.white); k.box(0.016, 0.034, 0.03, -0.235 + i * 0.044, 1.77, z + 0.105, i === 4 ? C.red : C.blue); } k.box(0.2, 0.22, 0.12, 0.13, 1.76, z + 0.07, '#59676a'); k.label(0.15, 0.04, 0.13, 1.685, z + 0.1315, 'DC24V 電源', { dpm: 900, under: '#59676a' }); k.box(0.16, 0.2, 0.1, 0.36, 1.76, z + 0.06, C.yellow, { m: 'paint' }); k.box(0.12, 0.05, 0.004, 0.36, 1.8, z + 0.112, C.dark, { c: 0 }); k.label(0.14, 0.044, 0.36, 1.71, z + 0.1115, '安全リレー', { dpm: 900, under: C.yellow });
  wires(-0.42, -0.32, 1.6, 1, 3, [C.red, C.white, C.black]); wires(-0.235, -0.06, 1.61, 1, 5, C.black); wires(0.06, 0.2, 1.6, 1, 5, C.blue); wires(0.31, 0.41, 1.6, 1, 4, C.blue);
  rail(1.31); k.box(0.2, 0.34, 0.13, -0.375, 1.31, z + 0.075, '#d8d6cb'); k.box(0.16, 0.1, 0.006, -0.375, 1.405, z + 0.142, C.dark, { c: 0 }); k.label(0.16, 0.045, -0.375, 1.3, z + 0.1405, 'CPU PL-40', { dpm: 900, bg: 'none', size: 0.8, under: '#d8d6cb' }); k.label(0.05, 0.085, -0.335, 1.405, z + 0.1455, 'RUN\nERR\nBAT', { dpm: 1000, bg: 'none', fg: '#e9efe9', size: 0.86, under: C.dark });
  const mod = (x, t, rows, c) => { k.box(0.36, 0.34, 0.13, x, 1.31, z + 0.075, '#d8d6cb'); k.box(0.33, 0.185, 0.006, x, 1.375, z + 0.142, C.dark, { c: 0 }); k.box(0.33, 0.032, 0.006, x, 1.266, z + 0.142, c, { c: 0 }); k.label(0.32, 0.03, x, 1.266, z + 0.1455, t, { dpm: 1000, bg: 'none', fg: '#fff', size: 0.84, under: c }); k.label(0.3, 0.02, x + 0.025, 1.456, z + 0.1455, (g, w, h) => { g.fillStyle = '#b9c8c0'; g.font = `${h * 0.95}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 8; i++) g.fillText(i, w * (i + 0.5) / 8, h / 2); }, { dpm: 1000, key: 'oct', under: C.dark }); k.label(0.04, 0.155, x - 0.145, 1.369, z + 0.1455, (g, w, h) => { g.fillStyle = '#fff'; g.font = `${h * 0.135}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; rows.forEach((s, i) => g.fillText(s, w / 2, h * (i + 0.5) / 5)); }, { dpm: 1000, under: C.dark, key: t }); for (let i = 0; i < 12; i++) k.box(0.024, 0.07, 0.03, x - 0.151 + i * 0.0275, 1.19, z + 0.145, '#4c5a58', { c: 0.003 }); };
  mod(-0.075, '入力 X', ['X0', 'X10', 'X20', 'X30', 'X40'], '#1d5fbf'); mod(0.3, '出力 Y', ['Y0', 'Y10', 'Y20', 'Y30', 'Y40'], '#c4441a'); wires(-0.22, 0.07, 1.098, 1, 12, C.blue); wires(0.15, 0.45, 1.098, 1, 12, [C.blue, C.blue, C.blue, C.red]);
  rail(0.85); for (let i = 0; i < 6; i++) { const x = -0.43 + i * 0.05; k.box(0.044, 0.15, 0.06, x, 0.85, z + 0.04, '#4b5755'); k.box(0.036, 0.085, 0.06, x, 0.862, z + 0.095, '#5aa0dd', { c: 0.004 }); } for (let i = 0; i < 3; i++) { const x = -0.065 + i * 0.1; k.box(0.086, 0.12, 0.1, x, 0.885, z + 0.06, '#3d4a4d'); k.box(0.05, 0.03, 0.012, x, 0.89, z + 0.114, C.white); k.box(0.08, 0.07, 0.08, x, 0.785, z + 0.05, C.black); } k.box(0.19, 0.3, 0.15, 0.36, 0.845, z + 0.085, '#49565a'); k.box(0.13, 0.05, 0.006, 0.36, 0.93, z + 0.162, '#131a1a', { c: 0 }); k.label(0.15, 0.035, 0.36, 0.745, z + 0.1615, 'インバータ', { dpm: 900, under: '#49565a' });
  wires(-0.43, -0.18, 0.69, 1, 10, C.blue); wires(-0.1, 0.17, 0.69, 1, 9, [C.red, C.white, C.black]); wires(-0.1, 0.17, 1.0, -1, 9, [C.red, C.white, C.black]);
  rail(0.45); for (let i = 0; i < 34; i++) k.box(0.0235, 0.13, 0.06, -0.44 + i * 0.0262, 0.45, z + 0.04, i < 14 ? '#c9c6b8' : i < 26 ? '#8db6e6' : i < 32 ? '#c9c6b8' : '#8cc152', { c: 0 }); k.label(0.3, 0.03, 0, 0.355, z + 0.02, '端子台 TB1', { dpm: 900, under: '#e6dfc6' }); wires(-0.43, 0.42, 0.325, 1, 26, [C.blue, C.blue, C.yellow]); wires(-0.43, 0.42, 0.575, 1, 26, C.blue); k.pop();
}

/* ================= 動く部分 ================= */
export class Desk {
  constructor(scene, inst, mat, shadow, leds, dots) {
    this.leds = leds; this.dots = dots;
    const G = (x, y, z, rx, ry, par) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx || 0, ry || 0, 0); (par || scene).add(g); return g; };
    const pan = this.pan = G(PANEL.x, 0, PANEL.z, 0, PANEL.ry), desk = G(0, 0.985, 0.125, -DT, 0, pan), up = G(0, 1.2275, -0.055, -UT, 0, pan), brd = G(BOARD.x, 0, BOARD.z, 0, BOARD.ry), pen = G(PEN.x, PEN.y, PEN.z, -PEN.th, 0, brd);
    scene.updateMatrixWorld(true);
    /* 手前に立っている面：[逆行列, 横の半分, 縦の半分]。この面をねらっている間は、向こう側の物をつかまない */
    this.faces = [[desk, 0.37, 0.15], [up, 0.38, 0.24], [pen, 0.25, 0.095]].map(([o, w, h]) => [o.matrixWorld.clone().invert(), w, h]); this.top = desk.getWorldPosition(new THREE.Vector3()); this.pen = pen.getWorldPosition(new THREE.Vector3()); this.v = new THREE.Vector3(); this.w = new THREE.Vector3();
    /* 押しボタン：[番号, 親, u, v, 面からの高さ, 半径] */
    const B = []; U.forEach((u, i) => B.push({ id: i, par: desk, u, v: -0.008, z: 0.02, r: DESK.r, c: CAP[i] })); PEN.u.forEach((u, i) => B.push({ id: i, par: pen, u, v: -0.004, z: 0.013, r: PEN.r, c: CAP[i], pen: 1 })); B.push({ id: 'all', par: up, u: 0.272, v: 0.075, z: 0.02, r: 0.036, c: '#2f7be0' }); this.btn = B;
    const cap = lathe([[0, 0], [1, 0], [1, 0.66], [0.86, 0.8], [0, 0.8]], 22), q = new Kit(); q.raw(cap, '#ffffff', 0, 0, 0, { rx: Math.PI / 2, m: 'tint' }); const g = q.geo(), t = new Float32Array(B.length * 3), col = new THREE.Color(); B.forEach((b, i) => { col.set(b.c).toArray(t, i * 3); b.press = 0; b.at = new THREE.Object3D(); b.at.position.set(b.u, b.v, b.z); b.par.add(b.at); b.at.updateWorldMatrix(true, false); b.inv = b.at.matrixWorld.clone().invert(); b.h = b.r * 0.8; }); g.setAttribute('itint', new THREE.InstancedBufferAttribute(t, 3));
    this.caps = new THREE.InstancedMesh(g, inst, B.length); this.caps.frustumCulled = false; scene.add(this.caps); shadow.add(this.caps);
    /* 非常停止：押すと沈んで止まり、つかんで回すと戻る */
    const e = new Kit(); e.raw(lathe([[0, 0], [0.018, 0], [0.018, 0.022], [0.042, 0.027], [0.044, 0.038], [0.036, 0.05], [0.014, 0.055], [0, 0.055]], 24), '#d01e14', 0, 0, 0, { rx: Math.PI / 2, m: 'paint' }); for (let i = 0; i < 3; i++) { const a = i * 2.094; e.box(0.016, 0.004, 0.002, Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0.0525, '#ffffff', { c: 0, rz: a + 1.57 }); }
    this.es = [{ par: desk, u: DESK.es, v: 0.012, z: 0.014, s: 1 }, { par: pen, u: PEN.es, v: 0.012, z: 0.01, s: 0.82 }]; this.es.forEach((s) => { s.at = new THREE.Object3D(); s.at.position.set(s.u, s.v, s.z); s.par.add(s.at); s.at.updateWorldMatrix(true, false); s.inv = s.at.matrixWorld.clone().invert(); s.r = 0.045 * s.s; s.h = 0.055 * s.s; }); this.esm = new THREE.InstancedMesh(e.geo(), mat, 2); this.esm.frustumCulled = false; scene.add(this.esm); shadow.add(this.esm);
    const s = new Kit(); s.cyl(0.027, 0.014, 0, 0, 0.007, C.black, { ax: 'z' }); s.box(0.015, 0.056, 0.022, 0, 0, 0.024, C.black, { c: 0.004 }); s.box(0.004, 0.022, 0.002, 0, 0.015, 0.036, C.white, { c: 0 }); this.sel = s.mesh(mat); this.sel.position.set(0.152, -0.008, 0.02); desk.add(this.sel);
    /* 表示灯 */
    this.lamp = []; U.forEach((u, i) => this.lamp.push([dots.in(desk, [u, 0.078, 0.02], [0.04, 0.016, 0.04], LC[i][0], LC[i][1], [Math.PI / 2, 0, 0]), new THREE.Vector3(u, 0.078, 0.03).applyMatrix4(desk.matrixWorld), LC[i][0], i])); PEN.u.forEach((u, i) => this.lamp.push([dots.in(pen, [u, 0.052, 0.012], [0.026, 0.01, 0.026], LC[i][0], LC[i][1], [Math.PI / 2, 0, 0]), new THREE.Vector3(u, 0.052, 0.018).applyMatrix4(pen.matrixWorld), LC[i][0], i]));
    this.lamp.forEach((l) => { l[2] = new THREE.Color(l[2]); }); this.tower = [['#ff4034', '#4a1a15', 5, 2], ['#ffce36', '#4f420f', 6, 1], ['#2bea80', '#10452a', 7, 0]].map(([on, off, y, i]) => [dots.add([CELL.x0, CELL.h + 0.28 + i * 0.132, CELL.z1], [0.112, 0.124, 0.112], on, off), y, new THREE.Vector3(CELL.x0, CELL.h + 0.28 + i * 0.132, CELL.z1), new THREE.Color(on)]);
    /* 制御盤のLED */
    const cab = G(CABINET.x, 0, CABINET.z, 0, CABINET.ry); cab.updateWorldMatrix(true, false); this.ledX = []; this.ledY = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { const y = 1.431 - r * 0.031, o = 0.025 + (c - 3.5) * 0.0375; this.ledX.push(leds.in(cab, [-0.075 + o, y, 0.008], [0.02, 0.017, 0.006], '#35f07f', '#31443d')); this.ledY.push(leds.in(cab, [0.3 + o, y, 0.008], [0.02, 0.017, 0.006], '#ff9d1c', '#46403a')); } this.ledRun = leds.in(cab, [-0.425, 1.433, 0.008], [0.02, 0.017, 0.006], '#35f07f', '#31443d'); this.ledSafe = leds.in(cab, [0.36, 1.8, -0.024], [0.05, 0.02, 0.006], '#35f07f', '#5a1d18'); this.cab = cab;
    this.plc = new THREE.Vector3(0.1, 1.35, 0.05).applyMatrix4(cab.matrixWorld);
    /* 表示器とアンドン */
    this.hmi = new Screen(0.49, 0.3, 980, 600, (c, w, h) => this.drawHmi(c, w, h)); this.hmi.m.position.set(-0.083, 0.002, 0.0148); up.add(this.hmi.m); this.andon = new Screen(2.56, 0.68, 1152, 306, (c, w, h) => this.drawAndon(c, w, h)); this.andon.m.position.set(-1.25, 2.62, -2.45); this.andon.m.rotation.x = 0.1; scene.add(this.andon.m);
    this.o = new THREE.Object3D(); this.m4 = new THREE.Matrix4(); this.esT = 0; this.selT = 0;
  }
  /* 手 h が、操作盤か手元の箱に向いている（または、手がその面にふれている）か */
  faceAt(h) { return this.faces.some(([m, w, k]) => { const t = this.v.copy(h.tip).applyMatrix4(m); if (!h.flat && Math.abs(t.x) < w + 0.03 && Math.abs(t.y) < k + 0.03 && t.z < 0.035 && t.z > -0.09) return true; const p = this.v.copy(h.org).applyMatrix4(m), d = this.w.copy(h.dir).transformDirection(m); if (p.z < 0 || d.z > -0.05) return false; const s = -p.z / d.z; return Math.abs(p.x + d.x * s) < w && Math.abs(p.y + d.y * s) < k; }); }
  /* いまの状態を言葉にする */
  state(g) {
    const s = g.sim, P = s.plant, L = g.lesson && !g.lesson.L.main, code = s.word('D2'), al = s.on('M90') && ALARM[code];
    const why = P.es || P.cut.X7 ? 31 : P.door > 0.04 ? 32 : !P.curtain ? 33 : !P.zone ? 34 : 0, left = why || (code === 15 && (P.X[8] || P.X[9]) ? 15 : 0), how = why === 33 && P.cut.X6 ? '柱の赤いコネクタを、差し直す' : left ? ALARM[left][2] : '原因は取りのぞけました';
    if (al && !L) { const now = why || code, m = ALARM[now]; return { k: 'bad', head: `異常 ${now}　${m[0]}`, text: now === 21 && P.rb.err ? P.rb.err : m[1], step: left ? 0 : 1, fix: how, code: now }; }      // 別の原因が残っていれば、そちらを先に知らせる
    if (!P.k) return { k: 'bad', head: `安全停止　${ALARM[why || 33][0]}`, text: '動力を切っています', step: why ? 0 : 1, fix: how, code: 0 };
    if (!P.sel && !L) return { k: 'man', head: '手動', text: '白ボタンを押す間、ベルトが動きます' };
    if (L) { const m = g.lesson.state !== 'end' && g.ui.meter, on = m && s.on(m), v = !m ? null : m[0] === 'C' ? [`回数 ${m}`, `${s.word(m)}／${g.ui.cnt ? g.ui.cnt.split('/')[1] : ''}`.replace(/／$/, ''), 1] : m[0] === 'D' ? [`数の箱 ${m}`, String(s.word(m)), 1] : [`${IO[m]} ${m}`, on ? 'ON' : 'OFF', on]; return { k: P.v > 0.01 || on ? 'run' : 'idle', head: `学習 ${g.lesson.L.id}　${g.lesson.L.title}`, text: !s.plc.run ? 'PLC 停止中' : P.v > 0.01 ? 'コンベア 運転中' : 'コンベア 停止中', met: v }; }      // meter：いま見てほしい信号や数を、大きく出す
    if (s.on('M2')) return { k: 'run', head: s.on('Y37') ? '運転中（減速）' : '自動運転中', text: s.on('Y37') ? '近くに人がいます' : '' };
    if (s.on('M1')) return { k: 'warn', head: '起動予告', text: 'まもなく動きます' };
    return { k: 'idle', head: '停止中', text: '緑の起動ボタンで動きます' };
  }
  sync(g, time, glows) {
    const s = g.sim, P = s.plant, Y = s.plc.out, X = P.X; this.lamp.forEach(([i, p, c, n], k) => { this.dots.set(i, Y[n]); if (Y[n]) glows.put(p.x, p.y, p.z, k < 4 ? 0.07 : 0.045, c.r * 0.55, c.g * 0.55, c.b * 0.55); }); this.tower.forEach(([i, n, p, c]) => { this.dots.set(i, Y[n]); if (Y[n]) glows.put(p.x, p.y, p.z, 0.32, c.r * 0.6, c.g * 0.6, c.b * 0.6); });
    for (let i = 0; i < 40; i++) { this.leds.set(this.ledX[i], X[i]); this.leds.set(this.ledY[i], Y[i]); } this.leds.set(this.ledRun, s.plc.run); this.leds.set(this.ledSafe, P.k);
    this.btn.forEach((b, i) => { this.o.position.set(0, 0, -b.press * b.h * 0.62); this.o.rotation.set(0, 0, 0); this.o.scale.setScalar(b.r); this.o.updateMatrix(); this.caps.setMatrixAt(i, this.m4.multiplyMatrices(b.at.matrixWorld, this.o.matrix)); }); this.caps.instanceMatrix.needsUpdate = true;
    this.esT += ((P.es ? 1 : 0) - this.esT) * 0.35; this.es.forEach((e, i) => { this.o.position.set(0, 0, -this.esT * 0.012 * e.s); this.o.rotation.set(0, 0, (e.twist || 0)); this.o.scale.setScalar(e.s); this.o.updateMatrix(); this.esm.setMatrixAt(i, this.m4.multiplyMatrices(e.at.matrixWorld, this.o.matrix)); }); this.esm.instanceMatrix.needsUpdate = true;
    this.selT += ((P.sel ? -0.7 : 0.7) - this.selT) * 0.3; this.sel.rotation.z = this.selT;
    const st = this.st = this.state(g), n = P.n, main = !g.lesson || g.lesson.L.main; this.g = g; this.num = main ? [s.word('D0'), s.word('D1') || 30, n.rejNg + n.rejOk, s.word('D3')] : null;
    this.hmi.want([st.k, st.head, st.text, st.step, st.fix, this.num, st.met, st.k === 'bad' && s.on('Y2') ? 1 : 0].join('|')); this.andon.want([st.k, st.head, st.text, st.step, st.fix, this.num, st.met].join('|'));
  }
  drawHmi(c, w, h) {
    const st = this.st, bg = { bad: '#b3231a', run: '#17814a', idle: '#8a6410', warn: '#b8860b', man: '#3f5a66' }[st.k], T = (t, x, y, s, f, a = 'left', max) => { c.fillStyle = f; c.font = `${s}px ${FONT}`; c.textAlign = a; const m = c.measureText(t).width; if (max && m > max) c.font = `${s * max / m}px ${FONT}`; c.fillText(t, x, y); };
    c.textBaseline = 'middle'; c.fillStyle = '#0f1f1c'; c.fillRect(0, 0, w, h); c.fillStyle = bg; c.fillRect(0, 0, w, 118); T(st.head, 32, 62, 60, '#fff', 'left', w - 64);
    if (st.k === 'bad') { T(st.text, 32, 172, 42, '#ffe9a8', 'left', w - 64); const L = [['1', st.fix, st.step > 0], ['2', '黄色の「リセット」を押す', false], ['3', '緑の「起動」を押す', false]]; L.forEach(([n, t, done], i) => { const y = 272 + i * 112, on = i === st.step; c.fillStyle = on ? '#ffd23d' : done ? '#1c5a3c' : '#1d3430'; rr(c, 28, y - 48, w - 56, 96, 16); c.fill(); T(done ? '✓' : n, 78, y + 2, 54, on ? '#1f2a26' : '#cfe3da', 'center'); T(t, 126, y + 2, 44, on ? '#1f2a26' : '#a9c1b7', 'left', w - 180); }); return; }
    if (st.text) T(st.text, 32, 172, 42, '#cfe3da', 'left', w - 64);
    if (st.met) { const [a, v, on] = st.met; c.fillStyle = '#17322b'; rr(c, 28, 216, w - 56, 352, 18); c.fill(); T(a, 64, 276, 56, '#9fc2b4', 'left', w - 130); T(v, w / 2, 430, 210, on ? '#7dffb4' : '#8fa39b', 'center', w - 130); }
    if (this.num) { const [a, b, d, e] = this.num; c.fillStyle = '#17322b'; rr(c, 28, 216, 560, 352, 18); c.fill(); T('良品', 60, 268, 40, '#9fc2b4'); T(String(a), 470, 408, 200, '#7dffb4', 'right'); T(`目標 ${b}`, 560, 526, 40, '#9fc2b4', 'right'); [['不良', d, '#ff9b8c'], ['手直し', e, '#ffd76a']].forEach(([t, v, f], i) => { c.fillStyle = '#17322b'; rr(c, 612, 216 + i * 182, w - 640, 170, 18); c.fill(); T(t, 640, 262 + i * 182, 38, '#9fc2b4'); T(String(v), w - 56, 336 + i * 182, 92, f, 'right'); }); }
  }
  drawAndon(c, w, h) {
    const st = this.st, f = { bad: '#ff5a48', run: '#4dff9d', idle: '#ffcf4a', warn: '#ffcf4a', man: '#bfe3f2' }[st.k], T = (t, x, y, s, col, a, max) => { c.fillStyle = col; c.font = `${s}px ${FONT}`; c.textAlign = a || 'left'; const m = c.measureText(t).width; if (max && m > max) c.font = `${s * max / m}px ${FONT}`; c.fillText(t, x, y); };
    c.textBaseline = 'middle'; c.fillStyle = '#0a1513'; c.fillRect(0, 0, w, h); c.strokeStyle = f; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); const n = this.num, mw = n ? 660 : w - 80; if (st.met) { const [a, v, on] = st.met; T(st.head, 42, 52, 38, '#9fc2b4', 'left', w - 80); T(a, 42, 190, 88, '#dfeee8', 'left', 600); T(v, w - 44, 188, 210, on ? '#4dff9d' : '#8fa39b', 'right', 470); return; } T(st.head, 42, st.text ? 112 : 156, 104, f, 'left', mw); if (st.text) T(st.k === 'bad' ? (st.step ? '操作盤で、黄色のリセットを押す' : st.fix) : st.text, 42, 226, 56, '#dfeee8', 'left', mw);
    if (n) { c.fillStyle = '#28443d'; c.fillRect(726, 34, 4, h - 68); T('良品', 760, 84, 46, '#9fc2b4'); T(String(n[0]), 1106, 122, 150, '#7dffb4', 'right', 220); T('不良', 760, 236, 46, '#9fc2b4'); T(String(n[2]), 1106, 238, 84, '#ff9b8c', 'right'); }
  }
}
export { NAMES };
