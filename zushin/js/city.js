// 町のビル。壊れ方と当たり判定もここ。窓・店・屋上は shade.js が壁ごとに割りつけて描く
import * as THREE from 'three';
import { build, rnd, pick, reseed, C } from './kit.js';
import { lit, U, CAST } from './shade.js';

export const HALF = 150, SEA_Z = -152, SEA_Y = -0.75;
export const PARK = new Set(['0,0', '0,-40', '-80,40', '80,40']);          // 出撃広場・訓練場・池の公園・神社
export const ground = (x, z) => { const k = Math.min(1, Math.max(0, (SEA_Z - z) / 22)); return -5.2 * k * k * (3 - 2 * k); };
export const STATIC = 9;                                                    // 町の影をつくるレイヤー
const WALL = ['#f3e4cb', '#ecd0a8', '#a9cfc3', '#e79a7c', '#cdbcdc', '#f2dc9a', '#9dbdd4', '#e2ddd2', '#e8b7a8', '#c3d3a4'], HOUSE = ['#fbf4e4', '#f3e6cd', '#e6ddd0', '#f6e2d2', '#dfe7e2'], BRICK = ['#b5533a', '#a84a35', '#c06446'];
const box = () => build((k) => { const o = { c: 0, j: 0, m: 'matte' }, p = 0.5; k.quad([-p, 0, p], [p, 0, p], [p, 1, p], [-p, 1, p], '#ffffff', { ...o, one: 1 }); k.quad([p, 0, -p], [-p, 0, -p], [-p, 1, -p], [p, 1, -p], '#ffffff', { ...o, one: 1 }); k.quad([p, 0, p], [p, 0, -p], [p, 1, -p], [p, 1, p], '#ffffff', { ...o, one: 1 }); k.quad([-p, 0, -p], [-p, 0, p], [-p, 1, p], [-p, 1, -p], '#ffffff', { ...o, one: 1 }); k.quad([-p, 1, p], [p, 1, p], [p, 1, -p], [-p, 1, -p], '#ffffff', { ...o, one: 1 }); });
const gable = () => build((k) => {
  const o = { c: 0, j: 0, m: 'matte', one: 1 }, p = 0.5, h = 0.60, e = 0.56, y = 0.57; for (const s of [1, -1]) { k.quad([s * p, 0, s * p], [s * p, 0, -s * p], [s * p, h, -s * p], [s * p, h, s * p], '#ffffff', o); k.quad([-s * p, 0, s * p], [s * p, 0, s * p], [s * p, h, s * p], [-s * p, h, s * p], '#ffffff', o); k.tri([-s * p, h, s * p], [s * p, h, s * p], [0, 0.98, s * p], '#ffffff', o); }
  for (const s of [1, -1]) { k.quad([s * e, y, s * e], [s * e, y, -s * e], [0, 1, -s * e], [0, 1, s * e], '#ffffff', o); k.quad([0, 0.965, s * e], [0, 0.965, -s * e], [s * e, y - 0.035, -s * e], [s * e, y - 0.035, s * e], '#777777', o); }
});

function layout() {
  reseed(4711); const L = [], put = (x, z, w, d, h, st, c, gab) => L.push({ x, z, w, d, h, st, col: new THREE.Color(c), gab: gab ? 1 : 0, seed: rnd(0.02, 0.98), max: w * d * h / 40 });
  for (let bx = -120; bx <= 120; bx += 40) for (let bz = -120; bz <= 120; bz += 40) {
    if (PARK.has(`${bx},${bz}`)) continue; const out = Math.abs(bx) >= 80, down = Math.abs(bx) <= 40 && bz <= 40;
    if (bz === -120) { for (const s of [-1, 1]) put(bx + s * 6.4, bz, 10.4, 23, rnd(9, 11.5), 3, pick(BRICK), 1); continue; }
    if (bz >= 80 && out) { for (let i = 0; i < 9; i++) if (rnd() > 0.08) put(bx - 8.3 + (i % 3) * 8.3 + rnd(-0.5, 0.5), bz - 8.3 + Math.floor(i / 3) * 8.3 + rnd(-0.5, 0.5), rnd(5.4, 6.4), rnd(5.6, 6.8), rnd(6.4, 8), 3, pick(HOUSE), 1); continue; }
    if (rnd() < 0.13) { put(bx, bz, 22, 20, rnd(11, 16), Math.floor(rnd(0, 2.99)), pick(WALL)); continue; }
    for (const [ox, oz] of [[-6.4, -6.4], [6.4, -6.4], [-6.4, 6.4], [6.4, 6.4]]) { if (rnd() < 0.09) continue; const tall = rnd() < (down ? 0.18 : 0.05); put(bx + ox, bz + oz, rnd(8.6, 11.4), rnd(8.6, 11.4), tall ? rnd(21, 31) : down ? rnd(9, 16) : rnd(6.5, 12.5), Math.floor(rnd(0, 2.99)), pick(WALL)); }
  }
  return L;
}

/* 屋上に載せる物（1棟に1つか2つ）*/
const ROOF = [
  () => build((k) => { for (const [x, z] of [[-1, 0.2], [0.5, -0.5], [1.7, 0.7]]) { k.box(1.15, 1.0, 0.8, x, 0.55, z, '#d9dcd6', { c: 0.08, m: 'matte' }); k.cyl(0.36, 0.06, x, 0.55, z + 0.42, C.dark, { ax: 'z', seg: 8, c: 0 }); } k.box(3.6, 0.14, 0.2, 0.3, 0.2, 1.5, '#a9aeb0', { c: 0 }); }),
  () => build((k) => { for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) k.box(0.14, 1.5, 0.14, x, 0.75, z, C.grey2, { c: 0 }); k.cyl(1.25, 1.9, 0, 2.4, 0, '#e9e4d6', { seg: 10, c: 0.12, m: 'matte' }); k.cyl(1.32, 0.26, 0, 2.05, 0, '#4f8fb5', { seg: 10, c: 0, m: 'matte' }); k.cyl(1.3, 0.5, 0, 3.55, 0, '#4f8fb5', { seg: 10, r2: 0.2, c: 0, m: 'matte' }); }),
  () => build((k) => { k.box(2.8, 2.3, 2.4, 0, 1.15, 0, '#ddd5c4', { c: 0.1, m: 'matte' }); k.box(0.8, 1.6, 0.1, 0.4, 0.85, 1.24, '#7b8a90', { c: 0 }); k.cyl(0.06, 4.2, -1.0, 4.2, -0.7, C.grey, { seg: 5, c: 0 }); for (const y of [4.6, 5.3, 6.0]) k.box(1.3 - (y - 4.6) * 0.4, 0.06, 0.06, -1.0, y, -0.7, C.grey, { c: 0 }); k.ball(0.14, -1.0, 6.4, -0.7, '#ff4a34', { d: 0, e: 1, j: 0 }); }),
  () => build((k) => { for (const x of [-1.9, 1.9]) k.box(0.16, 2.6, 0.16, x, 1.3, 0, C.grey2, { c: 0 }); k.box(5.2, 2.7, 0.3, 0, 3.0, 0, '#fbf6e9', { c: 0.06, j: 0, e: 0.35, night: 1 }); k.box(4.9, 2.4, 0.34, 0, 3.0, 0, '#e8592f', { c: 0.04, j: 0, e: 0.55, night: 1 }); k.cyl(0.8, 0.4, -1.2, 3.0, 0, '#ffd84a', { ax: 'z', seg: 12, c: 0, e: 0.7, night: 1, j: 0 }); for (let i = 0; i < 3; i++) k.box(2.1 - i * 0.5, 0.26, 0.4, 0.95 - i * 0.25, 3.65 - i * 0.6, 0, '#fbf6e9', { c: 0, e: 0.7, night: 1, j: 0 }); }),
];
const rubble = () => build((k) => { reseed(77); for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), r = rnd(0, 0.44), s = rnd(0.05, 0.15); k.box(s * rnd(0.8, 1.9), s * rnd(0.5, 1.2), s * rnd(0.8, 1.7), Math.cos(a) * r, 0.02 + (0.46 - r) * rnd(0.1, 0.55), Math.sin(a) * r, pick(['#ffffff', '#e2ded6', '#cfcac0', '#b9b2a8']), { c: 0, rx: rnd(-0.8, 0.8), ry: rnd(0, 3), rz: rnd(-0.8, 0.8), m: 'rock' }); } k.cyl(0.52, 0.10, 0, 0.03, 0, '#9d968c', { seg: 9, r2: 0.3, c: 0, m: 'rock' }); });

export function buildCity(scene) {
  const list = layout(), A = list.filter((b) => !b.gab), G = list.filter((b) => b.gab), boxGeo = box(), gabGeo = gable(), bld = lit({ BLD: 1 }), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), roofs = ROOF.map(() => []);
  const fill = (g, L) => { const D = new Float32Array(L.length * 4), K = new Float32Array(L.length * 3), S = new Float32Array(L.length * 3); L.forEach((b, i) => { D.set([b.w, b.h, b.d, b.seed], i * 4); K.set([b.col.r, b.col.g, b.col.b], i * 3); S.set([b.st, 0, 0], i * 3); }); g.setAttribute('aDim', new THREE.InstancedBufferAttribute(D, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(K, 3)); g.setAttribute('aSt', new THREE.InstancedBufferAttribute(S, 3)); };
  /* 箱のビルと家を同じ順番の1つの表にまとめ、立体地図でも同じ表を使う */
  const mk = (geo, L) => { fill(geo, L); const m = new THREE.InstancedMesh(geo, bld, L.length); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.layers.enable(STATIC); scene.add(m); L.forEach((b, i) => { b.i = i; b.mesh = m; b.st3 = geo.getAttribute('aSt'); }); return m; };
  const mA = mk(boxGeo, A), mG = mk(gabGeo, G);
  const allGeo = boxGeo.clone(); fill(allGeo, list); const mini = new THREE.InstancedMesh(allGeo, bld, list.length); mini.instanceMatrix.setUsage(THREE.DynamicDrawUsage); list.forEach((b, i) => { b.k = i; });
  reseed(99); for (const b of A) { const n = b.h > 7 ? (rnd() < 0.45 ? 2 : 1) : rnd() < 0.5 ? 1 : 0; for (let i = 0; i < n; i++) { const t = i ? 0 : Math.floor(rnd(0, 3.99)); roofs[t].push({ b, ox: (i ? 0.24 : -0.05) * b.w * (rnd() < 0.5 ? 1 : -1), oz: (i ? -0.24 : 0.12) * b.d, ry: t === 3 ? (rnd() < 0.5 ? 0 : Math.PI / 2) : Math.floor(rnd(0, 4)) * Math.PI / 2, s: rnd(0.75, 1) }); } }
  const std = lit(), rm = roofs.map((L, i) => { const m = new THREE.InstancedMesh(ROOF[i](), std, L.length); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.layers.enable(STATIC); scene.add(m); L.forEach((r, k) => { r.i = k; r.m = m; (r.b.top = r.b.top || []).push(r); }); return m; });
  const rb = new THREE.InstancedMesh(rubble(), std, list.length); rb.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rb.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3); rb.frustumCulled = false; scene.add(rb);
  /* 建物の足もとの暗がり */
  const ag = new THREE.BufferGeometry(), AP = [], AF = []; const cn = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const a = cn[i], b = cn[(i + 1) % 4]; for (const [c, f] of [[a, 0], [b, 1], [b, 0], [a, 0], [a, 1], [b, 1]]) { AP.push(c[0], f, c[1]); AF.push(f); } } ag.setAttribute('position', new THREE.Float32BufferAttribute(AP, 3)); ag.setAttribute('aDim', allGeo.getAttribute('aDim'));
  const ao = new THREE.InstancedMesh(ag, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: 'attribute vec4 aDim; varying float vF; varying vec3 vW; void main() { float up = step(.02, length(instanceMatrix[1].xyz) / aDim.y); vF = 1. - position.y; vec2 e = sign(position.xz) * (aDim.xz * .5 + position.y * (1.2 + aDim.y * .16)) * up; vec4 w = vec4(instanceMatrix[3].x + e.x, .335, instanceMatrix[3].z + e.y, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform float uFogD; varying float vF; varying vec3 vW; void main() { gl_FragColor = vec4(.03, .03, .06, vF * vF * .46 * exp(-distance(cameraPosition, vW) / uFogD)); }' }), list.length); ao.instanceMatrix = mini.instanceMatrix; ao.frustumCulled = false; ao.renderOrder = 2; scene.add(ao);

  const zero = new THREE.Matrix4().makeScale(0, 0, 0); let dirty = 0;
  function draw(b) {
    const k = b.fall >= 0 ? b.fall : 0, e = k * k, sh = b.shake > 0 ? Math.sin(b.shake * 60) * b.shake * 0.35 : 0; p.set(b.x + sh, -e * 0.22 * b.h, b.z + sh * 0.6); s.set(b.w, Math.max(0.001, b.h * (1 - e)), b.d); q.setFromAxisAngle(b.tilt || THREE.Object3D.DEFAULT_UP, e * 0.2); mt.compose(p, q, k >= 1 ? s.set(0, 0, 0) : s);
    b.mesh.setMatrixAt(b.i, mt); mini.setMatrixAt(b.k, mt); b.st3.setY(b.i, 1 - b.hp / b.max); b.st3.needsUpdate = b.mesh.instanceMatrix.needsUpdate = mini.instanceMatrix.needsUpdate = true;
    for (const r of b.top || []) { if (k >= 0.95) r.m.setMatrixAt(r.i, zero); else { p.set(r.ox, b.h * (1 - e) * 1.0, r.oz).applyQuaternion(q); p.x += b.x + sh; p.z += b.z; p.y += -e * 0.22 * b.h; const y = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, r.ry).premultiply(q); r.m.setMatrixAt(r.i, mt.compose(p, y, s.set(r.s, r.s, r.s))); } r.m.instanceMatrix.needsUpdate = true; }
    if (k > 0.3) { const g = Math.min(1, (k - 0.3) / 0.7), h = Math.min(6, 1.6 + b.h * 0.24); p.set(b.x, 0.25, b.z); if (!(b.rk >= 0)) { b.rk = rb.count++; rb.instanceColor.setXYZ(b.rk, 0, 0.35 + b.col.r * 0.5, 0); rb.instanceColor.needsUpdate = true; } rb.setMatrixAt(b.rk, mt.compose(p, q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, b.seed * 6), s.set(b.w * 1.12 * g, h * g, b.d * 1.12 * g))); rb.instanceMatrix.needsUpdate = true; }
  }
  const api = {
    buildings: list, boxGeo: allGeo, mesh: mini, count: list.length, loss: 0, dirty: true, onEvent: () => {}, solids: [], std, bld,
    reset() { api.loss = 0; rb.count = 0; list.forEach((b) => { b.hp = b.max; b.alive = true; b.fall = b.rk = -1; b.shake = b.hot = 0; draw(b); }); api.dirty = true; },
    damage(b, amount, at) {
      if (!b.alive || amount <= 0) return; const a = Math.min(amount, b.hp); b.hp -= a; api.loss += a / 40; b.hot = 1.2; if (a > 1) b.shake = Math.min(0.6, 0.2 + a * 0.04);
      if (b.hp <= 0.001) { b.alive = false; b.fall = 0; b.tilt = new THREE.Vector3(Math.cos(b.seed * 9), 0, Math.sin(b.seed * 9)); api.onEvent('collapse', b, at); } else if (a > 1) api.onEvent('hit', b, at); draw(b);
    },
    /* 修理：こわれたビルを、すこしずつ建て直す。戻り値は直したビル */
    repair(k) { const done = [], want = Math.max(0, api.loss - k); for (const b of list.filter((o) => o.hp < o.max).sort((a, c) => c.k - a.k)) { if (api.loss <= want + 0.01) break; api.loss -= (b.max - b.hp) / 40; if (!b.alive) done.push(b); b.hp = b.max; b.alive = true; b.fall = -1; if (b.rk >= 0) { rb.setMatrixAt(b.rk, zero); rb.instanceMatrix.needsUpdate = true; b.rk = -1; } draw(b); } api.loss = Math.max(0, api.loss); api.dirty = true; return done; },
    /* 球と重なっているビル */
    touching(c, r) { const o = []; for (const b of list) { if (!b.alive || c.y - r > b.h) continue; const x = Math.max(0, Math.abs(c.x - b.x) - b.w / 2), z = Math.max(0, Math.abs(c.z - b.z) - b.d / 2); if (x * x + z * z < r * r) o.push(b); } return o; },
    /* 円を建物の外へ押し出す。押し出したビルを返す */
    push(c, r) {
      let hit = null;
      for (const b of list) {
        if (!b.alive) continue; const dx = c.x - b.x, dz = c.z - b.z, ox = Math.abs(dx) - b.w / 2, oz = Math.abs(dz) - b.d / 2; if (ox > r || oz > r) continue; const x = Math.max(0, ox), z = Math.max(0, oz), d = Math.hypot(x, z); if (d >= r) continue;
        if (ox < 0 && oz < 0) { if (ox > oz) c.x = b.x + Math.sign(dx) * (b.w / 2 + r); else c.z = b.z + Math.sign(dz) * (b.d / 2 + r); } else { const k = (r - d) / (d || 1); c.x += Math.sign(dx) * x * k; c.z += Math.sign(dz) * z * k; } hit = b;
      }
      for (const o of api.solids) { const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 0.01) { c.x = o.x + dx / d * m; c.z = o.z + dz / d * m; hit = hit || o; } }
      c.x = THREE.MathUtils.clamp(c.x, -HALF, HALF); c.z = THREE.MathUtils.clamp(c.z, SEA_Z - 58, HALF); return hit;
    },
    nearest(c, max = 999) { let best = null, m = max; for (const b of list) { if (!b.alive) continue; const d = Math.hypot(c.x - b.x, c.z - b.z); if (d < m) { m = d; best = b; } } return best; },
    /* 光線がいちばん近いビルに当たる距離 */
    ray(o, d, far) {
      let best = far;
      for (const b of list) {
        if (!b.alive) continue; let t0 = 0, t1 = best; const ax = [o.x, d.x, b.x - b.w / 2, b.x + b.w / 2, o.y, d.y, 0, b.h, o.z, d.z, b.z - b.d / 2, b.z + b.d / 2];
        for (let i = 0; i < 12 && t0 <= t1; i += 4) { const v = ax[i + 1]; if (Math.abs(v) < 1e-6) { if (ax[i] < ax[i + 2] || ax[i] > ax[i + 3]) t1 = -1; continue; } let a = (ax[i + 2] - ax[i]) / v, c = (ax[i + 3] - ax[i]) / v; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; }
        if (t0 <= t1 && t0 < best) best = t0;
      }
      return best;
    },
    update(dt, smoke) {
      dirty -= dt; for (const b of list) { if (b.hot > 0) { b.hot -= dt; if (Math.random() < dt * (2.5 + 5 * (1 - b.hp / b.max))) smoke?.(b); } if (b.shake > 0) { b.shake = Math.max(0, b.shake - dt); if (b.fall < 0) draw(b); } if (b.fall < 0 || b.fall >= 1) continue; b.fall = Math.min(1, b.fall + dt / 1.7); draw(b); if (dirty <= 0 || b.fall >= 1) { api.dirty = true; dirty = 0.25; } }
    },
  };
  api.reset(); return api;
}
