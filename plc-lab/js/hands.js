// 手：つかむ・押す・指さす・歩く。コントローラー、素手、画面のタップ（flat.js）が、同じ手として働く
import * as THREE from 'three';
import { Kit, C } from './kit.js';
import { CELL, DOOR, HALL, SOLIDS, PANEL } from './layout.js';
import { sfx } from './sound.js';
import { push, aim, REACH, ON, OFF, STOP, STEEP, REST } from './touch.js';

const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), clamp = THREE.MathUtils.clamp;
/* ---- 作業手袋。指の曲がりは毎回計算する ---- */
const FX = [-0.032, -0.011, 0.01, 0.03];
class Glove {
  constructor(mat, side) {
    this.side = side; const seg = [], add = (b, f) => { const k = new Kit(); f(k); seg.push([b, k.geo()]); }, W = '#f4f0e4', G = '#2f9e6b', s = side;
    add(-1, (k) => { k.box(0.086, 0.034, 0.088, 0, 0, 0, W, { m: 'matte', c: 0.01 }); k.box(0.07, 0.008, 0.06, 0, -0.018, -0.006, G, { m: 'rubber', c: 0.002 }); k.box(0.082, 0.05, 0.04, 0, 0, 0.058, G, { m: 'matte', c: 0.01 }); k.box(0.086, 0.054, 0.012, 0, 0, 0.076, W, { m: 'matte', c: 0.004 }); if (s < 0) { k.box(0.036, 0.012, 0.036, 0, 0.03, 0.062, C.dark, { m: 'paint', c: 0.004 }); k.label(0.03, 0.014, 0, 0.0366, 0.062, 'メニュー', { rx: -Math.PI / 2, dpm: 2200, bg: '#0f63c9', fg: '#fff', under: C.dark }); } });
    FX.forEach((x, i) => { const l = i === 3 ? 0.032 : 0.038; add(i * 2, (k) => k.box(0.0185, 0.021, l + 0.008, x * s, 0, -0.044 - l / 2, W, { m: 'matte', c: 0.005 })); add(i * 2 + 1, (k) => { k.box(0.0175, 0.019, l, x * s, 0, -0.044 - l * 1.5, W, { m: 'matte', c: 0.006 }); k.box(0.014, 0.004, l * 0.7, x * s, -0.0095, -0.044 - l * 1.55, G, { m: 'rubber', c: 0.001 }); }); });
    add(8, (k) => { k.push(-s * 0.05, -0.004, -0.004, 0, s * 0.62); k.box(0.022, 0.023, 0.046, 0, 0, -0.012, W, { m: 'matte', c: 0.006 }); k.pop(); }); add(9, (k) => { k.push(-s * 0.05, -0.004, -0.004, 0, s * 0.62); k.box(0.0205, 0.021, 0.036, 0, 0, -0.05, W, { m: 'matte', c: 0.006 }); k.pop(); });
    const n = seg.reduce((a, [, g]) => a + g.attributes.position.count, 0), g = this.g = new THREE.BufferGeometry(), cat = (k, A, d, nm) => { const o = new A(n * d); let i = 0; for (const [, q] of seg) { o.set(q.attributes[k].array, i); i += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(o, d, nm)); return o; };
    this.p0 = cat('position', Float32Array, 3).slice(); this.n0 = cat('normal', Float32Array, 3).slice(); cat('tint', Uint8Array, 4, true); cat('aux', Uint8Array, 4, true); cat('uvl', Int16Array, 2, true); this.bone = new Int8Array(n); let i = 0; for (const [b, q] of seg) { this.bone.fill(b, i, i += q.attributes.position.count); }
    this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; this.root = new THREE.Group(); this.m.rotation.z = -s * 1.15; this.root.add(this.m); this.curl = [0.2, 0.2, 0.2, 0.2, 0.2]; this.last = -1; this.bend(this.curl);
  }
  bend(c) {
    const P = this.g.attributes.position.array, N = this.g.attributes.normal.array, p0 = this.p0, n0 = this.n0, B = this.bone, s = this.side, M = [];
    for (let f = 0; f < 5; f++) { const a = -c[f] * (f === 4 ? 0.5 : 1.35), b = -c[f] * (f === 4 ? 0.7 : 1.55); M[f] = [Math.cos(a), Math.sin(a), Math.cos(a + b), Math.sin(a + b), a, b]; }
    for (let i = 0; i < B.length; i++) {
      const b = B[i], k = i * 3; if (b < 0) { continue; } const f = b >> 1, m = M[f], l = f === 3 ? 0.032 : f === 4 ? 0.034 : 0.038, z1 = f === 4 ? 0.0 : -0.044; let y = p0[k + 1], z = p0[k + 2] - z1, ny = n0[k + 1], nz = n0[k + 2], oy = 0, oz = z1;
      if (b & 1) { z += l; const c2 = m[2], s2 = m[3]; const yy = y * c2 - z * s2, zz = y * s2 + z * c2; y = yy + l * m[1]; z = zz - l * m[0]; const a = ny * c2 - nz * s2; nz = ny * s2 + nz * c2; ny = a; } else { const yy = y * m[0] - z * m[1], zz = y * m[1] + z * m[0]; y = yy; z = zz; const a = ny * m[0] - nz * m[1]; nz = ny * m[1] + nz * m[0]; ny = a; }
      P[k] = p0[k] + (f === 4 ? s * c[4] * 0.014 : 0); P[k + 1] = y + oy; P[k + 2] = z + oz; N[k] = n0[k]; N[k + 1] = ny; N[k + 2] = nz;
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
  pose(name, dt) { const T = { open: [0.16, 0.12, 0.14, 0.2, 0.2], point: [0.02, 0.92, 0.95, 0.95, 0.8], grab: [0.5, 0.5, 0.52, 0.55, 0.45], fist: [0.92, 0.95, 0.95, 0.95, 0.85] }[name], e = 1 - Math.exp(-dt * 22); let d = 0; for (let i = 0; i < 5; i++) { const v = (T[i] - this.curl[i]) * e; this.curl[i] += v; d += Math.abs(v); } if (d > 0.002) this.bend(this.curl); }
  /* 素手：本人の指の曲がりを写す */
  follow(T) { let d = 0; for (let i = 0; i < 5; i++) { const v = T[i] - this.curl[i]; this.curl[i] = T[i]; d += Math.abs(v); } if (d > 0.004) this.bend(this.curl); }
}
const FINGER = ['index', 'middle', 'ring', 'pinky'].map((n) => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'tip'].map((p) => `${n}-finger-${p}`)); FINGER.push(['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'].map((p) => 'thumb-' + p));

/* 立てない所：[x0, x1, z0, z1] */
const BLOCK = SOLIDS.filter((b) => b[1] - b[4] / 2 < 1).map(([x, , z, w, , d, ry]) => { const c = Math.abs(Math.cos(ry || 0)), s = Math.abs(Math.sin(ry || 0)), a = (w * c + d * s) / 2, b = (w * s + d * c) / 2; return [x - a, x + a, z - b, z + b]; });
export const canStand = (x, z, r = 0.16) => x > HALL.x0 + 0.5 && x < HALL.x1 - 0.5 && z > HALL.z0 + 0.6 && z < HALL.z1 - 0.7 && !BLOCK.some(([a, b, c, d]) => x > a - r && x < b + r && z > c - r && z < d + r);

/* 間に物がなく、まっすぐ見通せるか。操作盤などの向こうにあるワークは、つかめない */
const WALLS = [...SOLIDS, [PANEL.x - 0.1 * Math.sin(PANEL.ry), 1.2, PANEL.z - 0.1 * Math.cos(PANEL.ry), 0.74, 0.46, 0.2, PANEL.ry]].map(([x, y, z, w, h, d, ry = 0]) => [x, y, z, w / 2, h / 2, d / 2, Math.cos(ry), Math.sin(ry)]);
export function clear(a, b) {
  const far = Math.max(0, 1 - 0.09 / Math.max(0.09, a.distanceTo(b)));
  for (const [x, y, z, w, h, d, c, s] of WALLS) {
    const ax = a.x - x, az = a.z - z, bx = b.x - x, bz = b.z - z, o = [ax * c - az * s, a.y - y, ax * s + az * c], e = [bx * c - bz * s, b.y - y, bx * s + bz * c], hf = [w, h, d]; let t0 = 0, t1 = far;
    for (let i = 0; i < 3 && t0 <= t1; i++) { const v = e[i] - o[i]; if (Math.abs(v) < 1e-9) { if (Math.abs(o[i]) > hf[i]) t1 = -1; } else { let p = (-hf[i] - o[i]) / v, q = (hf[i] - o[i]) / v; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); } }
    if (t0 <= t1 && t1 > 0) return false;
  } return true;
}

export class Hands {
  constructor(app) {
    this.app = app; const { renderer, scene, rig, mat, shadow } = app; this.list = [0, 1].map((i) => {
      const h = { i, side: 1, on: false, bare: false, src: null, palm: V(), tip: V(), pin: V(), curl: [0, 0, 0, 0, 0], dir: V().set(0, 0, -1), quat: new THREE.Quaternion(), org: V(), el: V(), last: V(), vel: V(), down: false, n: 0, hold: null, hover: null, far: null, hist: [], offP: V(), offQ: new THREE.Quaternion(), rest: null, x0: false, aim: false, glove: null, pressB: null, uiT: 0 };
      h.pulse = (s, ms) => { const a = h.src?.gamepad?.hapticActuators?.[0]; if (a?.pulse) a.pulse(Math.min(1, s), ms)?.catch?.(() => {}); }; h.aimS = renderer.xr.getController(i); h.gripS = renderer.xr.getControllerGrip(i); h.handS = renderer.xr.getHand(i); rig.add(h.aimS, h.gripS, h.handS);
      h.gl = [new Glove(mat, -1), new Glove(mat, 1)]; for (const g of h.gl) { g.root.visible = false; scene.add(g.root); shadow.add(g.root); }
      h.aimS.addEventListener('connected', (e) => { h.src = e.data; h.bare = !!e.data.hand; h.side = e.data.handedness === 'left' ? -1 : 1; h.n = 0; h.down = false; h.on = e.data.targetRayMode === 'tracked-pointer'; }); h.aimS.addEventListener('disconnected', () => { this.drop(h); h.src = null; h.on = false; h.down = false; h.n = 0; h.aim = false; });
      const dn = () => { h.n++; h.down = true; }, upf = () => { h.n = Math.max(0, h.n - 1); if (!h.n) h.down = false; }; h.aimS.addEventListener('selectstart', dn); h.aimS.addEventListener('selectend', upf); h.aimS.addEventListener('squeezestart', dn); h.aimS.addEventListener('squeezeend', upf); return h;
    });
    this.v = V(); this.w = V(); this.j4 = [V(), V(), V(), V()]; this.q = new THREE.Quaternion(); this.m = new THREE.Matrix4(); this.head = app.head; this.arc = null; this.land = null; this.allT = 0; this.vb = {}; this.o3 = V(); this.d3 = V(); this.keep = null; this.raw = [0, 0, 0, 0];
  }
  reset() { for (const h of this.list) { this.drop(h); h.down = false; h.n = 0; h.aim = false; } }
  /* いまの手の位置を読む */
  track(h, dt) {
    if (h.flat) return; if (!h.src || !h.on) { h.on = !!h.src && h.src.targetRayMode === 'tracked-pointer' && h.aimS.visible; if (!h.on) return; }
    h.aimS.updateWorldMatrix(true, false); h.gripS.updateWorldMatrix(true, false); h.org.setFromMatrixPosition(h.aimS.matrixWorld); h.quat.setFromRotationMatrix(this.m.extractRotation(h.aimS.matrixWorld)); h.dir.set(0, 0, -1).applyQuaternion(h.quat); const J = h.bare && h.handS.joints;
    if (J && J['index-finger-tip'] && J['middle-finger-metacarpal']) {
      const at = (n, o) => J[n].getWorldPosition(o), [a, b, c, d] = this.j4; J['middle-finger-metacarpal'].getWorldQuaternion(h.quat); at('index-finger-tip', h.tip); at('thumb-tip', h.pin).add(h.tip).multiplyScalar(0.5); at('middle-finger-metacarpal', a); at('middle-finger-phalanx-proximal', h.palm).addScaledVector(b.copy(h.palm).sub(a).normalize(), -0.044);
      FINGER.forEach((n, i) => { at(n[0], a); at(n[1], b); at(n[2], c); at(n[3], d); d.sub(c).normalize(); b.sub(a).normalize(); h.curl[i] = clamp(Math.acos(clamp(b.dot(d), -1, 1)) / (i === 4 ? 1.2 : 2.9), 0, 1); });
    } else { h.palm.setFromMatrixPosition(h.gripS.matrixWorld); h.tip.copy(h.palm).addScaledVector(h.dir, 0.124).addScaledVector(this.v.set(-0.03 * h.side * Math.cos(1.15), 0.03 * Math.sin(1.15), 0).applyQuaternion(h.quat), 1); }
    this.v.set(h.side * 0.19, -0.28, 0.05).applyAxisAngle(UP, this.app.yaw()).add(this.head).sub(h.palm).normalize(); h.el.copy(h.palm).addScaledVector(this.v, 0.33);
  }
  /* ================= つかめる物 ================= */
  things(h) {
    const a = this.app, P = a.game.sim.plant, L = [], add = (kind, p, r, far, o) => L.push({ kind, p, r, far, ...o });
    for (const w of P.parts) if (['belt', 'free', 'pal', 'slide'].includes(w.where) || (w.where === 'grip' && !P.k) || (w.where === 'hand' && !h.hold && P.hands[1 - h.i].hold === w)) add('part', w.p, 0.07, 1.7, { w });
    const bv = a.boardV, b = a.game.board; b.blocks.forEach((B, i) => { if (!bv.blocks[i].held) add('block', bv.g.localToWorld(V().copy(bv.blocks[i].p)), 0.075, 2.6, { i }); }); add('lever', bv.lever.localToWorld(V().set(0, 0.26, 0)), 0.08, 2.6, {});
    if (!a.game.glass && !a.guide.sHeld) add('glass', a.guide.spec.position, 0.075, 2.2, {}); if (a.game.glass && a.xr()) add('off', V().copy(this.head).addScaledVector(a.look, 0.06), 0.06, 0, {});
    for (const n in a.line.plugs) { const q = a.line.plugs[n]; if (!q.held) add('plug', V().copy(q.m.position).setZ(q.m.position.z + 0.04), 0.045, 1.4, { q }); } if (P.tape.X10) add('paper', a.line.paper.position, 0.07, 1.6, {});
    const c = Math.cos(P.door), s = Math.sin(P.door), hd = a.line.dw - 0.1; add('door', V().set(DOOR.x1 - 0.02 - c * hd + s * 0.07, 1.11, CELL.z1 + s * hd + c * 0.07), 0.12, 1.8, {}); if (P.es) a.desk.es.forEach((e) => add('es', e.at.localToWorld(V().set(0, 0, e.h * 0.6)), 0.05, 1.6, { e })); add('sel', a.desk.sel.localToWorld(V().set(0, 0, 0.03)), 0.035, 0.9, {});
    return L;
  }
  find(h) {
    const L = this.things(h), g = h.bare ? this.v.copy(h.pin) : this.v.copy(h.palm).addScaledVector(h.dir, 0.06); let best = null, s = 1e9; const reach = h.flat ? 4.6 : 1;
    if (!h.flat) for (const t of L) { const d = g.distanceTo(t.p) - t.r; if (d < 0.05 && d < s) { s = d; best = t; } } if (best) { best.near = true; return best; }
    const face = this.app.desk.faceAt(h); for (const t of L) { if (!t.far || (face && t.kind !== 'es' && t.kind !== 'sel')) continue; const q = this.w.copy(t.p).sub(h.org), z = q.dot(h.dir), max = h.flat ? reach : t.far; if (z < 0.05 || z > max) continue; const off = q.addScaledVector(h.dir, -z).length(), lim = t.r * (h.flat ? 1.25 : 0.95) + z * (h.flat ? 0.012 : 0.02); if (off < lim && z + off * 4 < s && (t.kind !== 'part' || clear(h.org, t.p))) { s = z + off * 4; best = t; } }
    return best;
  }
  take(h, t) {
    const a = this.app, g = a.game, P = g.sim.plant; h.hold = t; h.hist.length = 0; h.t0 = a.time; h.rest = null; h.pulse(0.5, 30);
    const snapTo = (p, q, rest) => { h.offQ.copy(h.quat).invert(); h.offP.copy(p).sub(h.palm).applyQuaternion(h.offQ); h.offQ.multiply(q); h.rest = t.near ? null : rest; };
    switch (t.kind) {
      case 'part': if (!P.grab(t.w, h.i)) { h.hold = null; return; } snapTo(t.w.p, this.q.copy(t.w.q), V().set(0, -0.015, -0.115)); sfx.grab(t.w.p); break;
      case 'block': { const q = a.boardV.blocks[t.i]; g.board.pull(t.i); q.held = h; sfx.plug(t.p); a.boardV.g.getWorldQuaternion(this.q).multiply(q.q); snapTo(t.p, this.q, V().set(0, 0.0, -0.12)); break; }
      case 'glass': a.guide.sHeld = h; snapTo(t.p, a.guide.spec.quaternion, V().set(0, 0, -0.09)); sfx.grab(t.p); break; case 'off': g.glass = false; a.guide.sHeld = h; h.hold = { kind: 'glass', p: t.p }; h.offP.set(0, 0, -0.08); h.offQ.identity(); sfx.grab(t.p); break;
      case 'lever': if (g.board.mode !== 'build') { h.hold = null; sfx.no(); a.boardV.note('レバーには、かぎがかかっています', '学習で、回路を書き込むときに使います', 4, 0.9); break; } h.y0 = h.palm.y; h.l0 = a.boardV.la; a.boardV.grip = h; a.boardV.pull = null; break; case 'door': h.d0 = P.door; h.a0 = this.doorA(h); break; case 'plug': t.q.held = h; snapTo(t.q.m.position, t.q.m.quaternion, V().set(0, 0, -0.08)); break;
      case 'paper': P.tape.X10 = 0; a.line.paperHeld = h; snapTo(a.line.paper.position, a.line.paper.quaternion, V().set(0, 0, -0.1)); sfx.grab(t.p); break; case 'es': h.r0 = this.roll(h); break; case 'sel': P.sel = P.sel ? 0 : 1; sfx.relay(t.p); h.pulse(0.6, 30); h.hold = null; break;
    }
  }
  roll(h) { const x = this.v.set(1, 0, 0).applyQuaternion(h.quat); return Math.atan2(x.y, Math.hypot(x.x, x.z)); }
  doorA(h) { return Math.atan2(h.palm.z + h.dir.z * 0.06 - CELL.z1, DOOR.x1 - 0.02 - h.palm.x - h.dir.x * 0.06); }
  /* 持っている間 */
  carry(h, dt) {
    const t = h.hold, a = this.app, g = a.game, P = g.sim.plant; if (h.rest) h.offP.lerp(h.rest, 1 - Math.exp(-dt * 13)); const p = this.w.copy(h.offP).applyQuaternion(h.quat).add(h.palm), q = this.q.copy(h.quat).multiply(h.offQ); if (h.flat && h.at) p.copy(h.at);
    switch (t.kind) {
      case 'part': { const w = t.w; if (P.hands[h.i].hold !== w) { h.hold = null; return; } if (h.flat) { const y = h.fq || 0; q.set(0, Math.sin(y / 2), 0, Math.cos(y / 2)); p.lerpVectors(this.v.set(w.p.x, w.p.y, w.p.z), p, 1 - Math.exp(-dt * 18)); } w.p.x = p.x; w.p.y = p.y; w.p.z = p.z; w.q.x = q.x; w.q.y = q.y; w.q.z = q.z; w.q.w = q.w; break; }
      case 'block': { const B = a.boardV.blocks[t.i], G = a.boardV.g; if (B.held !== h) { h.hold = null; return; } B.p.copy(G.worldToLocal(p)); B.q.copy(G.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(h.flat ? G.getWorldQuaternion(q) : q); const s = this.socket(h, t.i); if (s !== h.sock) { h.sock = s; if (s >= 0) h.pulse(0.2, 14); } break; }
      case 'glass': { const s = a.guide.spec; s.position.copy(p); s.quaternion.copy(q); if (p.distanceTo(this.head) < 0.25 || (h.flat && a.time - h.t0 > 0.25)) { this.wear(h); } break; }
      case 'lever': { const B = a.boardV, on = g.board.on; if (g.board.mode !== 'build') { B.grip = null; h.hold = null; break; } if (h.flat || !t.near) { if (a.time - h.t0 > 0.1) { B.grip = null; B.pull = on ? 0 : 1; h.hold = null; } break; } B.la = clamp(h.l0 + (h.y0 - h.palm.y) / 0.26, 0, 1); if (on ? B.la < 0.06 : B.la > 0.94) { B.fire = 1; B.grip = null; h.pulse(1, 60); h.hold = null; } break; }      // 下げきると書き込み、上げきると停止。途中ではなすと、もとの位置へ戻る
      case 'door': { const n = h.flat || !t.near ? (h.d0 > 0.3 ? 0 : 1.35) : clamp(h.d0 + this.doorA(h) - h.a0, 0, 1.75), was = P.door; P.door += clamp(n - P.door, -2.6 * dt, 2.6 * dt); if (was < 0.04 && P.door >= 0.04) sfx.relay([DOOR.x0, 1.1, CELL.z1]); if ((h.flat || !t.near) && Math.abs(n - P.door) < 0.01) { h.hold = null; if (P.door < 0.04) { P.door = 0; sfx.thud([DOOR.x0, 1.1, CELL.z1]); } } break; }
      case 'plug': { const k = t.q; if (h.flat || !t.near) { k.held = null; k.out = P.cut[k.n] ? 0 : 1; this.cut(k, k.out); h.hold = null; break; } k.m.position.copy(p); k.m.quaternion.copy(q); if (!P.cut[k.n] && p.distanceTo(k.home) > 0.045) { this.cut(k, 1); h.pulse(0.9, 40); } break; }
      case 'paper': { const m = a.line.paper; m.position.copy(p); m.quaternion.copy(q); if (h.flat && a.time - h.t0 > 0.3) this.drop(h); break; }
      case 'es': { const r = this.roll(h) - h.r0, tw = Math.atan2(Math.sin(r), Math.cos(r)); t.e.twist = clamp(tw, -0.8, 0.8); if (Math.abs(tw) > 0.33 || a.time - h.t0 > 0.75 || h.palm.distanceTo(t.p) > 0.2) { P.es = 0; t.e.twist = 0; sfx.relay(t.p); h.pulse(0.9, 40); h.hold = null; } break; }
    }
  }
  cut(k, v) { const P = this.app.game.sim.plant; if (v) P.cut[k.n] = 1; else delete P.cut[k.n]; sfx.plug(k.home); }
  wear(h) { const a = this.app; a.game.glass = true; a.guide.sHeld = null; h.hold = null; sfx.write(this.head); h.pulse(0.6, 60); }
  /* ブロックをはなしたら入る差しこみ口。近いか、手の向く先か。もう差してある所なら、入れ替わる */
  socket(h, i, other) {
    const b = this.app.game.board, B = this.app.boardV, W = { c: b.blocks[i]?.c ^ (other ? 1 : 0) }; if (!b.blocks[i]) return -1; let best = -1, s = 0.115; const p = B.blocks[i].p; b.sockets.forEach((k, n) => { if (k.c !== W.c || !B.sock[n]) return; const d = B.at(n, this.v).distanceTo(p); if (d < s) { s = d; best = n; } }); if (best >= 0) return best;
    s = h.flat ? 0.13 : 0.16; b.sockets.forEach((k, n) => { if (k.c !== W.c || !B.sock[n]) return; const c = B.g.localToWorld(B.at(n, this.v)).sub(h.org), z = c.dot(h.dir); if (z < 0.1 || z > 4.5) return; const d = c.addScaledVector(h.dir, -z).length(); if (d < s) { s = d; best = n; } }); return best;
  }
  drop(h) {
    const t = h.hold, a = this.app, g = a.game, P = g.sim.plant; h.hold = null; if (!t) return; const vel = V(), spin = V(), A = h.hist[0], B = h.hist[h.hist.length - 1]; if (A && B && B.t > A.t && !h.flat) { const d = B.t - A.t; vel.copy(B.p).sub(A.p).divideScalar(d).multiplyScalar(1.2).clampLength(0, 9); const q = B.q.clone().multiply(A.q.clone().invert()); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const an = 2 * Math.acos(Math.min(1, q.w)); if (an > 0.001) spin.set(q.x, q.y, q.z).normalize().multiplyScalar(Math.min(12, an / d)); }
    switch (t.kind) {
      case 'part': if (P.hands[h.i].hold) { const r = P.release(h.i, vel, spin); if (r !== 'free') { sfx.thud(t.w.p, 1); h.pulse(0.4, 25); } } break; case 'block': { const s = this.socket(h, t.i), q = a.boardV.blocks[t.i]; q.held = null; h.sock = -1; if (s >= 0 && g.board.plug(t.i, s)) { sfx.plug(a.boardV.g.localToWorld(a.boardV.at(s, V()))); h.pulse(0.7, 40); } else if (this.socket(h, t.i, true) >= 0) { sfx.no(); a.boardV.note('形が合いません', 'ブロックと同じ形の、空いた所に差します', 3); } break; }
      case 'glass': a.guide.sHeld = null; break; case 'lever': a.boardV.grip = null; break; case 'door': if (P.door < 0.09) { P.door = 0; sfx.thud([DOOR.x0, 1.1, CELL.z1]); } break; case 'plug': { const k = t.q; k.held = null; if (k.m.position.distanceTo(k.home) < 0.1) { if (P.cut[k.n]) this.cut(k, 0); } break; } case 'paper': a.line.paperHeld = null; a.line.paperT = 1.2; a.line.paperV = 0; break; case 'es': t.e.twist = 0; break;
    }
  }
  /* ================= 押す ================= */
  /* n 番の指（位置 q）が、ボタン b をどこまで押しこんだか */
  push(b, n, q, r, top, ...o) { const l = this.o3.copy(q).applyMatrix4(b.inv); return push((b.seen ??= [])[n] ??= {}, l.x, l.y, l.z, this.app.time, r, top, ...o); }
  buttons(dt) {
    const a = this.app, g = a.game, P = g.sim.plant, D = a.desk, pb = [0, 0, 0, 0]; let all = 0;
    for (const h of this.list) { h.over = null; h.nb = [h.tip.distanceToSquared(D.top) < 0.6, h.tip.distanceToSquared(D.pen) < 0.3]; } const pen = a.flat.on && this.head.distanceToSquared(D.pen) < this.head.distanceToSquared(D.top) ? 1 : undefined;
    for (const b of D.btn) {
      let p = 0, by = null; for (const h of this.list) { if (!h.on || h.hold) continue; if (h.pressB === b) { p = 1; by = h; h.over = b; continue; } if (h.flat || !h.nb[b.pen ? 1 : 0]) continue; const k = this.push(b, h.i, h.tip, b.r * REACH, b.h); if (k > 0) h.over = b; if (k > p) { p = k; by = h; } } if (this.vb[b.id] && b.pen === pen) p = 1;
      b.press += (Math.max(p, this.keep?.[b.id] ? 0.85 : 0) - b.press) * Math.min(1, dt * 40); const on = p > (b.on ? OFF : ON); if (on !== !!b.on) { b.on = on; const at = b.at.getWorldPosition(V()); if (on) { sfx.click(at); by?.pulse(0.6, 25); } else by?.pulse(0.25, 12); } if (on) { if (b.id === 'all') all = 1; else pb[b.id] = 1; }
    }
    g.busy = pb.some(Boolean) || this.list.some((h) => h.hold && (h.hold.kind === 'block' || h.hold.kind === 'lever'));
    /* 画面版で「同時に押す」歩：指が1本でもできるよう、押したボタンは押したままになる。もう一度さわると、離れる */
    if (g.flat && g.ui.mode === 'lesson' && g.ui.both) { this.keep ||= [0, 0, 0, 0]; pb.forEach((v, i) => { if (v && !this.raw[i]) this.keep[i] ^= 1; this.raw[i] = v; pb[i] = this.keep[i]; }); } else { this.keep = null; this.raw = pb.slice(); }
    for (let i = 0; i < 4; i++) P.pb[i] = pb[i]; if (all) { this.allT += dt; if (this.allT > 2 && !this.allD) { this.allD = 1; a.resetAll(); } } else { this.allT = 0; this.allD = 0; }
    /* 非常停止：指か手のひらで、上から押しこむ */
    D.es.forEach((e, j) => { for (const h of this.list) { if (!h.on || h.hold || h.flat || !h.nb[j]) continue; [h.tip, h.palm].forEach((q, i) => { const k = this.push(e, h.i * 2 + i, q, e.r, e.h, STEEP, REST); if (P.es || (i && h.over) || k < STOP) return; P.es = 1; h.pulse(1, 80); sfx.relay(e.at.getWorldPosition(V())); }); } });
  }
  /* 画面にさわる：[画面, 当たり判定をもつ物, 押したときの処理] */
  screens(h) {
    const a = this.app, L = []; if (a.menu.m.visible) L.push([a.menu.m, a.menu, a.menu.scr, (k) => a.menuAct(k)]); L.push([a.guide.scr.m, a.guide, a.guide.scr, (k) => a.guideAct(k)]); if (a.game.board.mode === 'watch') L.push([a.boardV.scr.m, a.pageUI, a.boardV.scr, (k) => a.pageAct(k)]); h.uiHit = null; h.uiT = Math.max(0, h.uiT - a.dt);
    for (const [m, o, s, f] of L) {
      const inv = this.m.copy(m.matrixWorld).invert(), l = this.v.copy(h.tip).applyMatrix4(inv), u = l.x / s.w + 0.5, v = l.y / s.h + 0.5, inside = u > 0 && u < 1 && v > 0 && v < 1;
      if (!h.flat && !h.hold && inside && Math.abs(l.z) < 0.07) { const k = o.hit(u, v); if (l.z > -0.04) { o.press = k; h.near = m; if (l.z < 0.006 && !h.uiIn) { h.uiIn = m; if (k >= 0 && !h.uiT && !(m === a.guide.scr.m && a.guide.still < 0.4) && this.w.copy(h.vel).transformDirection(inv).z * h.vel.length() < -0.03) { h.uiT = 0.35; sfx.tap(); h.pulse(0.5, 25); f(o.hits[k].id); } } else if (l.z > 0.014 && h.uiIn === m) h.uiIn = null; } return; } if (h.uiIn === m && l.z > 0.014) h.uiIn = null;
      const p = this.v.copy(h.org).applyMatrix4(inv), d = this.w.copy(h.org).add(h.dir).applyMatrix4(inv).sub(p); if (d.z > -1e-4 || p.z < 0) continue; const t = -p.z / d.z, X = p.x + d.x * t, Y = p.y + d.y * t; if (t > (h.flat ? 9 : 3.4) || Math.abs(X) > s.w / 2 || Math.abs(Y) > s.h / 2) continue; const k = o.hit(X / s.w + 0.5, Y / s.h + 0.5); h.uiHit = { o, k, f, t, p: V().copy(h.org).addScaledVector(h.dir, t) }; if (!h.hold) o.press = k; return;
    }
  }
  /* ================= 毎フレーム ================= */
  update(dt) {
    const a = this.app, g = a.game, P = g.sim.plant; a.guide.press = a.menu.press = -1;
    for (const h of this.list) {
      const was = h.wasDown; this.track(h, dt); const ph = P.hands[h.i]; ph.on = h.on && (!h.flat || !!h.touch); if (!h.on) { h.wasDown = false; h.hover = null; h.gl.forEach((q) => { q.root.visible = false; }); if (h.hold) this.drop(h); continue; }
      if (dt > 0) h.vel.copy(h.palm).sub(h.last).divideScalar(Math.max(dt, 0.004)); h.last.copy(h.palm); ph.p.x = h.palm.x + h.dir.x * 0.03; ph.p.y = h.palm.y + h.dir.y * 0.03; ph.p.z = h.palm.z + h.dir.z * 0.03; Object.assign(ph.tip, { x: h.tip.x, y: h.tip.y, z: h.tip.z }); Object.assign(ph.el, { x: h.el.x, y: h.el.y, z: h.el.z });
      h.near = null; this.screens(h); if (!h.flat) this.sticks(h, dt); if (!h.hold) { h.btn = h.aim ? null : this.rayBtn(h); h.hover = h.aim ? null : this.find(h); if (h.btn && h.hover) { if (h.btn.near || !h.hover.near) h.hover = null; else h.btn = null; } } else h.btn = null;
      /* つまむ瞬間は指先が動くので、直前にねらっていた物も覚えておく */ if (h.bare && !h.hold && !h.aim) { if (h.hover?.near && !h.down) { h.pre = h.hover; h.preT = a.time; } else if (h.down && !was && !h.hover?.near && h.pre && a.time - h.preT < 0.25) h.hover = h.pre; } const ui = !!h.uiHit && !(h.hover && h.hover.near) && !(h.btn && (h.btn.near || h.btn.k < h.uiHit.t));
      /* トリガーを引いたら動く物は、いつも1つ。その1つだけを、先に光らせて見せる */ if (!h.hold) { if (ui) h.btn = h.hover = null; else if (h.uiHit) { h.uiHit.o.press = -1; h.uiHit = null; } }
      if (h.down && !was) { if (h.hold) { /* もう持っている */ } else if (ui && h.uiHit.k >= 0) { sfx.tap(); h.pulse(0.4, 20); h.uiHit.f(h.uiHit.o.hits[h.uiHit.k].id); } else if (ui) { /* 画面の余白 */ } else if (h.hover) this.take(h, h.hover); else if (h.btn) { const b = h.btn.b; if (b === 'es') { P.es = 1; sfx.relay(a.desk.es[0].at.getWorldPosition(V())); } else h.pressB = b; } else if (h.bare && !this.list.some((o) => o.aim)) h.aim = true; }
      if (!h.down) { h.pressB = null; if (was && h.hold) this.drop(h); } h.wasDown = h.down;
      if (h.hold) { this.carry(h, dt); if (h.hold) { const p = this.w.copy(h.offP).applyQuaternion(h.quat).add(h.palm); h.hist.push({ t: a.time, p: p.clone(), q: h.quat.clone() }); while (h.hist.length > 2 && a.time - h.hist[0].t > 0.09) h.hist.shift(); } }
      /* 浮いた蓋を、手で押しこむ */
      if (!h.hold || h.hold.kind !== 'part') for (const w of P.parts) if (w.ng && w.where !== 'drop') { this.q.set(w.q.x, w.q.y, w.q.z, w.q.w).invert(); for (const q of [h.palm, h.tip]) { const l = this.v.copy(q).sub(w.p).applyQuaternion(this.q); if (Math.abs(l.x) < 0.075 && Math.abs(l.z) < 0.075 && l.y > w.h / 2 - 0.03 && l.y < w.h / 2 + 0.03) { const vy = this.w.copy(h.vel).applyQuaternion(this.q).y; if (vy < -0.1 || (h.flat && h.touch)) { P.snap(w); h.pulse(1, 50); break; } } } }
      this.look(h, dt);
    }
    this.wrist(); this.buttons(dt); a.line.hot = this.hot(0); a.line.hot2 = this.hot(1);
  }
  /* 左の手首の「メニュー」に、右の指でさわる */
  wrist() { const [L, R] = [-1, 1].map((s) => this.list.find((h) => h.side === s && h.on && !h.flat)); if (!L || !R || L === R || L.hold || R.hold) { this.wr = 0; return; } const d = L.gl[0].m.localToWorld(this.v.set(0, 0.04, 0.062)).distanceTo(R.tip); if (d < 0.032 && !this.wr) { this.wr = 1; R.pulse(0.7, 35); this.app.toggleMenu(); } else if (d > 0.07) this.wr = 0; }
  hot(i) { const t = this.list[i].hover; return t && !this.list[i].hold && t.kind === 'part' ? t.w : null; }
  /* トリガーで押すボタン：指先のすぐ下か、手の向く先にある物のうち、いちばん近い1つ */
  rayBtn(h) {
    const a = this.app; let best = null, s = 9; const test = (o, b) => {
      if (!h.flat) { const l = this.w.copy(h.tip).applyMatrix4(o.inv), q = Math.hypot(l.x, l.y); if (q < o.r * REACH && l.z > -0.06 && l.z < o.h + 0.025) { if (q - 1 < s) { s = q - 1; best = { b, o, near: true }; } return; } }
      const c = aim(this.o3.copy(h.org).applyMatrix4(o.inv), this.d3.copy(h.dir).transformDirection(o.inv), o.h); if (!c) return; const [q, k] = c; if ((b === 'es' && this.d3.z > -0.4) || k > (h.flat ? 5 : 2.6) || q > s || q > o.r * (b === 'es' ? 1.1 : h.flat ? 1.35 : 1.7) + k * 0.006) return; s = q; best = { b, o, k };
    };
    for (const b of a.desk.btn) test(b, b); if (!best && !a.game.sim.plant.es) for (const e of a.desk.es) test(e, 'es'); return best;      // 非常停止は、ほかのボタンをねらっていないときだけ
  }
  /* 手の見た目 */
  look(h, dt) {
    const g = h.gl[h.side < 0 ? 0 : 1]; h.gl[h.side < 0 ? 1 : 0].root.visible = false; g.root.visible = !h.flat || !!h.show; g.root.position.copy(h.palm); g.root.quaternion.copy(h.quat); g.m.rotation.z = h.bare ? 0 : -g.side * 1.15; if (h.bare) { g.follow(h.curl); return; } let near = !!h.near; if (!near && !h.hold) for (const b of this.app.desk.btn) if (b.at.getWorldPosition(this.v).distanceToSquared(h.tip) < 0.02) { near = true; break; } g.pose(h.hold ? 'grab' : near || h.uiHit || h.flat ? 'point' : h.down ? 'fist' : 'open', dt);
  }
  /* ================= 歩く・向きを変える ================= */
  arrive(h) { h.aim = false; this.arc = null; if (this.land) { const to = this.land.clone(); this.app.fade(() => this.app.moveTo(to.x, to.z)); h.pulse(0.4, 25); sfx.step(); } this.land = null; }
  sticks(h) {
    if (h.bare) { if (h.aim) { this.teleport(h); if (!h.down) this.arrive(h); } return; } const pad = h.src?.gamepad, ax = pad?.axes; if (!ax) return; const x = ax[2] ?? ax[0] ?? 0, y = ax[3] ?? ax[1] ?? 0, a = this.app, bt = !!(pad.buttons[4]?.pressed || pad.buttons[5]?.pressed); if (bt && !h.bt) a.toggleMenu(); h.bt = bt;
    if (h.aim) { this.teleport(h); if (Math.hypot(x, y) < 0.35) this.arrive(h); } else if (y < -0.7 && Math.abs(x) < 0.6 && !this.list.some((o) => o.aim)) h.aim = true;
    const s = Math.abs(x) > 0.7 && !h.aim; if (s && !h.x0) a.turn(x > 0 ? -Math.PI / 6 : Math.PI / 6); h.x0 = s || (h.x0 && Math.abs(x) > 0.4);
  }
  teleport(h) { const p = V().copy(h.org), v = V().copy(h.dir).multiplyScalar(6.6), A = [p.clone()]; this.land = null; for (let i = 0; i < 40 && p.y > 0; i++) { v.y -= 9.8 * 0.04; p.addScaledVector(v, 0.04); A.push(p.clone()); } if (p.y <= 0) { const q = A[A.length - 2], k = q.y / (q.y - p.y); p.lerpVectors(q, p, k).setY(0); A[A.length - 1] = p; if (canStand(p.x, p.z)) this.land = p.clone(); } this.arc = A; }
}
