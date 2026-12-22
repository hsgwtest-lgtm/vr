// 工場の寸法と配置（メートル）。ラインの計算と3D表示が、どちらもここを見る
//   x：ベルトの流れる向き（右）　y：上　z：手前（お客さんの立つ側）
export const PART = { a: 0.118, h: 0.101, hng: 0.146 };           // ワーク：幅・高さ・蓋が浮いた不良品の高さ
export const PITCH = 0.05;                                       // エンコーダ：1パルスで進む長さ
export const BELT = { x0: -3, len: 4.2, top: 0.86, z: -1.15, w: 0.28, v: 0.3 };
export const S = { feed: 0.22, in: 0.6, insp: 1.6, rej: 2.2, gate: 2.95, eye: 4.05, end: 4.02 };   // ベルトの始まりからの距離
export const sx = (s) => BELT.x0 + s;
// 光電センサの光：番号 → [x, ベルトからの高さ]
export const EYES = { X10: [sx(S.in), 0.05], X11: [sx(S.insp), 0.05], X13: [sx(S.insp), 0.11], X12: [sx(S.eye), 0.05] };
export const REJ = { x: sx(S.rej), back: -1.335, stroke: 0.295, t: 0.28 };    // 排出シリンダ：板の待機位置と前進量
export const RED = { x: sx(S.rej), z: -0.6, w: 0.44, d: 0.36, y: 0.3, h: 0.22 };        // 赤箱（不良品）
export const FIX = { x: 1.75, z: -0.8, w: 0.46, d: 0.34, y: 0.46, h: 0.16 };            // 黄箱（手直し）
export const CART = { x: -3.12, z: -0.42, w: 0.5, d: 0.42, y: 0.72 };                   // 手元のワーク台車
export const TABLE = { x: -1.5, z: -0.52, w: 0.52, d: 0.3, y: 0.74 };                    // 学習で使う作業台（ふだんは無い）
export const PALLET = { x: 2.55, z: -1, top: 0.66, px: 0.17, pz: 0.17, out: 1.55 };
export const ROBOT = { x: 1.72, z: -1.72, k: 1.3 };                                    // k：PLC実験室のロボットに対する大きさ
export const CELL = { x0: -0.05, x1: 3.35, z0: -2.65, z1: -0.3, h: 2.0 };
export const CURTAIN = { x0: 0.3, x1: 2.3, z: -0.3, y0: 0.32, n: 27, dy: 0.06 };         // 安全レーザー（ライトカーテン）
export const DOOR = { x0: 2.4, x1: 3.3, z: -0.3 };
export const WARN = { x0: 0.3, x1: 3.35, z0: -0.3, z1: 0.5 };                            // 床の減速エリア
export const PANEL = { x: -0.12, z: -0.16, ry: 0.2 };
export const DESK = { u: [-0.285, -0.175, -0.065, 0.045], r: 0.03, es: 0.272 };                    // 操作盤のボタンの並び：起動・停止・リセット・白、非常停止
export const BOARD = { x: -4.3, z: 0.78, ry: Math.PI / 2, w: 1.96, h: 1.2, y: 1.42 };      // ラダー盤
export const PEN = { x: 0.62, y: 0.86, z: 0.26, th: 58 * Math.PI / 180, u: [-0.19, -0.105, -0.02, 0.065], r: 0.024, es: 0.175 };      // ラダー盤の手元の箱（同じ並び）
export const CABINET = { x: -4.95, z: -2.45, ry: 0.72 };
export const HALL = { x0: -8.6, x1: 8.6, z0: -6.9, z1: 5.2, h: 5.4 };
// 立つ所：[x, z, 向き]（向き0で奥を向く、正で左）
export const STAND = { start: [-1.25, 0.2, 0], line: [-1.9, -0.3, 0], cart: [-2.5, -0.12, 0], table: [-1.5, 0.02, 0], panel: [-0.22, 0.52, 0], cell: [1.35, 0.95, 0], board: [-3.12, 0.72, Math.PI / 2], cabinet: [-4.1, -1.5, 0.75], back: [0.2, 4.1, 0] };

const wallBox = (b, t = 0.02) => [
  [b.x, b.y - t / 2, b.z, b.w + 2 * t, t, b.d + 2 * t],
  [b.x - b.w / 2 - t / 2, b.y + b.h / 2, b.z, t, b.h, b.d + 2 * t], [b.x + b.w / 2 + t / 2, b.y + b.h / 2, b.z, t, b.h, b.d + 2 * t],
  [b.x, b.y + b.h / 2, b.z - b.d / 2 - t / 2, b.w, b.h, t], [b.x, b.y + b.h / 2, b.z + b.d / 2 + t / 2, b.w, b.h, t],
];
// ぶつかる物：[中心x, y, z, 幅, 高さ, 奥行, 向き]
export const SOLIDS = [
  [BELT.x0 + BELT.len / 2, BELT.top - 0.06, BELT.z, BELT.len + 0.08, 0.12, BELT.w + 0.05],
  ...wallBox(RED), ...wallBox(FIX),
  [CART.x, CART.y - 0.03, CART.z, CART.w, 0.06, CART.d],
  [PANEL.x, 0.5, PANEL.z, 0.72, 1.0, 0.42, PANEL.ry],
  [PALLET.x, 0.3, PALLET.z, 0.74, 0.6, 0.62], [ROBOT.x, 0.42, ROBOT.z, 0.5, 0.84, 0.5], [4.25, 0.55, PALLET.z, 0.95, 1.1, 1.05],
  [CELL.x0, 1, -2.03, 0.04, 2, 1.24], [CELL.x0, 1, -0.6, 0.04, 2, 0.6], [CELL.x0, 1.62, BELT.z, 0.04, 0.76, 0.6],
  [1.65, 1, CELL.z0, 3.4, 2, 0.04], [CELL.x1, 1, -2.1, 0.04, 2, 1.1], [0.12, 1, CELL.z1, 0.34, 2, 0.04],
  [CABINET.x, 1, CABINET.z, 1.2, 2, 0.42, CABINET.ry], [BOARD.x - 0.05, 1.05, BOARD.z, 0.1, 2.1, BOARD.w + 0.1], [BOARD.x + 0.2, 0.74, BOARD.z, 0.34, 0.06, BOARD.w],
  [-0.6, 0.45, -4.75, 9, 0.9, 0.5],
];
