// 工場の建物と、まわりの物。動かないので1つにまとめる（k＝部品、g＝光る面）
import { C, FONT, rr } from './kit.js';
import { HALL, CELL, WARN, CURTAIN, BELT, PALLET } from './layout.js';

const { x0, x1, z0, z1, h: H } = HALL, W = x1 - x0, D = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
const paint = (t, fg = 'rgba(242,239,226,.95)') => (g, w, h) => { g.fillStyle = fg; g.font = `${h * 0.86}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h * 0.54); };

export function hall(k, g, s) {
  /* ---- 床の線 ---- */
  const ln = (w, d, x, z, hex = C.line, ry = 0) => k.box(w, 0.004, d, x, 0.003, z, hex, { c: 0, m: 'satin', ry });
  ln(W, 0.08, mx, 1.28); ln(W, 0.08, mx, 2.86);
  for (const x of [-6, -0.4, 5.2]) k.label(1.9, 0.5, x, 0.0075, 2.08, paint('安全通路'), { rx: -Math.PI / 2, dpm: 200, decal: 1, key: 'aisle' });
  for (const x of [-3.2, 2.4]) { ln(0.7, 0.1, x - 0.06, 2.08); for (const q of [-1, 1]) ln(0.38, 0.1, x + 0.2, 2.08 + q * 0.11, C.line, q * 0.7); }
  ln(0.08, D * 0.42, -5.35, -3.7); ln(0.08, D * 0.42, 5.2, -3.7); ln(10.6, 0.08, -0.08, -3.25);
  /* 減速エリアの枠と、柵まわりの虎模様 */
  const { x0: a, x1: b, z1: q } = WARN; ln(b - a, 0.06, (a + b) / 2, q, C.yellow); for (const x of [a, b]) ln(0.06, q - CELL.z1, x, (q + CELL.z1) / 2, C.yellow);
  for (let i = 0; i < 27; i++) ln(0.112, 0.1, a + 0.06 + i * 0.113, CELL.z1 + 0.1, i % 2 ? C.black : C.yellow);
  k.label(1.0, 0.2, (a + b) / 2, 0.0075, 0.34, paint('減速エリア', '#f6c61d'), { rx: -Math.PI / 2, dpm: 300, decal: 1 });
  /* ---- 壁 ---- */
  const wall = (w, x, z, ry) => { s.push(x, 0, z, 0, ry); for (let i = 0; i < 6; i++) { const u = (i + 0.5) * w / 6 - w / 2; s.box(w / 6, H - 1.12, 0.1, u, (H + 1.12) / 2, -0.05, C.wall, { c: 0, m: 'matte' }); s.box(w / 6, 1.12, 0.112, u, 0.56, -0.044, C.mint, { c: 0, m: 'matte' }); } s.box(w, 0.045, 0.024, 0, 1.13, 0.012, '#5c7d6e', { c: 0 }); s.box(w, 0.13, 0.03, 0, 0.065, 0.015, '#3e5249', { c: 0 }); s.pop(); };
  wall(W, mx, z0, 0); wall(W, mx, z1, Math.PI); wall(D, x0, mz, Math.PI / 2); wall(D, x1, mz, -Math.PI / 2);
  /* 高い窓：明るい空 */
  const win = (x, z, ry) => { s.push(x, 3.85, z, 0, ry); g.push(x, 3.85, z, 0, ry); g.box(2.3, 0.5, 0.01, 0, 0.26, 0.02, '#bfe2f2', { c: 0 }); g.box(2.3, 0.52, 0.01, 0, -0.25, 0.02, '#eef8f4', { c: 0 }); for (const y of [-0.53, 0.53]) s.box(2.42, 0.06, 0.08, 0, y, 0.04, C.alu, { m: 'metal' }); for (const u of [-1.17, -0.39, 0.39, 1.17]) s.box(0.05, 1.08, 0.06, u, 0, 0.04, C.alu, { m: 'metal' }); s.pop(); g.pop(); };
  for (const x of [-6.4, -3.2, 0, 3.2, 6.4]) { win(x, z0, 0); win(x, z1, Math.PI); } for (const z of [-4.6, -0.9, 2.8]) win(x0, z, Math.PI / 2); win(x1, 2.8, -Math.PI / 2);
  /* ---- 柱・梁・屋根・照明 ---- */
  s.box(W, 0.05, D, mx, H + 0.02, mz, '#c3cbc6', { c: 0, m: 'matte' });
  const col = (x, z) => { const cc = '#a9bdb2'; s.box(0.24, H, 0.03, x, H / 2, z - 0.12, cc, { c: 0 }); s.box(0.24, H, 0.03, x, H / 2, z + 0.12, cc, { c: 0 }); s.box(0.03, H, 0.22, x, H / 2, z, cc, { c: 0 }); for (let i = 0; i < 6; i++) s.box(0.27, 0.12, 0.29, x, 0.12 + i * 0.12, z, i % 2 ? C.black : C.yellow, { c: 0 }); };
  for (const x of [-8.3, -4.2, 4.2, 8.3]) { col(x, z0 + 0.2); col(x, z1 - 0.2); s.box(0.16, 0.3, D, x, H - 0.17, mz, '#a9bdb2', { c: 0 }); for (let i = 0; i < 6; i++) s.box(0.05, 0.05, 2.1, x, H - 0.55, z0 + 1 + i * 2, '#a9bdb2', { c: 0, rx: i % 2 ? 0.28 : -0.28 }); s.box(0.1, 0.07, D, x, H - 0.86, mz, '#a9bdb2', { c: 0 }); }
  for (const x of [-6.8, -3.4, 0, 3.4, 6.8]) for (const z of [-5.2, -2.6, 0, 2.6]) { s.box(2.56, 0.06, 0.24, x, H - 0.3, z, '#eef0ea', { c: 0.01 }); g.box(2.48, 0.02, 0.17, x, H - 0.34, z, '#fffdf2', { c: 0 }); for (const q of [-0.9, 0.9]) s.cyl(0.006, 0.3, x + q, H - 0.13, z, C.graph, { seg: 5, c: 0 }); }
  /* 天井クレーン */
  for (const q of [-1, 1]) s.box(0.18, 0.24, D, q * 8.05, 4.28, mz, '#8fa39a', { c: 0.01 });
  s.box(16, 0.42, 0.24, 0, 4.36, -3.75, C.yellow, { m: 'paint', c: 0.02 }); for (const q of [-1, 1]) s.box(0.3, 0.26, 0.9, q * 7.95, 4.3, -3.75, C.graph); for (const x of [-4, 4]) s.label(1.1, 0.3, x, 4.36, -3.628, '2.8 t', { dpm: 160, bg: 'none', under: C.yellow });
  s.push(3.1, 0, -3.75); s.box(0.7, 0.26, 0.5, 0, 4.02, 0, C.blue, { m: 'paint' }); s.cyl(0.11, 0.5, 0, 3.86, 0, C.graph, { ax: 'x' }); for (const q of [-0.06, 0.06]) s.cyl(0.008, 1.05, q, 3.3, 0, C.steel, { seg: 6, c: 0, m: 'metal' }); s.box(0.2, 0.2, 0.12, 0, 2.75, 0, C.yellow, { m: 'paint' }); s.pipe([[0, 2.64, 0], [0, 2.55, 0], [0.07, 2.47, 0], [0, 2.4, 0], [-0.07, 2.46, 0]], 0.022, C.graph); s.pop();
  /* ケーブルラックと配管（奥の壁） */
  for (const z of [0.12, 0.36]) s.box(W - 0.6, 0.05, 0.02, mx, 2.95, z0 + z, C.steel, { m: 'metal', c: 0 }); for (let i = 0; i < 40; i++) s.box(0.025, 0.018, 0.24, x0 + 0.5 + i * 0.42, 2.94, z0 + 0.24, C.steel, { m: 'metal', c: 0 });
  [['#2b3436', 0.17], ['#3a5fa8', 0.22], ['#2b3436', 0.265], ['#8d9793', 0.31]].forEach(([c, z]) => s.cyl(0.016, W - 0.8, mx, 2.965, z0 + z, c, { ax: 'x', seg: 6, c: 0 }));
  for (const [y, c, r] of [[3.13, '#4f8fc4', 0.035], [3.23, C.steel, 0.028]]) s.cyl(r, W - 0.4, mx, y, z0 + 0.12, c, { ax: 'x', seg: 8, c: 0 });
  /* ---- 奥の壁：安全第一・5S・時計・消火器 ---- */
  k.push(-0.6, 2.42, z0 + 0.02); k.box(3.1, 0.66, 0.04, 0, 0, 0, '#cfcab8'); k.label(3.0, 0.56, 0, 0, 0.022, (x, w, h) => {
    x.fillStyle = '#fbfaf3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1e8a55'; x.lineWidth = h * 0.05; x.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9); x.fillStyle = C.ink; x.font = `${h * 0.66}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('安 全', w * 0.24, h * 0.53); x.fillText('第 一', w * 0.76, h * 0.53); x.fillStyle = '#1e8a55'; const u = h * 0.23; x.fillRect(w / 2 - u / 2, h / 2 - u * 1.5, u, u * 3); x.fillRect(w / 2 - u * 1.5, h / 2 - u / 2, u * 3, u);
  }, { dpm: 220, under: '#fbfaf3' }); k.pop();
  const five = (x, w, h) => { x.fillStyle = '#fffdf4'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d5fbf'; x.fillRect(0, 0, w, h * 0.24); x.fillStyle = '#fff'; x.font = `${h * 0.17}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('５Ｓ', w / 2, h * 0.125); x.fillStyle = C.ink; x.font = `${h * 0.105}px ${FONT}`; ['整理', '整頓', '清掃', '清潔', 'しつけ'].forEach((t, i) => x.fillText(t, w / 2, h * (0.33 + i * 0.135))); };
  k.label(0.8, 1.1, 2.0, 2.2, z0 + 0.02, five, { dpm: 230, under: '#fffdf4', key: '5s' }); k.label(1.0, 0.7, -4.9, 2.1, z0 + 0.02, (x, w, h) => { x.fillStyle = '#f6c61d'; x.fillRect(0, 0, w, h); x.fillStyle = C.ink; x.font = `${h * 0.3}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('指差呼称', w / 2, h * 0.33); x.font = `${h * 0.17}px ${FONT}`; x.fillText('スイッチ よし', w / 2, h * 0.72); }, { dpm: 230, under: '#f6c61d', key: 'yubi' });
  k.push(5.4, 0, z0 + 0.22); k.cyl(0.085, 0.46, 0, 0.27, 0, C.red, { seg: 16, c: 0.03, m: 'paint' }); k.cyl(0.03, 0.06, 0, 0.53, 0, C.black, { seg: 10 }); k.box(0.1, 0.02, 0.03, 0.03, 0.57, 0, C.black); k.pipe([[0.03, 0.54, 0], [0.12, 0.46, 0.02], [0.1, 0.24, 0.05]], 0.011, C.black); k.pop();
  /* ---- 奥の棚と箱 ---- */
  const rack = (x, z, ry, n) => { k.push(x, 0, z, 0, ry); for (const u of [-1.2, 0, 1.2]) for (const v of [-0.38, 0.38]) k.box(0.07, 2.5, 0.07, u, 1.25, v, '#2f6fb0', { c: 0.006, m: 'paint' }); for (let i = 0; i < 3; i++) { k.box(2.5, 0.07, 0.82, 0, 0.3 + i * 0.86, 0, C.orange, { c: 0.01, m: 'paint' }); for (let j = 0; j < 5; j++) if ((i * 5 + j + n) % 6 !== 3) { const h = 0.3 + ((i + j + n) % 3) * 0.12, c = [C.blue, '#b98e5c', C.beige, '#b98e5c', C.green, '#c7a06d'][(i * 3 + j + n) % 6]; k.box(0.42, h, 0.6, -0.98 + j * 0.49, 0.335 + i * 0.86 + h / 2, 0, c, { c: 0.02, m: 'matte' }); if (c[1] === 'b' || c === '#c7a06d') k.box(0.08, h + 0.004, 0.604, -0.98 + j * 0.49, 0.335 + i * 0.86 + h / 2, 0, '#d9c39a', { c: 0, m: 'matte' }); } } k.pop(); };
  rack(x0 + 0.6, -4.9, Math.PI / 2, 0); rack(x0 + 0.6, -2.2, Math.PI / 2, 2); rack(-6.4, z1 - 0.6, Math.PI, 1);
  /* 右の壁：搬入口のシャッター */
  k.push(x1 - 0.03, 0, -2.4, 0, -Math.PI / 2); for (let i = 0; i < 20; i++) k.box(3.2, 0.158, 0.06, 0, 0.08 + i * 0.16, 0.02, i % 2 ? '#c2c9c4' : '#b4bcb7', { c: 0.012 }); k.box(3.5, 0.34, 0.34, 0, 3.32, 0.1, C.graph); for (const x of [-1.68, 1.68]) k.box(0.14, 3.3, 0.16, x, 1.65, 0.06, C.yellow, { m: 'paint' }); k.label(0.9, 0.28, 0, 2.2, 0.054, '搬入口', { dpm: 260, screws: 1, under: '#b4bcb7' }); k.pop();
  const pallets = (x, z, ry, n) => { k.push(x, 0, z, 0, ry); for (let i = 0; i < n; i++) { for (const q of [-0.4, 0, 0.4]) k.box(1.1, 0.022, 0.18, 0, 0.125 + i * 0.14, q, C.wood, { c: 0, m: 'matte' }); for (const q of [-0.48, 0, 0.48]) k.box(0.1, 0.09, 1.0, q, 0.065 + i * 0.14, 0, '#a87d4b', { c: 0, m: 'matte' }); } k.pop(); };
  pallets(7.4, -5.6, 0.1, 7); pallets(6.1, -5.8, -0.05, 4); pallets(7.3, 0.6, 0.04, 1);
  k.push(7.3, 0.14, 0.6, 0, 0.04); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let n = 0; n < 3; n++) if (!(i && j && n === 2)) { k.box(0.5, 0.34, 0.44, -0.26 + i * 0.52, 0.17 + n * 0.345, -0.23 + j * 0.46, n % 2 ? '#c29a63' : '#b98e5c', { c: 0.012, m: 'matte' }); k.box(0.07, 0.342, 0.442, -0.26 + i * 0.52, 0.17 + n * 0.345, -0.23 + j * 0.46, '#d9c39a', { c: 0, m: 'matte' }); } k.pop();
  /* ドラム缶 */
  for (const [x, z, c] of [[-7.7, 0.3, C.blue], [-7.05, 0.05, '#7d8a86'], [-7.45, 0.92, C.blue]]) { k.cyl(0.29, 0.88, x, 0.45, z, c, { seg: 20, c: 0.02, m: 'paint' }); for (const y of [0.28, 0.6]) k.cyl(0.3, 0.03, x, y, z, c, { seg: 20, c: 0.006, m: 'paint' }); }
  /* フォークリフト（とまっている） */
  k.push(6.6, 0, 3.6, 0, 2.7); k.box(0.95, 0.5, 1.5, 0, 0.5, 0.1, C.orange, { m: 'paint', c: 0.05 }); k.box(0.9, 0.62, 0.5, 0, 0.75, 0.75, C.graph, { c: 0.08 }); k.box(0.46, 0.12, 0.44, 0, 0.86, 0.22, C.black, { c: 0.04 }); k.box(0.46, 0.46, 0.1, 0, 1.12, 0.46, C.black, { c: 0.04 }); for (const x of [-0.42, 0.42]) { k.box(0.06, 1.2, 0.06, x, 1.4, 0.86, C.graph); k.box(0.06, 1.35, 0.06, x, 1.3, -0.42, C.graph, { rx: -0.12 }); k.box(0.09, 2.2, 0.12, x * 0.72, 1.15, -0.82, C.graph); k.box(0.12, 0.05, 1.05, x * 0.55, 0.12, -1.4, C.steel, { m: 'metal' }); for (const z of [-0.45, 0.62]) k.cyl(z < 0 ? 0.27 : 0.22, 0.2, x * 1.05, z < 0 ? 0.27 : 0.22, z, C.black, { ax: 'x', seg: 18, m: 'rubber' }); } k.box(0.95, 0.05, 1.45, 0, 2.02, 0.2, C.graph); k.box(0.7, 0.08, 0.06, 0, 1.6, -0.82, C.graph); k.box(0.75, 0.4, 0.05, 0, 0.35, -0.9, C.graph); k.pipe([[0, 0.98, -0.12], [0, 1.1, -0.2]], 0.02, C.black); k.cyl(0.15, 0.025, 0, 1.12, -0.2, C.black, { rx: 0.7, seg: 16 }); k.pop();
  /* 手前の壁：ロッカーと掲示板 */
  s.push(1.6, 0, z1 - 0.28, 0, Math.PI); for (let i = 0; i < 6; i++) { s.box(0.42, 1.8, 0.48, -1.1 + i * 0.44, 0.94, 0, C.beige, { c: 0.01 }); s.box(0.38, 1.7, 0.012, -1.1 + i * 0.44, 0.94, 0.244, C.beige2, { c: 0.003 }); s.box(0.03, 0.1, 0.02, -0.96 + i * 0.44, 1.0, 0.256, C.graph); for (let j = 0; j < 3; j++) s.box(0.2, 0.012, 0.004, -1.1 + i * 0.44, 1.62 - j * 0.035, 0.252, C.graph, { c: 0 }); } s.pop();
  s.push(-1.8, 1.65, z1 - 0.03, 0, Math.PI); s.box(2.4, 1.3, 0.05, 0, 0, 0, C.wood); s.box(2.28, 1.18, 0.02, 0, 0, 0.022, '#3f7a63', { m: 'matte' }); s.label(0.62, 0.86, -0.72, 0, 0.034, five, { dpm: 230, under: '#fffdf4', key: '5s' }); s.label(0.7, 0.5, 0.1, 0.18, 0.034, '通路に物を\n置かない', { dpm: 200, line: '#8d8a7d' }); s.label(0.7, 0.42, 0.78, -0.2, 0.034, '指差呼称', { dpm: 200, bg: '#f6c61d' }); s.pop();
}

/* 奥で動いている、もう1本のライン（動かない部分） */
export function backline(k) {
  const z = -4.75; k.box(9, 0.1, 0.46, -0.6, 0.84, z, C.alu, { m: 'metal' }); k.box(8.9, 0.02, 0.38, -0.6, 0.895, z, C.belt, { m: 'rubber', c: 0 }); for (let i = 0; i < 6; i++) for (const q of [-0.18, 0.18]) k.box(0.05, 0.82, 0.05, -4.7 + i * 1.64, 0.42, z + q, C.alu, { m: 'metal' });
  const mach = (x) => { k.push(x, 0, z - 0.95); k.box(1.5, 1.9, 1.1, 0, 0.98, 0, C.white, { c: 0.03, m: 'paint' }); k.box(1.52, 0.1, 1.12, 0, 1.62, 0, C.green, { c: 0.01, m: 'paint' }); k.box(0.8, 0.7, 0.02, -0.18, 1.1, 0.552, C.dark, { m: 'paint' }); k.box(0.3, 0.42, 0.03, 0.52, 1.2, 0.555, C.graph); k.box(0.22, 0.15, 0.01, 0.52, 1.3, 0.572, '#2f7d8f', { c: 0 }); k.pop(); };
  mach(-3.6); mach(2.1); for (const x of [-1.9, 0.6]) { k.box(0.4, 0.34, 0.4, x, 0.17, z - 0.85, C.dark); }
  for (const x of [-5.3, -2.6, 0.1, 2.8, 4.1]) { k.box(0.05, 1.3, 0.05, x, 0.65, z + 0.78, C.yellow, { m: 'paint' }); } for (const y of [0.12, 0.68, 1.26]) k.box(9.4, 0.035, 0.03, -0.6, y, z + 0.78, C.yellow, { m: 'paint' });
}
