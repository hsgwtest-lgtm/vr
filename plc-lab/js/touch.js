// 指と押しボタン：ねらって押しこんだ物だけを「押した」とみなす。描画は持たない（tools/check.mjs で、何万通りも試す）
//   VRのボタンは、指を止めてくれない。となりへ移る途中でかすめた指や、裏から抜けてきた手まで数えると、押していない物が動いてしまう

/* 指がボタンをどこまで押しこんだか（0〜1）。x, y, z：ボタンから見た指先の位置（z が手前）　t：時刻（秒）　r：ふれたとみなす半径　top：ボタンの頭の高さ
   数えるのは、つぎのどちらか：正面から押しこんだ指／横から来ても、ボタンの上で止まった指（rest 秒）
   steep：動いている指を「正面から」とみなす向き（横への速さに対する、奥への速さ）　s は、その指とボタンの覚え書き。はじめは {} でよい */
export function push(s, x, y, z, t, r, top, steep = 0.5, rest = 0.05) {
  const dt = t - s.t, dx = x - s.x, dy = y - s.y, dz = z - s.z, d = Math.hypot(x, y);
  if (!(dt < 0.15) || Math.hypot(dx, dy, dz) > 0.25) { s.arm = z >= top && d < r + 0.03; s.back = z < top; s.in = false; s.still = s.vx = s.vy = s.vz = 0; } else if (dt > 0) {
    const e = 1 - Math.exp(-dt / 0.035); s.vx += (dx / dt - s.vx) * e; s.vy += (dy / dt - s.vy) * e; s.vz += (dz / dt - s.vz) * e;
    if (z >= top) s.arm = d < r + 0.03; else if (s.z >= top) { const k = (s.z - top) / (s.z - z); s.arm = Math.hypot(s.x + dx * k, s.y + dy * k) < r + 0.02; } else if (d > r + 0.025) s.arm = false;      // 頭の高さを、ボタンの近くで通りぬけたか
    if (z >= top) s.back = false; else if (z < -0.03) { s.back = true; s.arm = s.arm && z > -0.07; }                       // 盤の裏へ回った手は、いちど手前へ出るまで数えない
  }
  s.x = x; s.y = y; s.z = z; s.t = t; if (z > top || z < -0.07 || d > r * (s.in ? 1.35 : 1)) { s.in = false; s.still = 0; return 0; }
  if (!s.in) { const side = Math.hypot(s.vx, s.vy); s.still = side < 0.15 && dt > 0 ? s.still + dt : 0; if (!(s.arm && (side < 0.25 / (1 + steep) || -s.vz > side * steep)) && !(!s.back && s.still > rest)) return 0; s.in = true; }
  return Math.min(1, Math.max(0, (top - z) / (top * 0.62)));
}
/* 手の向く先が、ボタンの面のどこに当たるか。p：手の位置　d：向き（どちらもボタンから見た値）。[中心からのずれ, 手からの距離]。当たらなければ null */
export function aim(p, d, top) { if (p.z < top || d.z > -0.12) return null; const k = (top * 0.5 - p.z) / d.z; return [Math.hypot(p.x + d.x * k, p.y + d.y * k), k]; }
/* 指でふれる半径・押したとみなす深さ。非常停止は背が高く、となりへ行く指がかすめやすいので、もっと正面から（STEEP）か、しっかり止まったとき（REST）だけ */
export const REACH = 1.25, ON = 0.62, OFF = 0.35, STOP = 0.5, STEEP = 1, REST = 0.2;
