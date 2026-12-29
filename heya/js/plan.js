// 配置の計算（描画なし・単位はcm）。x：エアコン壁→換気扇壁　z：腰窓壁→ドア壁　r：度
export const ROOM = {
  w: 307, d: 223, h: 235,                                   // 実測
  door: { gap: 27, w: 170, h: 190, glass: 105 },                     // gap：換気扇側の壁からドアまで（写真から推定）／glass：ドアの上端から、ドアの窓の下端まで（実測）
  win: { gap: 5, w: 180, h: 105, sill: 90 },                // gap：エアコン側の壁から腰窓まで／sill：床から窓の下端（幅・高さもふくめ、すべて写真から推定）
};
// 部屋の数値のうち、画面で直せるもの：[名前, 読む, 書く, 最小, 最大, 実測か]
export const DIMS = [
  ['部屋の幅', (R) => R.w, (R, v) => { R.w = v; }, 200, 600, 1],
  ['部屋の奥行', (R) => R.d, (R, v) => { R.d = v; }, 150, 600, 1],
  ['天井の高さ', (R) => R.h, (R, v) => { R.h = v; }, 200, 300, 1],
  ['ドアの脇（換気扇側）', (R) => R.door.gap, (R, v) => { R.door.gap = v; }, 0, 300, 0],
  ['腰窓の脇（エアコン側）', (R) => R.win.gap, (R, v) => { R.win.gap = v; }, 0, 300, 0],
  ['床から腰窓の下', (R) => R.win.sill, (R, v) => { R.win.sill = v; }, 20, 130, 0],
  ['腰窓の幅', (R) => R.win.w, (R, v) => { R.win.w = v; }, 60, 300, 0],
  ['腰窓の高さ', (R) => R.win.h, (R, v) => { R.win.h = v; }, 40, 150, 0],
];
export function fitRoom(R) {                                // 開口部が壁からはみ出さないようにする
  R.win.w = Math.min(R.win.w, R.w); R.door.gap = clamp(R.door.gap, 0, R.w - R.door.w); R.win.gap = clamp(R.win.gap, 0, R.w - R.win.w); R.win.sill = clamp(R.win.sill, 20, R.h - R.win.h - 5); return R;
}
// [名前, 幅, 奥行, 高さ, しるし]　table：下にいすが入る　seat：机の下に入る　top：上に置ける物
export const CAT = {
  desk: { n: '机', s: [120, 60, 72], table: 1 }, long: { n: '長机', s: [180, 45, 70], table: 1 },
  meet: { n: '会議机', s: [150, 75, 72], table: 1 }, round: { n: '丸机', s: [80, 80, 72], table: 1, round: 1 },
  office: { n: '事務いす', s: [58, 58, 88], seat: 1 }, chair: { n: 'いす', s: [45, 50, 78], seat: 1 },
  sofa: { n: 'ソファ', s: [130, 75, 76] }, counter: { n: 'カウンター', s: [120, 45, 95] },
  shelf: { n: '棚', s: [80, 35, 180] }, cabinet: { n: '書庫', s: [88, 40, 110] },
  wagon: { n: 'ワゴン', s: [40, 55, 60], under: 1 }, fridge: { n: '冷蔵庫', s: [48, 50, 86] },
  copier: { n: '複合機', s: [60, 66, 115] }, monitor: { n: 'モニター', s: [54, 20, 45], top: 1 },
  box: { n: '箱', s: [50, 40, 40] }, man: { n: '人', s: [50, 35, 170] },
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b < a ? a : b, v));
const rad = Math.PI / 180;
export function ext(q) { const c = Math.abs(Math.cos(q.r * rad)), s = Math.abs(Math.sin(q.r * rad)); return { x: (q.w * c + q.d * s) / 2, z: (q.w * s + q.d * c) / 2 }; }
const box = (q) => { const e = ext(q); return { x0: q.x - e.x, x1: q.x + e.x, z0: q.z - e.z, z1: q.z + e.z }; };
const inside = (q, x, z) => { const c = Math.cos(q.r * rad), s = Math.sin(q.r * rad), a = x - q.x, b = z - q.z; return Math.abs(a * c - b * s) <= q.w / 2 && Math.abs(a * s + b * c) <= q.d / 2; };
// 床からの高さ。モニターなどは、中心の下にある家具の天板に載る
export function lift(q, items) { if (!CAT[q.k].top) return 0; let y = 0; for (const o of items) if (o !== q && !CAT[o.k].top && !CAT[o.k].seat && o.k !== 'man' && inside(o, q.x, q.z)) y = Math.max(y, o.h); return y; }

// 天板に載っている物。家具を動かす・回すときに、いっしょに運ぶ
export const riders = (q, items) => (CAT[q.k].top ? [] : items.filter((o) => CAT[o.k].top && inside(q, o.x, o.z) && lift(o, items) === q.h).map((o) => { const c = Math.cos(q.r * rad), s = Math.sin(q.r * rad), a = o.x - q.x, b = o.z - q.z; return { o, a: a * c - b * s, b: a * s + b * c, r: o.r - q.r }; }));
export const carry = (q, rs) => { const c = Math.cos(q.r * rad), s = Math.sin(q.r * rad), n = (v) => Math.round(v * 10) / 10; for (const { o, a, b, r } of rs) { o.x = n(q.x + a * c + b * s); o.z = n(q.z - a * s + b * c); o.r = (q.r + r + 720) % 360; } };

const near = (v, t, m) => Math.abs(v - t) <= m;
// 壁と、となりの家具にぴたっと寄せ、部屋の中に収める
export function settle(q, items, R, snap = 6) {
  const e = ext(q), sq = Math.abs(q.r % 90) < 0.01, top = CAT[q.k].top;
  if (snap && sq) {
    let bx = snap + 0.01, bz = snap + 0.01, nx = q.x, nz = q.z; const tx = (t) => { const d = Math.abs(q.x - t); if (d < bx) { bx = d; nx = t; } }, tz = (t) => { const d = Math.abs(q.z - t); if (d < bz) { bz = d; nz = t; } };
    tx(e.x); tx(R.w - e.x); tz(e.z); tz(R.d - e.z);
    if (!top) for (const o of items) {
      if (o === q || CAT[o.k].top || Math.abs(o.r % 90) > 0.01) continue; const b = box(o);
      if (q.z + e.z > b.z0 - 4 && q.z - e.z < b.z1 + 4) { tx(b.x0 - e.x); tx(b.x1 + e.x); if (near(q.z + e.z, b.z0, 6) || near(q.z - e.z, b.z1, 6)) { tx(b.x0 + e.x); tx(b.x1 - e.x); } }
      if (q.x + e.x > b.x0 - 4 && q.x - e.x < b.x1 + 4) { tz(b.z0 - e.z); tz(b.z1 + e.z); if (near(q.x + e.x, b.x0, 6) || near(q.x - e.x, b.x1, 6)) { tz(b.z0 + e.z); tz(b.z1 - e.z); } }
    }
    q.x = nx; q.z = nz;
  }
  q.x = e.x * 2 > R.w ? R.w / 2 : clamp(q.x, e.x, R.w - e.x); q.z = e.z * 2 > R.d ? R.d / 2 : clamp(q.z, e.z, R.d - e.z); q.x = Math.round(q.x * 10) / 10; q.z = Math.round(q.z * 10) / 10; return q;
}
function sat(a, b) {                                        // 回した四角どうしの重なり（1cm未満はくっつきとみなす）
  const ax = (q) => { const c = Math.cos(q.r * rad), s = Math.sin(q.r * rad); return [[c, -s, q.w / 2], [s, c, q.d / 2]]; }, A = ax(a), B = ax(b), dx = b.x - a.x, dz = b.z - a.z;
  for (const [x, z] of [...A, ...B]) { const r = (S) => S.reduce((n, [u, v, l]) => n + Math.abs(u * x + v * z) * l, 0); if (Math.abs(dx * x + dz * z) > r(A) + r(B) - 1) return false; } return true;
}
export function hits(q, items) {
  const Q = CAT[q.k], y = lift(q, items); return items.filter((o) => {
    if (o === q) return false; const O = CAT[o.k], v = lift(o, items); if (y + q.h <= v + 1 || v + o.h <= y + 1) return false;
    if ((Q.seat && O.table) || (O.seat && Q.table)) return false;                     // いすは机の下にしまえる
    if ((Q.under && O.table && q.h <= o.h - 4) || (O.under && Q.table && o.h <= q.h - 4)) return false;
    if (CAT[q.k].top !== O.top && (Q.top ? inside(o, q.x, q.z) && y >= o.h : O.top && inside(q, o.x, o.z) && v >= q.h)) return false;
    return sat(q, o);
  });
}
// 上下左右のすき間。いちばん近い壁か家具まで
export function gaps(q, items, R) {
  const b = box(q), y = lift(q, items), out = [{ s: 'x-', v: b.x0 }, { s: 'x+', v: R.w - b.x1 }, { s: 'z-', v: b.z0 }, { s: 'z+', v: R.d - b.z1 }].map((g) => ({ ...g, x: q.x, z: q.z, wall: 1 }));
  for (const o of items) {
    if (o === q) continue; const c = box(o), v = lift(o, items); if (y + q.h <= v || v + o.h <= y) continue;
    const zo = [Math.max(b.z0, c.z0), Math.min(b.z1, c.z1)], xo = [Math.max(b.x0, c.x0), Math.min(b.x1, c.x1)];
    const put = (i, val, x, z) => { if (val >= -1 && val < out[i].v) Object.assign(out[i], { v: Math.max(0, val), x, z, wall: 0 }); };
    if (zo[1] - zo[0] > 1) { const m = (zo[0] + zo[1]) / 2; put(0, b.x0 - c.x1, q.x, m); put(1, c.x0 - b.x1, q.x, m); }
    if (xo[1] - xo[0] > 1) { const m = (xo[0] + xo[1]) / 2; put(2, b.z0 - c.z1, m, q.z); put(3, c.z0 - b.z1, m, q.z); }
  }
  for (const g of out) { g.v = Math.round(Math.max(0, g.v)); if (g.s === 'x-') g.a = b.x0; else if (g.s === 'x+') g.a = b.x1; else if (g.s === 'z-') g.a = b.z0; else g.a = b.z1; } return out;
}
// 注意すること（短い文で返す）
export function notes(q, items, R) {
  const o = [], b = box(q), y = lift(q, items), h = hits(q, items); if (h.length) o.push(`${CAT[h[0].k].n}と重なっています`);
  if (y + q.h > R.h) o.push(`天井より${Math.round(y + q.h - R.h)}cm高い`);
  const dx1 = R.w - R.door.gap, dx0 = dx1 - R.door.w; if (q.k !== 'man' && Math.min(b.x1, dx1) - Math.max(b.x0, dx0) > 2 && R.d - b.z1 < 60) o.push('ドアの前をふさぎます');
  const w = Math.min(b.x1, R.win.gap + R.win.w) - Math.max(b.x0, R.win.gap); if (q.k !== 'man' && b.z0 < 15 && w > 2 && y + q.h > R.win.sill + 1) o.push(`腰窓に${Math.round(y + q.h - R.win.sill)}cmかかります`);
  if (b.x0 < 22 && b.z0 < 108 && b.z1 > 26 && y + q.h > 199) o.push('エアコンに当たります'); return o;
}
let id = 1;
export const make = (k, x, z, r = 0, s = CAT[k].s) => ({ id: id++, k, w: s[0], d: s[1], h: s[2], x, z, r });
// 空いている所をさがして置く
export function place(k, items, R, px, pz) {
  const q = make(k, px, pz); let best = null; for (let x = 5; x < R.w; x += 14) for (let z = 5; z < R.d; z += 14) for (const r of [0, 90]) { const t = settle({ ...q, x, z, r }, items, R, 0); if (hits(t, items).length || notes(t, items, R).length) continue; const c = Math.hypot(t.x - px, t.z - pz) + (r ? 8 : 0); if (!best || c < best.c) best = { c, x: t.x, z: t.z, r: t.r }; }
  if (CAT[k].top) { const t = items.find((o) => CAT[o.k].table && !items.some((p) => CAT[p.k].top && inside(o, p.x, p.z))); if (t) best = { x: t.x, z: t.z, r: t.r }; }
  if (best) Object.assign(q, { x: best.x, z: best.z, r: best.r }); return settle(q, items, R);
}
export function resize(q, a, v, items, R) {                 // 壁に付いていた辺は、付けたまま大きさを変える
  const g = gaps(q, items, R), e = ext(q); q[a] = clamp(Math.round(v), 5, 300); if (CAT[q.k].round) { if (a === 'w') q.d = q.w; if (a === 'd') q.w = q.d; }
  const n = ext(q), at = (i) => g[i].v < 1; if (at(0) !== at(1)) q.x += (at(0) ? 1 : -1) * (n.x - e.x); if (at(2) !== at(3)) q.z += (at(2) ? 1 : -1) * (n.z - e.z); return settle(q, items, R, 0);
}
/* 保存と共有 */
export const pack = (items) => items.map((q) => [q.k, q.w, q.d, q.h, q.x, q.z, q.r]);
export const unpack = (a) => (Array.isArray(a) ? a : []).slice(0, 60).filter((q) => Array.isArray(q) && Object.hasOwn(CAT, q[0]) && q.slice(1, 7).length === 6 && q.slice(1, 7).every(Number.isFinite)).map((q) => make(q[0], q[4], q[5], q[6], [1, 2, 3].map((i) => clamp(q[i], 5, 300))));
export const packRoom = (R) => DIMS.map((d) => d[1](R));
export function unpackRoom(a) { const R = structuredClone(ROOM); if (Array.isArray(a)) DIMS.forEach((d, i) => { if (Number.isFinite(a[i])) d[2](R, clamp(a[i], d[3], d[4])); }); return fitRoom(R); }
export const encode = (R, items) => btoa(JSON.stringify([packRoom(R), pack(items)])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const decode = (s) => { const [r, i] = JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))); return { room: unpackRoom(r), items: unpack(i) }; };
export const sample = () => [make('desk', 95, 30, 0), make('office', 95, 75, 180), make('monitor', 95, 18, 0), make('shelf', 289.5, 45, 270), make('cabinet', 20, 170, 90)];
