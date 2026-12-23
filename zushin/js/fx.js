// 手ごたえの演出：がれき・けむり・水しぶき・衝撃の星・擬音・ビーム・盾・照準・こぶしの軌跡
// 同じ種類は1回でまとめて描く。寿命が切れた物は最後の物と入れかえ、ゴミを出さない
import * as THREE from 'three';
import { build } from './kit.js';
import { U, SKY, glowMat } from './shade.js';
import { FONT } from './ui.js';
import { ground, SEA_Z, SEA_Y } from './city.js';

const V3 = THREE.Vector3, O = new THREE.Object3D(), Z = new V3(0, 0, 1), UP = new V3(0, 1, 0), v = new V3(), w = new V3(), u = new V3(), M = new THREE.Matrix4(), R = Math.random, r2 = (a, b) => a + R() * (b - a), clamp = THREE.MathUtils.clamp;
const PULLZ = 'vec4 z = projectionMatrix * viewMatrix * vec4(mix(cameraPosition, vW, .55), 1.); gl_Position.z = z.z / z.w * gl_Position.w;';
const VERT = 'attribute vec4 aC; varying vec3 vN, vW; varying vec4 vC; void main() { vec4 p = instanceMatrix * vec4(position, 1.); vW = p.xyz; vN = mat3(instanceMatrix) * normal; vC = aC; gl_Position = projectionMatrix * viewMatrix * p; }';
/* aC.a … 0 = 空と日の光で見える物、1 = 自分で光る物 */
const solid = () => new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: VERT, fragmentShader: `${SKY} varying vec3 vN, vW; varying vec4 vC; void main() { vec3 N = normalize(vN), c = vC.rgb * (mix(uDown, uUp, N.y * .5 + .5) * 1.05 + uSunC * max(dot(N, uSun), 0.) * .62); c = mix(c, vC.rgb * 1.8, vC.a); gl_FragColor = vec4(film(haze(c, vW)), 1.);\n#include <colorspace_fragment>\n}` });
const ice = (d) => { const g = new THREE.IcosahedronGeometry(1, d); g.deleteAttribute('uv'); return g; };

class Pool {
  constructor(scene, cap, geo, mat, order = 0) {
    this.cap = cap; this.n = 0; this.it = Array.from({ length: cap }, () => ({ p: new V3(), v: new V3(), c: new THREE.Color(), t: 0, life: 1, s: 1, r: 0, g: 0, k: 0 }));
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aC', this.a);
    const m = this.m = new THREE.InstancedMesh(geo, mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; m.renderOrder = order; scene.add(m);
  }
  add(life) { const o = this.it[this.n < this.cap ? this.n++ : (R() * this.cap) | 0]; o.t = 0; o.life = life; return o; }
  run(dt, f) {
    const a = this.a.array, e = this.m.instanceMatrix;
    for (let i = 0; i < this.n;) { const o = this.it[i]; o.t += dt; if (o.t >= o.life) { this.it[i] = this.it[--this.n]; this.it[this.n] = o; continue; } f(o, o.t / o.life); O.updateMatrix(); O.matrix.toArray(e.array, i * 16); a[i * 4] = o.c.r; a[i * 4 + 1] = o.c.g; a[i * 4 + 2] = o.c.b; a[i * 4 + 3] = o.g; i++; }
    this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { e.clearUpdateRanges(); e.addUpdateRange(0, this.n * 16); this.a.clearUpdateRanges(); this.a.addUpdateRange(0, this.n * 4); e.needsUpdate = this.a.needsUpdate = true; }
  }
}

/* ---- 擬音と点数の文字。はじめに1枚の絵へまとめて描いておく ---- */
const WORDS = { hit: ['ドカッ', 0], bash: ['バキッ', 0], big: ['ドゴォン', 1], clang: ['ガキン', 2], step: ['ズシン', 3], squash: ['ムギュ', 0], sea: ['ザバーン', 2], just: ['ジャスト！', 4], counter: ['カウンター！', 1], nice: ['ナイス！', 4], rocket: ['ドゴォッ', 1], wrap: ['ガシッ', 3] };
const INK = [['#fff7c9', '#ffb42e', '#7a1f12'], ['#fff1a8', '#ff6a2c', '#5a1020'], ['#ffffff', '#7fe4ff', '#123a63'], ['#fff6dc', '#e9c48a', '#4a3226'], ['#ffffff', '#ffd23d', '#a3283c']];
function atlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const g = c.getContext('2d'), cell = {}, S = 104; let x = 6, y = 6; g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round'; g.font = `${S}px ${FONT}`;
  const put = (id, t, k) => { const W = Math.ceil(g.measureText(t).width) + 44, H = S + 46; if (x + W > 1018) { x = 6; y += H + 6; } const [a, b, d] = INK[k], cx = x + W / 2, cy = y + H / 2 + 4; g.strokeStyle = d; g.lineWidth = 34; g.strokeText(t, cx, cy); g.strokeStyle = '#ffffff'; g.lineWidth = 17; g.strokeText(t, cx, cy); const f = g.createLinearGradient(0, cy - S / 2, 0, cy + S / 2); f.addColorStop(0.15, a); f.addColorStop(0.75, b); g.strokeStyle = g.fillStyle = f; g.lineWidth = 7; g.strokeText(t, cx, cy); g.fillText(t, cx, cy); cell[id] = { r: [x / 1024, 1 - (y + H) / 640, (x + W) / 1024, 1 - y / 640], w: W / H }; x += W + 6; };
  for (const k in WORDS) put(k, ...WORDS[k]); for (const d of '0123456789+×') put(d, d, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, cell };
}
/* 五角星・衝撃の星・照準 */
const starG = (n, a, b, hex, z, k) => { for (let i = 0; i < n * 2; i++) { const p = (j) => { const q = j / (n * 2) * 6.2832 + 1.5708, r = j % 2 ? b : a; return [Math.cos(q) * r, Math.sin(q) * r, z]; }; k.tri([0, 0, z], p(i), p(i + 1), hex, { j: 0 }); } };
const burst = () => build((k) => { reB(k, 1.0, 0.62, '#ff7a2c', 0); reB(k, 0.82, 0.5, '#ffd84a', 0.02); reB(k, 0.56, 0.36, '#ffffff', 0.04); });
const reB = (k, a, b, hex, z) => { const N = 9, L = [1, 0.78, 1.12, 0.86, 1.05, 0.74, 1.15, 0.82, 0.95]; for (let i = 0; i < N * 2; i++) { const p = (j) => { const m = j % (N * 2), q = m / (N * 2) * 6.2832, r = m % 2 ? b : a * L[m / 2]; return [Math.cos(q) * r, Math.sin(q) * r, z]; }; k.tri([0, 0, z], p(i), p(i + 1), hex, { j: 0 }); } };
const dizzy = () => build((k) => { starG(5, 1, 0.44, '#c8791a', -0.08, k); starG(5, 0.86, 0.38, '#ffdf4e', 0, k); });
const ret = (s) => build((k) => { const arc = (a, b, h, z) => k.raw(new THREE.RingGeometry(a, b, 16, 1, s > 0 ? -0.95 : Math.PI - 0.95, 1.9).toNonIndexed(), h, 0, 0, z, { j: 0 }); arc(0.80, 1.06, '#0d1a24', 0); arc(0.86, 1.0, '#ffffff', 0.01); for (const y of [-0.35, 0, 0.35]) k.box(0.13, 0.05, 0.01, s * 0.70, y, 0.01, '#ffffff', { c: 0, j: 0 }); k.raw(new THREE.CircleGeometry(0.095, 10).toNonIndexed(), '#0d1a24', s * 0.02, 0, 0, { j: 0 }); k.raw(new THREE.CircleGeometry(0.06, 10).toNonIndexed(), '#ffffff', s * 0.02, 0, 0.01, { j: 0 }); });

export function buildFx(scene, bank, root) {
  const chunk = new Pool(scene, 210, new THREE.TetrahedronGeometry(1, 0), solid()), dust = new Pool(scene, 120, ice(1), solid()), spark = new Pool(scene, 130, new THREE.BoxGeometry(0.16, 0.16, 1.5), solid());
  const ringG = new THREE.LatheGeometry([[0.70, 0.02], [0.86, 0.03], [1, 0.05], [1.05, 0.20], [1.07, 0.36]].map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const ring = new Pool(scene, 16, ringG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: VERT.replace('varying vec4 vC;', 'varying vec4 vC; varying float vK;').replace('vC = aC;', 'vC = aC; vK = uv.y;'), fragmentShader: `${SKY} varying vec3 vW; varying vec4 vC; varying float vK; void main() { gl_FragColor = vec4(film(haze(vC.rgb * 1.4, vW)), vC.a * smoothstep(0., .45, vK) * smoothstep(1., .6, vK));\n#include <colorspace_fragment>\n}` }), 14);
  const beamG = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const BN = 14, bm = new Pool(scene, BN, beamG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U },
    vertexShader: 'attribute vec4 aC; varying vec3 vN, vW, vA; varying vec4 vC; varying float vL; void main() { vec4 p = instanceMatrix * vec4(position, 1.); vW = p.xyz; vN = mat3(instanceMatrix) * normal; vA = instanceMatrix[2].xyz; vL = position.z * length(vA); vC = aC; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `${SKY} varying vec3 vN, vW, vA; varying vec4 vC; varying float vL; void main() { vec3 V = normalize(cameraPosition - vW), A = normalize(vA); V = normalize(V - A * dot(V, A)); float f = max(dot(normalize(vN), V), 0.), q = .86 + .14 * sin(vL * 1.1 - uTime * 70.); vec3 c = mix(vC.rgb, vec3(1.), smoothstep(.55, .92, f) * .92); gl_FragColor = vec4(min(c * q * 1.15, 1.), vC.a * smoothstep(.02, .62, f));\n#include <colorspace_fragment>\n}` }), 16);
  /* 文字 */
  const { t: tex, cell } = atlas(), LN = 72, lg = new THREE.PlaneGeometry(1, 1), lu = new THREE.InstancedBufferAttribute(new Float32Array(LN * 4), 4), la = new THREE.InstancedBufferAttribute(new Float32Array(LN), 1); lg.setAttribute('aUV', lu); lg.setAttribute('aA', la);
  const lm = new THREE.InstancedMesh(lg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: tex } }, vertexShader: `attribute vec4 aUV; attribute float aA; varying vec2 vT; varying float vK; void main() { vec3 vW = (instanceMatrix * vec4(position, 1.)).xyz; vT = mix(aUV.xy, aUV.zw, uv); vK = aA; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); ${PULLZ} }`, fragmentShader: 'uniform sampler2D map; varying vec2 vT; varying float vK; void main() { vec4 c = texture2D(map, vT); gl_FragColor = vec4(c.rgb, c.a * vK);\n#include <colorspace_fragment>\n}' }), LN); lm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lm.frustumCulled = false; lm.count = 0; lm.renderOrder = 20; scene.add(lm); const words = [];
  /* 盾：目を中心にした球の一部。六角の模様と、当たった所から広がる波 */
  const sU = { ...U, uK: { value: 0 }, uJ: { value: 0 }, uHit: { value: new THREE.Vector4(0, 0, -1, 9) } }, shield = new THREE.Mesh(new THREE.SphereGeometry(11, 26, 16, -Math.PI / 2 - 0.92, 1.84, Math.PI / 2 - 0.50, 1.12), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: sU,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uK, uJ, uTime; uniform vec4 uHit; varying vec3 vP; float hex(vec2 p) { p = abs(p); return max(dot(p, vec2(.5, .8660254)), p.x); }
      void main() { vec3 d = normalize(vP); vec2 a = vec2(atan(d.x, -d.z), asin(d.y)), q = a * 9.5, r = vec2(1., 1.7320508), h = r * .5, s = mod(q, r) - h, t = mod(q - h, r) - h, g = dot(s, s) < dot(t, t) ? s : t; float e = smoothstep(.40, .50, hex(g)), edge = max(abs(a.x) / .90, abs(a.y - .06) / .52), rim = smoothstep(1., .9, edge), open = smoothstep(edge - .25, edge + .05, uK * 1.3);
      float l = acos(clamp(dot(d, uHit.xyz), -1., 1.)), w = exp(-pow((l - uHit.w * 1.7) * 9., 2.)) * exp(-uHit.w * 3.2), k = (.07 + e * .30 + smoothstep(.72, 1., edge) * .55 + w * 1.3 + .05 * sin(a.y * 60. - uTime * 6.)) * rim * open; vec3 c = mix(vec3(.30, .86, 1.), vec3(1., .82, .30), uJ); gl_FragColor = vec4(mix(c, vec3(1.), clamp(w + e * .25, 0., 1.)), clamp(k, 0., .9));\n#include <colorspace_fragment>\n}` })); shield.frustumCulled = false; shield.renderOrder = 15; shield.visible = false; root.add(shield);
  /* こぶしの軌跡 */
  const TN = 11, tg = new THREE.BufferGeometry(), tp = new Float32Array(2 * TN * 2 * 3), ta = new Float32Array(2 * TN * 2), ti = []; for (let f = 0; f < 2; f++) for (let i = 0; i < TN - 1; i++) { const a = (f * TN + i) * 2; ti.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } tg.setAttribute('position', new THREE.BufferAttribute(tp, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('aA', new THREE.BufferAttribute(ta, 1).setUsage(THREE.DynamicDrawUsage)); tg.setIndex(ti);
  const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float aA; varying float vA; void main() { vA = aA; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(mix(vec3(1., .72, .38), vec3(1.), vA), vA);\n#include <colorspace_fragment>\n}' })); trail.frustumCulled = false; trail.renderOrder = 13; trail.visible = false; scene.add(trail); const hist = [0, 1].map(() => ({ q: Array.from({ length: TN }, () => new V3()), k: 0 }));
  /* 行き先の光 */
  const goal = new THREE.Group(); goal.visible = false; scene.add(goal); const pil = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 26, 32, 1, true).translate(0, 13, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime }, vertexShader: 'varying vec2 vT; void main() { vT = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uTime; varying vec2 vT; void main() { float a = pow(1. - vT.y, 2.2) * (.42 + .22 * step(.5, fract(vT.x * 16. + vT.y * 3. - uTime * .35))) + smoothstep(.035, .0, vT.y) * .6; gl_FragColor = vec4(1., .78, .24, a);\n#include <colorspace_fragment>\n}' })); pil.renderOrder = 12; const arrow = new THREE.Mesh(build((k) => { k.cyl(2.4, 3.6, 0, 0, 0, '#ffc83a', { seg: 4, r2: 0.05, c: 0, rx: Math.PI, j: 0.05 }); }), glowMat()); goal.add(pil, arrow);
  bank.add('burst', burst(), 10, glowMat({ defines: { PULL: '.5' } }), { order: 18 }); bank.add('dizzy', dizzy(), 30, glowMat({ defines: { PULL: '.6' } })); bank.add('retL', ret(-1), 1, glowMat({ defines: { PULL: '.45' } }), { order: 19 }); bank.add('retR', ret(1), 1, glowMat({ defines: { PULL: '.45' } }), { order: 19 });

  const eye = new V3(), bursts = [], swirl = [], slots = Array.from({ length: 5 }, () => ({ used: false, on: false, a: new V3(), b: new V3(), w: 1, c: new THREE.Color('#ffb347') })); let t = 0;
  const col = (c) => (c?.isColor ? c : new THREE.Color(c)), facing = (p, roll = 0) => { M.lookAt(eye, p, UP); O.quaternion.setFromRotationMatrix(M); if (roll) O.rotateZ(roll); };
  const cache = new Map(), hex = (c) => { if (c?.isColor) return c; let q = cache.get(c); if (!q) cache.set(c, q = col(c)); return q; };
  const api = {
    eye, cell,
    debris(p, colors, n = 14, power = 8, size = 1) { for (let i = 0; i < n; i++) { const o = chunk.add(r2(1.3, 2.6)); o.p.copy(p); o.v.set(R() - 0.5, R() * 0.9 + 0.15, R() - 0.5).normalize().multiplyScalar(power * r2(0.4, 1.2)); o.p.addScaledVector(o.v, 0.05); o.s = size * r2(0.35, 1.25); o.c.copy(hex(colors[i % colors.length])); o.r = r2(3, 11); o.g = 0; o.k = 0; } },
    dust(p, n = 6, size = 3, spread = 5, color = '#e2cdb0') { for (let i = 0; i < n; i++) { const o = dust.add(r2(1.0, 1.9)), a = r2(0, 6.283); o.v.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(spread * r2(0.4, 1.1)); o.p.copy(p).addScaledVector(o.v, 0.12); o.v.y = r2(0.5, 2); o.s = size * r2(0.55, 1.1); o.c.copy(hex(color)); o.r = r2(0, 6); o.g = 0; o.k = 1.6; } },
    puff(p, n = 3, size = 2.2, color = '#fff6e4') { for (let i = 0; i < n; i++) { const o = dust.add(r2(0.45, 0.9)); o.v.set(R() - 0.5, R() - 0.2, R() - 0.5).multiplyScalar(size * 4.5); o.p.copy(p); o.s = size * r2(0.6, 1.1); o.c.copy(hex(color)); o.r = r2(0, 6); o.g = 0.12; o.k = 3; } },
    steam(p, size = 0.8) { const o = dust.add(r2(0.7, 1.3)); o.p.copy(p); o.v.set(r2(-1, 1), r2(2.5, 4.5), r2(-1, 1)); o.s = size * r2(0.6, 1.1); o.c.copy(hex('#ffffff')); o.r = r2(0, 6); o.g = 0.05; o.k = 0.8; },
    smoke(b) { const o = dust.add(r2(1.6, 2.8)); o.p.set(b.x + r2(-0.4, 0.4) * b.w, b.h * r2(0.5, 1), b.z + r2(-0.4, 0.4) * b.d); o.v.set(r2(-0.8, 1.6), r2(3, 5.5), r2(-0.8, 0.8)); o.s = r2(0.8, 1.7); o.c.copy(hex('#a29aa0')); o.r = r2(0, 6); o.g = 0; o.k = 0.3; },
    sparks(p, n = 12, power = 16, color = '#ffd36a', size = 1) { if (size > 0.1) size *= clamp(p.distanceTo(eye) / 17, 0.16, 1); for (let i = 0; i < n; i++) { const o = spark.add(r2(0.18, 0.5)); o.p.copy(p); o.v.set(R() - 0.5, R() - 0.32, R() - 0.5).normalize().multiplyScalar(power * r2(0.35, 1.2)); o.s = size * r2(0.6, 1.4); o.c.copy(hex(color)); o.g = 1; o.k = size; } },
    /* ためているとき、まわりから光が集まる */
    gather(p, color, size) { const o = spark.add(0.32); w.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(size); o.p.copy(p).add(w); o.v.copy(w).multiplyScalar(-3.1); o.s = 0.7; o.c.copy(hex(color)); o.g = 1; o.k = 0; },
    ring(p, r = 8, color = '#fff1c8', life = 0.6, a = 0.85) { const o = ring.add(life); o.p.copy(p); o.s = r; o.c.copy(hex(color)); o.k = a; },
    splash(p, n = 8, size = 1.4) { for (let i = 0; i < n; i++) { const o = chunk.add(r2(0.8, 1.6)), a = r2(0, 6.283); o.p.copy(p); o.p.y = SEA_Y + 0.3; o.v.set(Math.cos(a) * r2(1, 4.6), r2(6, 13), Math.sin(a) * r2(1, 4.6)).multiplyScalar(0.55 + size * 0.45); o.s = size * r2(0.22, 0.5); o.c.copy(hex(i % 3 ? '#e4f6fb' : '#9fd9ea')); o.r = r2(4, 12); o.g = 0.1; o.k = 1; } v.copy(p); v.y = SEA_Y + 0.8; for (let i = 0; i < Math.ceil(n / 3); i++) { const o = dust.add(r2(0.5, 0.95)); o.p.copy(v); o.v.set(r2(-3, 3), r2(3, 8), r2(-3, 3)).multiplyScalar(size * 0.7); o.s = size * r2(0.8, 1.6); o.c.copy(hex('#f4fcff')); o.r = r2(0, 6); o.g = 0.1; o.k = 2; } v.y = SEA_Y + 0.35; api.ring(v, 3.4 * size, '#ffffff', 0.9, 0.5); },
    wave(p, r) { for (let i = -4; i <= 4; i++) { const a = i * 0.17; v.set(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r); if (v.z < SEA_Z + 3) api.splash(v, 2, 1.6); else { v.y = 0.8; api.dust(v, 1, 2.8, 4, '#e9f4f4'); } } },
    /* 帽子（カニが頭にのせていた物）がはじけ飛ぶ */
    hat(k) { v.copy(k.mid).y += 2.4; api.debris(v, [['#ff7a3c', '#fbf6e9'], ['#d8372a', '#bfe9f5', '#ffc23d'], ['#fbf6e9', '#7a5a3c']][k.n.hat - 1], 9, 15, 0.7); },
    /* 当たり。power 0〜1 で星の大きさ、word で擬音 */
    hit(p, power, word, color) { bursts.push({ p: p.clone(), t: 0, s: 1.8 + power * 3.6, r: r2(0, 6), c: hex(color || '#ffffff') }); if (bursts.length > 8) bursts.shift(); if (word) { u.copy(p); const d = p.distanceTo(eye); if (d < 30) u.y = Math.max(p.y + 1.5, eye.y - 1.5 - d * 0.12); api.word(word, u, 2.1 + power * 2.6); } },      // 近くで足もとを打っても、文字は窓の高さに出す
    word(id, p, size = 3, rise = 1) { if (words.length > 9) words.shift(); words.push({ g: [[id, 0]], p: p.clone(), t: 0, life: 0.85, s: size, r: r2(-0.2, 0.2), rise, w: cell[id].w }); },
    score(p, n, combo) { const s = `+${n}`; let x = 0; const g = [...s].map((c) => { const a = cell[c].w * 0.70, q = [c, x + a / 2]; x += a; return q; }); if (combo > 1) { x += 0.25; for (const c of `×${combo}`) { const a = cell[c].w * 0.70; g.push([c, x + a / 2]); x += a; } } g.forEach((q) => { q[1] -= x / 2; }); if (words.length > 9) words.shift(); words.push({ g, p: p.clone(), t: 0, life: 1.15, s: 1.9, r: 0, rise: 2.6, w: x }); },
    stars(k, dur, big) { const o = swirl.find((s) => s.k === k); if (o) { o.t = dur; return; } swirl.push({ k, t: dur, a: R() * 6, big }); },
    /* 一瞬の光線 */
    beam(a, b, wide, color, life) { const o = bm.add(life); o.p.copy(a); o.v.copy(b); o.s = wide; o.c.copy(hex(color)); o.k = 0; },
    beam3() { const s = slots.find((o) => !o.used) || slots[0]; s.used = true; s.on = false; return { set(a, b, wide, color) { s.on = true; s.a.copy(a); s.b.copy(b); s.w = wide; if (color) s.c.copy(hex(color)); }, hide() { s.on = false; }, free() { s.on = s.used = false; } }; },
    shield, shieldHit(p, just) { root.worldToLocal(v.copy(p)).sub(shield.position).normalize(); sU.uHit.value.set(v.x, v.y, v.z, 0); sU.uJ.value = just ? 1 : 0; },
    goal(p) { goal.visible = !!p; if (p) goal.position.set(p.x, ground(p.x, p.z) + 0.3, p.z); },
    clear() { for (const q of [chunk, dust, spark, ring, bm]) q.n = 0; words.length = bursts.length = swirl.length = 0; goal.visible = false; slots.forEach((s) => { s.on = false; }); },
    update(dt, guardK = 0) {
      t += dt; shield.visible = guardK > 0.03; sU.uK.value = guardK; sU.uHit.value.w += dt; sU.uJ.value *= Math.exp(-dt * 1.6);
      chunk.run(dt, (o, k) => { o.v.y -= 24 * dt; o.p.addScaledVector(o.v, dt); const g = (o.k ? SEA_Y - 0.6 : ground(o.p.x, o.p.z) + o.s * 0.3); if (o.p.y < g) { if (o.k) o.t = o.life; o.p.y = g; o.v.y *= -0.34; o.v.x *= 0.62; o.v.z *= 0.62; o.r *= 0.6; } O.position.copy(o.p); O.rotation.set(o.t * o.r, o.t * o.r * 0.7, 0); O.scale.setScalar(o.s * Math.min(1, (1 - k) * 4)); });
      dust.run(dt, (o, k) => { o.v.multiplyScalar(Math.exp(-dt * o.k)); o.p.addScaledVector(o.v, dt); O.position.copy(o.p); O.rotation.set(o.r, o.r + o.t * 0.8, 0); O.scale.setScalar(o.s * Math.min(1, 0.35 + k * 5) * Math.sqrt(Math.max(0.0001, 1 - k * k))); });
      spark.run(dt, (o, k) => { o.v.y -= 16 * dt * o.k; o.p.addScaledVector(o.v, dt); O.position.copy(o.p); O.quaternion.setFromUnitVectors(Z, u.copy(o.v).normalize()); O.scale.setScalar(o.s * (1 - k * 0.9)); });
      ring.run(dt, (o, k) => { const e = 1 - (1 - k) * (1 - k); O.position.copy(o.p); O.rotation.set(0, 0, 0); O.scale.set(o.s * (0.15 + e * 0.95), o.s * 0.5 * (1 - k), o.s * (0.15 + e * 0.95)); o.g = o.k * (1 - k); });
      for (let i = bm.n - 1; i >= 0; i--) if (bm.it[i].k === 1) { const o = bm.it[i]; bm.it[i] = bm.it[--bm.n]; bm.it[bm.n] = o; }      // 出しっぱなしの光線は、毎回おきなおす
      slots.forEach((s) => { if (!s.on) return; const o = bm.add(1); o.p.copy(s.a); o.v.copy(s.b); o.s = s.w; o.c.copy(s.c); o.k = 1; });
      bm.run(dt, (o, k) => { O.position.copy(o.p); O.up.copy(UP); O.lookAt(o.v); const wd = o.k === 1 ? o.s : o.s * (1 - k * k); O.scale.set(wd, wd, Math.max(0.01, o.p.distanceTo(o.v))); o.g = o.k === 1 ? 1 : 1 - k * 0.4; });
      for (let i = words.length - 1; i >= 0; i--) { const o = words[i]; o.t += dt; if (o.t >= o.life) words.splice(i, 1); } for (let i = bursts.length - 1; i >= 0; i--) { const o = bursts[i]; o.t += dt; if (o.t > 0.17) bursts.splice(i, 1); } for (let i = swirl.length - 1; i >= 0; i--) { const o = swirl[i]; o.t -= dt; o.a += dt * 3.6; if (o.t <= 0 || !o.k.alive) swirl.splice(i, 1); }
      if (goal.visible) { arrow.position.y = 11 + Math.sin(t * 3.4) * 1.1; arrow.rotation.y = t * 1.7; }
    },
    /* 顔のほうを向く物は、描く直前に目の位置から向きを決める */
    draw(camPos, fists) {
      eye.copy(camPos); let n = 0; const E = lm.instanceMatrix.array;
      for (const o of words) {
        const k = o.t / o.life, pop = o.t < 0.09 ? 0.4 + o.t / 0.09 * 0.9 : 1.3 - Math.min(1, (o.t - 0.09) / 0.1) * 0.3, d = Math.max(6, o.p.distanceTo(eye)), s = o.s * pop * (0.42 + d * 0.036); O.position.copy(o.p).lerp(eye, 0.12); O.position.y += o.rise * o.t * (0.6 + d * 0.03); facing(O.position, o.r); w.set(1, 0, 0).applyQuaternion(O.quaternion); v.copy(O.position);
        for (const [id, x] of o.g) { if (n >= LN) break; const q = cell[id]; O.position.copy(v).addScaledVector(w, x * s); O.scale.set(q.w * s, s, 1); O.updateMatrix(); O.matrix.toArray(E, n * 16); lu.setXYZW(n, ...q.r); la.setX(n, Math.min(1, (1 - k) * 4)); n++; }
      }
      lm.count = n; lm.visible = n > 0; if (n) lm.instanceMatrix.needsUpdate = lu.needsUpdate = la.needsUpdate = true;
      for (const o of bursts) { const k = o.t / 0.17, d = Math.max(6, o.p.distanceTo(eye)); O.position.copy(o.p); facing(o.p, o.r); O.scale.setScalar(o.s * (0.5 + d * 0.028) * (0.55 + 0.55 * Math.sin(Math.min(1, k * 1.25) * 2.2))); O.updateMatrix(); bank.put('burst', O.matrix, o.c.r, o.c.g, o.c.b); }
      for (const o of swirl) { const k = o.k, h = k.n.head ? k.n.head.getWorldPosition(u) : u.copy(k.mid), s = k.boss ? 1.05 : 0.6, r = k.boss ? 5.4 : 2.7; h.y += k.boss ? 6.2 : 2.6; for (let i = 0; i < 5; i++) { const a = o.a + i * 1.2566; O.position.set(h.x + Math.cos(a) * r, h.y + Math.sin(a * 2) * 0.4, h.z + Math.sin(a) * r); facing(O.position, Math.sin(t * 5 + i) * 0.4); O.scale.setScalar(s); O.updateMatrix(); bank.put('dizzy', O.matrix, 1, 1, 1); } }
      /* 軌跡 */
      let any = false; hist.forEach((h, f) => { const F = fists[f], p = F.world; for (let i = TN - 1; i > 0; i--) h.q[i].copy(h.q[i - 1]); h.q[0].copy(p); const want = F.away ? 0 : clamp((F.speed - 13) / 18, 0, 1) * 0.62; h.k += (want - h.k) * 0.35; if (h.k > 0.02) any = true; for (let i = 0; i < TN; i++) { const j = (f * TN + i) * 2, a = h.q[i], b = h.q[Math.min(TN - 1, i + 1)], c = h.q[Math.max(0, i - 1)]; v.copy(c).sub(b); w.copy(eye).sub(a); u.crossVectors(v, w); const l = u.length(), wd = l > 1e-5 ? 1.35 * (1 - i / TN) / l : 0; u.multiplyScalar(wd); tp[j * 3] = a.x + u.x; tp[j * 3 + 1] = a.y + u.y; tp[j * 3 + 2] = a.z + u.z; tp[j * 3 + 3] = a.x - u.x; tp[j * 3 + 4] = a.y - u.y; tp[j * 3 + 5] = a.z - u.z; ta[j] = ta[j + 1] = h.k * Math.pow(1 - i / (TN - 1), 1.4); } });
      trail.visible = any; if (any) { tg.attributes.position.needsUpdate = tg.attributes.aA.needsUpdate = true; }
    },
    /* 照準。i=0 が左の「(」、1 が右の「)」。両手を同じ所へ向けると丸になる */
    reticle(i, p, lock, ready, k) { const d = p.distanceTo(eye); O.position.copy(p); facing(p, lock ? Math.sin(t * 7) * 0.06 : 0); O.scale.setScalar(d * 0.034 * (lock ? 0.86 : 1.12 - 0.34 * k)); O.updateMatrix(); const a = lock ? [1, 0.42, 0.08] : ready ? [0.45, 0.95, 1] : [1, 0.98, 0.9]; bank.put(i ? 'retR' : 'retL', O.matrix, ...a); },
  };
  shield.position.y = 20; return api;
}
