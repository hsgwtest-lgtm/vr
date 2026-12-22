// 小さなベクトル・回転の計算。{x,y,z}・{x,y,z,w} のまま扱う
export const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const Q = (x = 0, y = 0, z = 0, w = 1) => ({ x, y, z, w });
export const put = (o, a) => { o.x = a.x; o.y = a.y; o.z = a.z; if ('w' in o) o.w = a.w; return o; };
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);
export const yawQ = (a) => Q(0, Math.sin(a / 2), 0, Math.cos(a / 2));
export const mul = (a, b) => Q(a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z);
export function rot(q, v) {
  const x = 2 * (q.y * v.z - q.z * v.y), y = 2 * (q.z * v.x - q.x * v.z), z = 2 * (q.x * v.y - q.y * v.x);
  return V(v.x + q.w * x + q.y * z - q.z * y, v.y + q.w * y + q.z * x - q.x * z, v.z + q.w * z + q.x * y - q.y * x);
}
export const inv = (q) => Q(-q.x, -q.y, -q.z, q.w);
export function mix(a, b, t) {            // 回転どうしの間（短いほうへ）
  const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, o = Q(a.x + (b.x * s - a.x) * t, a.y + (b.y * s - a.y) * t, a.z + (b.z * s - a.z) * t, a.w + (b.w * s - a.w) * t);
  const l = Math.hypot(o.x, o.y, o.z, o.w) || 1; o.x /= l; o.y /= l; o.z /= l; o.w /= l; return o;
}
// 回転 q の箱を「いちばん近い面」で寝かせる：[面の回転, 向き, 立っている高さの軸]
const FACE = [
  ['y', Q()], ['y', Q(1, 0, 0, 0)], ['x', Q(0, 0, Math.SQRT1_2, Math.SQRT1_2)], ['x', Q(0, 0, -Math.SQRT1_2, Math.SQRT1_2)],
  ['z', Q(Math.SQRT1_2, 0, 0, Math.SQRT1_2)], ['z', Q(-Math.SQRT1_2, 0, 0, Math.SQRT1_2)],
];
export function flat(q) {
  let best = null;
  for (const [ax, f] of FACE) {           // q ≒ yaw * f となる f を探す
    const r = mul(q, inv(f)), l = Math.hypot(r.y, r.w), a = 2 * Math.atan2(r.y, r.w);
    if (!best || l > best.l) best = { l, f, ax, yaw: Math.atan2(Math.sin(a), Math.cos(a)) };
  }
  return best;
}
// 線分どうしの、いちばん近い距離の2乗
export function seg2(a, b, c, d) {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z, wx = a.x - c.x, wy = a.y - c.y, wz = a.z - c.z;
  const A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, den = A * C - B * B;
  let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0, t = C > 1e-9 ? (B * s + E) / C : 0;
  if (t < 0) { t = 0; s = A > 1e-9 ? clamp(-D / A, 0, 1) : 0; } else if (t > 1) { t = 1; s = A > 1e-9 ? clamp((B - D) / A, 0, 1) : 0; }
  return (wx + s * ux - t * vx) ** 2 + (wy + s * uy - t * vy) ** 2 + (wz + s * uz - t * vz) ** 2;
}
