// プレハブの部屋。写真にある設備と、外の景色
import * as THREE from 'three';
import { Kit } from './kit.js';
const WALL = '#c3c2ad', SEAM = '#97978a', ALU = '#c3c8c6', CEIL = '#eceeea', FLOOR = '#8a9093', WHITE = '#f0f1ee', DARK = '#33393b';
const lam = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
export const mats = { solid: lam(), shell: lam({ shadowSide: THREE.DoubleSide }), glass: new THREE.MeshBasicMaterial({ color: '#cfe6ea', transparent: true, opacity: 0.12, depthWrite: false }) };
// 壁ごとに組を分け、画面版で外から見るときは手前の壁の物をかくす
export function buildRoom(R) {
  const root = new THREE.Group(), W = R.w / 100, D = R.d / 100, H = R.h / 100, shell = new Kit(), g = { win: new Kit(), door: new Kit(), ac: new Kit(), fan: new Kit(), top: new Kit() };
  const wall = (len, hole, turn) => { const s = new THREE.Shape([[0, 0], [len, 0], [len, H], [0, H]].map((p) => new THREE.Vector2(...p))); if (hole) { const [a, b, c, d] = hole; s.holes.push(new THREE.Path([[a, b], [a, d], [c, d], [c, b]].map((p) => new THREE.Vector2(...p)))); } return turn(new THREE.ShapeGeometry(s)); };
  const wx = R.win.gap / 100, ww = R.win.w / 100, wy = R.win.sill / 100, wh = R.win.h / 100, dg = R.door.gap / 100, dw = R.door.w / 100, dh = R.door.h / 100, dx = W - dg - dw;
  shell.add(wall(W, [wx, wy, wx + ww, wy + wh], (q) => q), WALL).add(wall(W, [dg, 0.02, dg + dw, dh], (q) => q.rotateY(Math.PI).translate(W, 0, D)), WALL).add(wall(D, 0, (q) => q.rotateY(Math.PI / 2).translate(0, 0, D)), WALL).add(wall(D, 0, (q) => q.rotateY(-Math.PI / 2).translate(W, 0, 0)), WALL);
  shell.add(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(W / 2, 0, D / 2), FLOOR).add(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2).translate(W / 2, H, D / 2), CEIL);
  const sm = shell.mesh(mats.shell); root.add(sm);
  /* パネルの継ぎ目とボルト */
  const seam = (k, x, z, side) => { const v = side === 'x'; for (const o of [-0.022, 0.022]) k.box(v ? 0.004 : 0.006, H, v ? 0.006 : 0.004, x + (v ? o : 0), 0, z + (v ? 0 : o), SEAM); for (const y of [0.12, H - 0.15]) k.cyl(0.014, 0.014, 0.012, x, y, z, ALU, 8, v ? 'z' : 'x'); };
  if (W - wx - ww > 0.3) seam(g.win, wx + ww + 0.12, 0, 'x'); if (dx > 0.3) seam(g.door, dx - 0.12, D, 'x'); seam(g.ac, 0, D - 1.06, 'z'); seam(g.fan, W, 1.0, 'z');
  /* 腰窓とブラインド */
  { const k = g.win, f = 0.04; for (const x of [wx + f / 2, wx + ww - f / 2, wx + ww / 2]) k.box(f, wh, 0.07, x, wy, -0.02, ALU); for (const y of [wy, wy + wh - f]) k.box(ww, f, 0.08, wx + ww / 2, y, -0.015, ALU); k.box(ww - 0.02, 0.035, 0.05, wx + ww / 2, wy + wh - 0.02, 0.035, WHITE); const n = Math.round(wh / 0.028); for (let i = 1; i < n; i++) k.box(ww - 0.04, 0.0015, 0.026, wx + ww / 2, wy + (i * wh) / n - 0.01, 0.035, '#dfe2e0', 0.35); for (const x of [0.2, 0.8]) k.box(0.003, wh, 0.003, wx + ww * x, wy, 0.05, WHITE); }
  /* 引き違いドア：上がガラス。片方だけ動く */
  const leafW = dw / 2 + 0.02, mid = dh - R.door.glass / 100 - 0.037, doorG = new THREE.Group(), leaves = [];
  { const k = g.door, f = 0.04; for (const x of [dx + f / 2, dx + dw - f / 2]) k.box(f, dh, 0.11, x, 0, D + 0.03, ALU); k.box(dw, f, 0.11, dx + dw / 2, dh - f, D + 0.03, ALU); k.box(dw, 0.022, 0.12, dx + dw / 2, 0, D + 0.03, ALU);
    for (const i of [0, 1]) { const q = new Kit(), h = dh - 0.06, p = 0.045; for (const x of [-1, 1]) q.box(p, h, 0.028, x * (leafW - p) / 2, 0, 0, '#d3d7d5'); for (const y of [0, mid - 0.03, h - p]) q.box(leafW, p, 0.028, 0, y, 0, '#d3d7d5'); q.box(leafW - p, mid - p, 0.012, 0, p, 0, '#aeb3b0'); q.box(0.018, 0.12, 0.034, (i ? 1 : -1) * (leafW / 2 - 0.022), mid + 0.02, 0, DARK); const m = q.mesh(mats.solid), gl = new THREE.Mesh(new THREE.PlaneGeometry(leafW - p * 2, h - mid - p), mats.glass); gl.position.set(0, (h + mid) / 2, 0); m.add(gl); m.position.set(dx + (i ? dw - leafW / 2 - 0.02 : leafW / 2 + 0.02), 0.022, D + (i ? 0.018 : 0.052)); m.userData.x0 = m.position.x; doorG.add(m); leaves.push(m); } }
  /* エアコン側 */
  { const k = g.ac, z = 0.67, y = Math.min(1.99, H - 0.36); k.box(0.2, 0.28, 0.8, 0.105, y, z, WHITE); k.box(0.012, 0.05, 0.74, 0.2, y + 0.012, z, '#d5d9d8'); k.box(0.022, 0.012, 0.76, 0.2, y + 0.07, z, '#c4c9c8'); k.cyl(0.004, 0.004, 0.42, 0.012, y - 0.42, 0.33, WHITE, 6); k.box(0.02, 0.05, 0.03, 0.014, y - 0.46, 0.33, WHITE); }
  /* 換気扇側：換気扇・ブレーカー・スイッチ・コンセント */
  { const k = g.fan; k.box(0.05, 0.2, 0.2, W - 0.025, H - 0.3, 0.45, WHITE); k.box(0.012, 0.012, 0.15, W - 0.055, H - 0.28, 0.45, '#c9cdca'); k.box(0.05, 0.15, 0.19, W - 0.025, H - 0.3, D - 0.155, WHITE); for (const o of [-0.045, 0, 0.045]) k.box(0.012, 0.035, 0.018, W - 0.054, H - 0.24, D - 0.155 + o, DARK); k.box(0.02, 0.07, 0.045, W - 0.01, 1.26, D - 0.12, WHITE); k.box(0.012, 0.12, 0.07, W - 0.006, 0.2, 0.125, WHITE); for (const y of [0.235, 0.285]) for (const o of [-0.008, 0.008]) k.box(0.004, 0.014, 0.003, W - 0.013, y, 0.125 + o, DARK); }
  /* 天井の蛍光灯2台 */
  const glow = new Kit(); for (const x of [0.42, W - 0.42]) { g.top.box(0.26, 0.03, 1.28, x, H - 0.031, D / 2, '#dfe2df'); for (const o of [-0.06, 0.06]) glow.cyl(0.016, 0.016, 1.18, x + o, H - 0.05, D / 2, '#ffffff', 8, 'z'); }
  const groups = {}; for (const n in g) { const m = g[n].mesh(mats.solid); const G = groups[n] = new THREE.Group(); G.add(m); root.add(G); } groups.door.add(doorG); const gl = new THREE.Mesh(glow.geo(), new THREE.MeshBasicMaterial({ color: '#fbfff8' })); groups.top.add(gl); const wg = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), mats.glass); wg.position.set(wx + ww / 2, wy + wh / 2, -0.02); groups.win.add(wg);
  root.userData = { groups, leaves, slide: leafW - 0.08, open: 0, shell: sm, size: [W, H, D] }; return root;
}
export function slideDoor(root, dt, want) { const u = root.userData, v = u.open; if (v === want) return false; u.open = want > v ? Math.min(want, v + dt * 1.6) : Math.max(want, v - dt * 1.6); const e = u.open * u.open * (3 - 2 * u.open); u.leaves[1].position.x = u.leaves[1].userData.x0 - e * u.slide; return true; }
export function outside(R) {
  const k = new Kit(), W = R.w / 100, D = R.d / 100, y = -0.22; k.box(26, 0.02, 14, 1, y - 0.02, 4, '#b4b8b4'); k.box(60, 0.02, 7, 1, y - 0.015, D + 12, '#6d7274'); k.box(60, 0.02, 24, 1, y - 0.03, D + 26, '#8a7a64'); k.box(60, 0.02, 40, 1, y - 0.03, -20, '#8e8b76');
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 260; i++) { const x = r() * 20 - 8, z = D + 0.4 + r() * 7, a = 0.03 + r() * 0.06; k.box(a, 0.02, a, x, y, z, r() > 0.5 ? '#c9cdc9' : '#969b98', 0, r() * 3); }
  const house = (x, z, w, d, h, c, t) => { k.box(w, h, d, x, y, z, c); k.add(new THREE.CylinderGeometry(0.01, 1, 1, 4).rotateY(Math.PI / 4).scale(w * 0.78, 1.5, d * 0.78).translate(x, y + h + 0.75, z), t); for (const o of [-0.28, 0.28]) k.box(w * 0.2, 0.9, d + 0.05, x + o * w, y + 1.2, z, '#5f7480'); };
  house(-8, D + 20, 8, 6, 5, '#d7cdb8', '#6b6660'); house(3, D + 21, 7, 6, 4.4, '#c9a873', '#7c7f82'); house(13, D + 20, 8, 7, 5.4, '#e0e1dc', '#565f66'); house(8, -8, 7, 6, 5, '#d9d4c5', '#6d5f56'); house(-5, -9, 8, 6, 5, '#e2ded0', '#5f666a');
  k.cyl(0.16, 0.12, 9, -3.2, y, D + 8, '#9a9b96'); k.box(1.6, 0.1, 0.1, -3.2, 7.6, D + 8, '#7c7f7c'); for (const h of [7.7, 6.9]) k.box(50, 0.02, 0.02, 0, h, D + 8, '#33393b'); const car = (x, z, c) => { k.box(3.4, 0.7, 1.5, x, y + 0.25, z, c); k.box(2.3, 0.6, 1.35, x - 0.2, y + 0.95, z, '#3e4a50'); k.box(2.2, 0.06, 1.35, x - 0.2, y + 1.55, z, c); for (const a of [-1.1, 1.1]) k.cyl(0.3, 0.3, 1.55, x + a, y + 0.3, z, DARK, 12, 'z'); }; car(5, D + 10.8, '#e9ebea'); car(-6.5, D + 13, '#7d97ad');
  const m = new THREE.Mesh(k.geo(), new THREE.MeshLambertMaterial({ vertexColors: true })); m.matrixAutoUpdate = false; return m;
}
