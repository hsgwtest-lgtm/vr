// 画面と紙に描く物：操縦席の画面、出撃指令書、戦果報告、操作の絵
import * as THREE from 'three';
import { picMat } from './shade.js';
import { LINES } from './lines.js';

export const FONT = '"Zushin Maru","Hiragino Maru Gothic ProN","Noto Sans JP",sans-serif';
const CR = '#fbf3df', INK = '#1a2a33', PANEL = '#10212a', CORAL = '#ee5f35', GOLD = '#ffcb45', TEAL = '#57dcc8', DIM = '#7f969e', SHADE = '#e6d6b4';

/* 絵を描ける板 */
export function screen(pw, ph, w, h, o = {}) {
  const c = document.createElement('canvas'); c.width = pw; c.height = ph; const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picMat(tex, o.transparent ? { transparent: true, depthWrite: false } : {}));
  return { mesh, tex, canvas: c, draw(f) { g.save(); g.textBaseline = 'middle'; f(g, pw, ph); g.restore(); tex.needsUpdate = true; } };
}
/* 「|」で切った語句を、いちばん大きな字で入るように行へ分ける。行の長さはなるべくそろえる */
export function wrap(g, text, cx, cy, maxW, maxH, color, max = 92, align = 'center') {
  const P = text.split('|'), S = 50; g.font = `${S}px ${FONT}`; const W = P.map((p) => g.measureText(p).width / S), n = P.length; let best = null;
  for (let rows = 1; rows <= n; rows++) {
    /* rows 行に分けたとき、いちばん長い行がいちばん短くなる分け方 */
    const f = Array.from({ length: rows + 1 }, () => new Array(n + 1).fill(1e9)), cut = f.map((r) => r.slice()); f[0][0] = 0;
    for (let r = 1; r <= rows; r++) for (let j = r; j <= n; j++) { let s = 0; for (let i = j - 1; i >= r - 1; i--) { s += W[i]; const v = Math.max(f[r - 1][i], s); if (v < f[r][j]) { f[r][j] = v; cut[r][j] = i; } } }
    const size = Math.min(max, maxW / f[rows][n], maxH / (rows * 1.34)); if (!best || size > best.size + 1) { const L = []; let j = n; for (let r = rows; r > 0; r--) { const i = cut[r][j]; L.unshift(P.slice(i, j).join('')); j = i; } best = { size, L }; }
  }
  const s = Math.floor(best.size); g.font = `${s}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; best.L.forEach((l, i) => g.fillText(l, cx, cy + (i - (best.L.length - 1) / 2) * s * 1.34)); return s;
}
const T = (g, s, x, y, size, color, align = 'left', maxW) => { let z = size; g.font = `${z}px ${FONT}`; if (maxW) { const m = g.measureText(s).width; if (m > maxW) { z = z * maxW / m; g.font = `${z}px ${FONT}`; } } g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
export const star = (g, x, y, r, c, line) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 - 1.5708, q = i % 2 ? r * 0.47 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; if (line) { g.strokeStyle = line; g.lineWidth = r * 0.22; g.stroke(); } g.fillStyle = c; g.fill(); };

/* ---- 操作と怪獣の絵（200×200の中に描く）---- */
const dot = (g, x, y, r, c, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry ?? r, 0, 0, 7); g.fill(); }, path = (g, p, c, w) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (w) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); } else { g.closePath(); g.fillStyle = c; g.fill(); } };
const arrow = (g, x, y, a, l, c = CORAL, w = 13) => { g.save(); g.translate(x, y); g.rotate(a); path(g, [[0, 0], [l, 0]], c, w); path(g, [[l - w * 1.5, -w * 1.5], [l + w * 0.2, 0], [l - w * 1.5, w * 1.5]], c, w); g.restore(); };
const eyes = (g, x, y, d, r, mad = 1) => { for (const s of [-1, 1]) { dot(g, x + s * d, y, r, '#fff8d8'); dot(g, x + s * (d - r * 0.18), y + r * 0.12, r * 0.46, INK); if (mad) path(g, [[x + s * (d - r * 1.15), y - r * 0.35], [x + s * (d + r * 1.1), y - r * 1.15]], INK, r * 0.5); } };
/* コントローラー：光らせる所だけ色をつける */
function pad(g, o = {}) {
  g.save(); if (o.right) { g.translate(200, 0); g.scale(-1, 1); } g.lineWidth = 12; g.strokeStyle = '#93a7ad'; g.beginPath(); g.ellipse(100, 62, 60, 40, 0, 0, 7); g.stroke(); box(g, 78, 84, 44, 108, 21, '#b9c8cc'); dot(g, 100, 84, 38, CR);
  box(g, 118, 112, 17, 42, 8, o.grip ? CORAL : '#7c9097'); path(g, [[68, 38], [92, 28]], o.trig ? CORAL : '#7c9097', 22); const [dx, dy] = o.stick || [0, 0]; dot(g, 100, 84, 21, '#9fb2b8'); dot(g, 100 + dx * 13, 84 + dy * 13, 16, o.stick ? CORAL : '#5d737b'); g.restore();
}
function fist(g, x, y, s, c = CR) { g.save(); g.translate(x, y); g.scale(s, s); box(g, -34, -30, 68, 60, 20, INK); box(g, -28, -24, 56, 48, 15, c); for (const i of [-14, 0, 14]) path(g, [[i, -22], [i, 2]], INK, 5); path(g, [[-22, 12], [14, 12]], INK, 5); g.restore(); }
const PICT = {
  walk: (g) => { pad(g, { stick: [0, -1] }); arrow(g, 160, 118, -Math.PI / 2, 62); },
  turn: (g) => { pad(g, { stick: [1, 0] }); arrow(g, 146, 128, 0, 42); },
  punch: (g) => { for (const [y, l] of [[72, 44], [100, 62], [128, 44]]) path(g, [[12 + (62 - l) / 2, y], [12 + l, y]], TEAL, 10); fist(g, 128, 100, 1.5); },
  low: (g) => { arrow(g, 60, 20, 1.15, 74, TEAL); fist(g, 122, 122, 1.3); path(g, [[40, 178], [180, 178]], GOLD, 12); },
  beam: (g) => { g.save(); g.translate(-22, 10); pad(g, { trig: 1 }); g.restore(); path(g, [[116, 34], [190, 12]], TEAL, 14); path(g, [[116, 34], [190, 12]], '#ffffff', 5); },
  charge: (g) => { g.save(); g.translate(-26, 14); pad(g, { trig: 1 }); g.restore(); dot(g, 146, 46, 40, 'rgba(87,220,200,.35)'); dot(g, 146, 46, 27, TEAL); dot(g, 146, 46, 14, '#ffffff'); },
  guard: (g) => { g.strokeStyle = TEAL; g.lineWidth = 11; g.beginPath(); g.arc(100, 122, 92, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); fist(g, 62, 112, 1.12); fist(g, 138, 112, 1.12); },
  just: (g) => { PICT.guard(g); star(g, 100, 34, 28, GOLD, INK); },
  grab: (g) => { g.save(); g.translate(-30, 0); pad(g, { grip: 1 }); g.restore(); g.save(); g.translate(112, 108); g.scale(0.42, 0.42); PICT.crab(g); g.restore(); arrow(g, 178, 58, 2.6, 44); },
  throw: (g) => { g.save(); g.translate(98, 8); g.scale(0.48, 0.48); PICT.crab(g); g.restore(); fist(g, 52, 142, 1.15); g.strokeStyle = CORAL; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.arc(112, 150, 74, Math.PI * 1.22, Math.PI * 1.72); g.stroke(); arrow(g, 158, 92, 0.75, 22); },
  rocket: (g) => { path(g, [[78, 74], [8, 100], [78, 126]], GOLD); path(g, [[78, 86], [38, 100], [78, 114]], CORAL); fist(g, 126, 100, 1.45); },
  slam: (g) => { arrow(g, 100, 12, Math.PI / 2, 40, TEAL); fist(g, 100, 112, 1.35); for (const s of [-1, 1]) { path(g, [[100 + s * 58, 160], [100 + s * 86, 142]], GOLD, 11); path(g, [[100 + s * 62, 178], [100 + s * 94, 178]], GOLD, 11); } },
  crab: (g) => { for (const s of [-1, 1]) { for (const a of [0, 1, 2]) path(g, [[100 + s * 52, 122 + a * 12], [100 + s * 82, 128 + a * 14], [100 + s * 90, 156 + a * 10]], '#b83a1c', 10); path(g, [[100 + s * 50, 104], [100 + s * 78, 78]], '#b83a1c', 14); g.fillStyle = '#e4532c'; g.beginPath(); g.moveTo(100 + s * 78, 62); g.arc(100 + s * 78, 58, s > 0 ? 28 : 20, -1.22, 4.36); g.closePath(); g.fill(); path(g, [[100 + s * 24, 92], [100 + s * 26, 66]], '#b83a1c', 9); } dot(g, 100, 122, 60, '#e4532c', 40); dot(g, 100, 142, 44, '#f6d9b0', 16); eyes(g, 100, 60, 26, 16); },
  bird: (g) => { for (const s of [-1, 1]) { path(g, [[100 + s * 30, 96], [100 + s * 62, 44], [100 + s * 98, 66], [100 + s * 80, 92], [100 + s * 62, 112], [100 + s * 34, 126]], '#2f867f'); path(g, [[100 + s * 62, 50], [100 + s * 96, 67]], GOLD, 5); } dot(g, 100, 106, 42, '#3a9a92', 48); dot(g, 100, 128, 28, '#f4efe2', 30); for (const x of [-12, 0, 12]) path(g, [[100 + x, 64], [100 + x * 1.7, 36 + Math.abs(x) * 0.7]], CORAL, 11); eyes(g, 100, 88, 18, 13); path(g, [[84, 104], [116, 104], [100, 134]], GOLD); },
  dosun: (g) => { for (const s of [-1, 1]) path(g, [[100 + s * 46, 60], [100 + s * 78, 12], [100 + s * 74, 74]], GOLD); dot(g, 100, 84, 66, '#7a4fa0', 52); dot(g, 100, 122, 74, '#7a4fa0', 46); dot(g, 100, 142, 60, '#c8586a', 24); for (const x of [-42, -14, 14, 42]) path(g, [[100 + x - 9, 128], [100 + x + 9, 128], [100 + x, 150]], '#fffaf0'); for (const s of [-1, 1]) dot(g, 100 + s * 18, 104, 6, '#3b2350'); eyes(g, 100, 72, 32, 17); },
  nushi: (g) => { dot(g, 100, 112, 92, '#7d7a6a', 62); path(g, [[14, 92], [60, 56], [140, 56], [186, 92], [150, 76], [50, 76]], '#6b8f4e'); box(g, 44, 14, 16, 46, 3, '#ffffff'); box(g, 44, 28, 16, 12, 0, '#d8372a'); path(g, [[132, 58], [160, 58], [150, 46], [134, 46]], '#a5673f'); path(g, [[146, 46], [146, 14], [166, 34]], '#ffffff'); dot(g, 100, 124, 50, '#2f6f7e', 46); for (const s of [-1, 1]) path(g, [[100 + s * 36, 92], [100 + s * 62, 58], [100 + s * 50, 102]], '#e9dfc0'); path(g, [[82, 130], [118, 130], [100, 164]], '#e2b65a'); eyes(g, 100, 112, 24, 14); path(g, [[0, 174], [30, 164], [60, 174], [90, 164], [120, 174], [150, 164], [200, 174]], TEAL, 9); },
  crystal: (g) => { for (const [x, y, s] of [[100, 100, 1], [50, 128, 0.55], [152, 126, 0.6]]) { path(g, [[x, y - 82 * s], [x + 34 * s, y - 20 * s], [x + 20 * s, y + 62 * s], [x - 20 * s, y + 62 * s], [x - 34 * s, y - 20 * s]], '#6fe6f5'); path(g, [[x, y - 82 * s], [x + 34 * s, y - 20 * s], [x + 4 * s, y - 6 * s]], '#c9fbff'); path(g, [[x - 34 * s, y - 20 * s], [x + 4 * s, y - 6 * s], [x + 20 * s, y + 62 * s], [x - 20 * s, y + 62 * s]], '#3fb9d0'); } },
  core: (g) => { dot(g, 100, 100, 80, '#9a8a62'); dot(g, 100, 100, 60, '#15303a'); dot(g, 100, 100, 44, CORAL); dot(g, 100, 100, 26, GOLD); dot(g, 100, 100, 11, '#ffffff'); },
  clear: (g) => { star(g, 100, 104, 82, GOLD, INK); eyes(g, 100, 98, 18, 9, 0); g.strokeStyle = INK; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(100, 112, 16, 0.3, 2.84); g.stroke(); },
  dawn: (g) => { g.save(); g.beginPath(); g.rect(0, 0, 200, 122); g.clip(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; path(g, [[100 + Math.cos(a) * 62, 122 + Math.sin(a) * 62], [100 + Math.cos(a) * 88, 122 + Math.sin(a) * 88]], GOLD, 10); } dot(g, 100, 122, 48, CORAL); g.restore(); for (const [y, l] of [[134, 170], [154, 120], [174, 70]]) path(g, [[100 - l / 2, y], [100 + l / 2, y]], TEAL, 9); },
  target: (g) => { for (const [r, c] of [[86, CR], [66, CORAL], [46, CR], [24, CORAL]]) dot(g, 100, 100, r, c); g.save(); g.translate(120, 116); g.rotate(-0.6); g.scale(0.9, 0.9); fist(g, 0, 0, 1); g.restore(); },
  all: (g) => { for (const [id, x, y, s] of [['bird', 78, -6, 0.6], ['dosun', 40, 62, 0.66], ['crab', -4, 92, 0.54]]) { g.save(); g.translate(x, y); g.scale(s, s); PICT[id](g); g.restore(); } },
};
export const pict = (g, id, x, y, s) => { if (!PICT[id]) return; g.save(); g.translate(x, y); g.scale(s / 200, s / 200); PICT[id](g); g.restore(); };

/* ---- 操縦席の画面 ---- */
export const missionKey = (S) => [S.mode, S.index, S.score, S.line, S.pict, S.now?.() ?? '', S.of, S.left, S.combo, S.wave].join();
export function drawMission(S) {
  return (g, W, H) => {
    box(g, 0, 0, W, H, 0, PANEL); box(g, 0, 0, W, 62, 0, '#1c3a45'); T(g, S.wave ? `ウェーブ ${S.wave}` : S.stage.name, 22, 33, 32, CR, 'left', 330); T(g, S.score.toLocaleString(), W - 22, 33, 38, GOLD, 'right', 240);
    pict(g, S.pict, 22, 84, 186); wrap(g, LINES[S.line] || '', 428, 176, 384, 196, CR, 46);
    if (S.of) { const n = S.now(), step = Math.min(58, 380 / S.of), x0 = W / 2 - (S.of - 1) * step / 2; for (let i = 0; i < S.of; i++) { dot(g, x0 + i * step, 340, 20, '#2b4a55'); if (i < n) { dot(g, x0 + i * step, 340, 20, TEAL); path(g, [[x0 + i * step - 9, 340], [x0 + i * step - 2, 347], [x0 + i * step + 10, 332]], PANEL, 6); } } return; }
    box(g, 22, 298, 288, 82, 16, '#1c3a45'); T(g, 'のこり', 42, 340, 30, DIM); T(g, `${S.left}`, 288, 340, 54, S.left ? CR : TEAL, 'right'); box(g, 330, 298, 288, 82, 16, S.combo > 1 ? '#5a3a1c' : '#1c3a45'); T(g, 'コンボ', 350, 340, 30, S.combo > 1 ? GOLD : DIM); T(g, S.combo > 1 ? `×${S.combo}` : '－', 596, 340, 54, S.combo > 1 ? GOLD : DIM, 'right');
  };
}

/* ---- 出撃指令書と戦果報告（紙）---- */
export const RULES = ['クリアする', '町の無事 80%以上', '機体 60%以上'];
const paper = (g, W, H, title, right) => { box(g, 0, 0, W, H, 0, CR); g.strokeStyle = SHADE; g.lineWidth = 3; g.strokeRect(20, 108, W - 40, H - 216); box(g, 0, 0, W, 92, 0, CORAL); T(g, title, 40, 50, 52, '#ffffff'); T(g, right, W - 40, 50, 40, '#ffe3cf', 'right'); };
const labels = (g, W, H, L) => { box(g, 0, H - 92, W, 92, 0, INK); L.forEach((t, i) => { if (!t) return; const x = W * (0.18 + i * 0.32), y = H - 44, s = t[0] === '<' ? -1 : t[0] === '>' ? 1 : 0; T(g, s ? t.slice(1) : t, x - s * 18, y, i === 1 ? 46 : 36, i === 1 ? GOLD : CR, 'center', W * 0.29); if (s) path(g, [[x + s * 46, y - 17], [x + s * 74, y], [x + s * 46, y + 17]], GOLD); }); };
const stars3 = (g, x, y, r, n, gap = 2.4) => { for (let i = 0; i < 3; i++) star(g, x + (i - 1) * r * gap, y, r, i < n ? '#ffbe2e' : '#e2d3b2', i < n ? '#8a4a12' : '#cbb88f'); };
const STARS = (S) => Object.values(S.save.stars).reduce((a, b) => a + b, 0);
export function drawMenu(S, L) {
  return (g, W, H) => {
    const st = S.stage, lock = S.locked, best = S.save.best[S.index]; paper(g, W, H, '出撃指令書', `ステージ ${S.index + 1} / ${S.count}`);
    g.save(); g.translate(56, 128); g.rotate(-0.03); box(g, 6, 8, 330, 372, 6, 'rgba(60,40,20,.22)'); box(g, 0, 0, 330, 372, 6, '#ffffff'); box(g, 18, 18, 294, 290, 0, lock ? '#9aa6a6' : '#a9d9d3'); if (lock) T(g, '？', 165, 170, 220, '#ffffff', 'center'); else pict(g, st.foe, 40, 38, 250); T(g, lock ? '？？？' : { target: '訓練用のまと', crab: 'カニ', bird: 'トリ', dosun: 'ドスン', nushi: 'ヌシ', all: '全員' }[st.foe], 165, 340, 38, INK, 'center'); g.restore();
    T(g, st.name, 430, 172, 72, INK, 'left', W - 470); T(g, lock ? '前のステージをクリアすると行ける' : st.sub, 432, 244, 38, '#6b5a48', 'left', W - 470);
    if (st.endless) { T(g, 'いちばん先まで行ったウェーブ', 432, 338, 34, '#6b5a48', 'left', W - 470); T(g, S.save.wave ? `${S.save.wave}` : '－', 432, 410, 78, CORAL); } else RULES.forEach((t, i) => { const y = 318 + i * 54, on = (S.save.got?.[S.index] || 0) & (1 << i); star(g, 454, y, 21, on ? '#ffbe2e' : '#e2d3b2', on ? '#8a4a12' : '#cbb88f'); T(g, t, 490, y + 2, 35, INK); });
    T(g, best ? `最高 ${best.toLocaleString()} 点` : 'まだ記録なし', W - 48, H - 132, 36, best ? CORAL : '#a8977c', 'right'); const sum = STARS(S); star(g, 454, H - 134, 19, '#ffbe2e', '#8a4a12'); T(g, `集めた星 ${sum} / 18`, 488, H - 132, 32, '#6b5a48'); labels(g, W, H, L);
  };
}
export function drawResult(S, L) {
  return (g, W, H) => {
    paper(g, W, H, S.won ? '戦果報告' : S.stage.endless ? '記録' : '戦果報告', S.stage.name);
    if (S.stage.endless) { T(g, 'たどりついたウェーブ', 300, 190, 36, '#6b5a48', 'center'); T(g, `${S.wave}`, 300, 300, 150, CORAL, 'center'); } else { stars3(g, 300, 210, 66, S.stars); T(g, S.won ? ['', 'クリア！', 'すばらしい！', 'かんぺき！'][S.stars] : S.reason, 300, 330, S.won ? 62 : 40, S.won ? CORAL : '#6b5a48', 'center', 500); }
    T(g, S.score.toLocaleString(), 300, 440, 96, INK, 'center', 480); T(g, S.record ? '最高記録！' : `最高 ${(S.save.best[S.index] || 0).toLocaleString()} 点`, 300, 522, 38, S.record ? CORAL : '#a8977c', 'center');
    const R = [['町の無事', `${Math.round(S.city)}%`, S.got & 2], ['機体', `${Math.round(S.hp)}%`, S.got & 4], ['たおした数', `${S.stats.kills}`, 0], ['ジャストガード', `${S.stats.just}`, 0], ['最高コンボ', S.stats.chain > 1 ? `×${S.stats.chain}` : '－', 0]]; R.forEach(([a, b, s], i) => { const y = 158 + i * 80; T(g, a, 640, y, 36, '#6b5a48'); T(g, b, W - 92, y, 54, INK, 'right'); if (s) star(g, W - 54, y - 2, 21, '#ffbe2e', '#8a4a12'); });
    labels(g, W, H, L);
  };
}
