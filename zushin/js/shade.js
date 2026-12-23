// 光と空気。ほとんどの物を1種類の素材で描き、空・もや・影・つやの色を時刻でそろえる
//   町の影   … 町がこわれたときだけ描き直す1枚（2048）
//   動く影   … ロボと怪獣。毎フレーム描く1枚（1024）
//   操縦席の影… 窓わくごしの日差し。旋回すると床や手の上を動く（512）
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), lin = (hex, k = 1) => { const c = new THREE.Color(hex); return V(c.r * k, c.g * k, c.b * k); };
// az: 正面（海）を0°として右回り、el: 高さ
const PAL = {
  morning: { az: -48, el: 38, sun: ['#fff0d6', 2.5], top: '#3a86cc', mid: '#8fcdea', low: '#e3f1ea', glow: ['#fff3cf', 0.5], up: ['#b9d9ee', 0.95], down: ['#c0ab8c', 0.5], fog: 1050, night: 0, ex: 0.86, sea: '#1f8ea3', cloud: '#ffffff' },
  dusk: { az: -44, el: 22, sun: ['#ffb271', 3.1], top: '#4c57a0', mid: '#dd8a9b', low: '#ffcb8f', glow: ['#ffb765', 1.0], up: ['#c5a5c9', 0.78], down: ['#a0715e', 0.5], fog: 680, night: 0.35, ex: 0.88, sea: '#2f6f92', cloud: '#ffc4a8' },
  evening: { az: -36, el: 15, sun: ['#ff8a55', 3.0], top: '#3b3d84', mid: '#c56a86', low: '#ff9d64', glow: ['#ff9145', 1.35], up: ['#a386bb', 0.7], down: ['#8d5c58', 0.45], fog: 560, night: 0.6, ex: 0.9, sea: '#33557f', cloud: '#ef8f88' },
  night: { az: 40, el: 46, sun: ['#a9c2ff', 1.0], top: '#0a1130', mid: '#1b2659', low: '#4a4380', glow: ['#aebcff', 0.16], up: ['#5468ad', 0.52], down: ['#43375a', 0.42], fog: 460, night: 1, ex: 1.12, sea: '#12244c', cloud: '#39407a' },
  storm: { az: 14, el: 30, sun: ['#c7c4ea', 0.9], top: '#262b50', mid: '#4d4c7c', low: '#8b6f92', glow: ['#ffb9a0', 0.3], up: ['#7f80b4', 0.68], down: ['#544763', 0.42], fog: 380, night: 0.8, ex: 1.02, sea: '#27406b', cloud: '#4b4a78' },
  dawn: { az: 14, el: 13, sun: ['#ffc78c', 3.3], top: '#5a82c4', mid: '#f0a9a6', low: '#ffe1a3', glow: ['#ffe9ae', 1.6], up: ['#dcbcc9', 0.86], down: ['#b98a70', 0.52], fog: 820, night: 0.15, ex: 0.9, sea: '#3f8fa8', cloud: '#ffd9bd' },
  hero: { az: -142, el: 34, sun: ['#ffc083', 3.2], top: '#4a5cab', mid: '#c98bb0', low: '#ffcfa0', glow: ['#ffd9a0', 0.5], up: ['#c9afd4', 0.82], down: ['#a87a63', 0.5], fog: 720, night: 0.45, ex: 0.88, sea: '#31698f', cloud: '#ffc9b4' },
};
export const U = {
  uSun: { value: V(0, 1, 0) }, uSunC: { value: V(1, 1, 1) }, uTop: { value: V(0, 0, 0) }, uMid: { value: V(0, 0, 0) }, uLow: { value: V(0, 0, 0) }, uGlowC: { value: V(0, 0, 0) }, uUp: { value: V(0, 0, 0) }, uDown: { value: V(0, 0, 0) },
  uSea: { value: V(0, 0, 0) }, uCloud: { value: V(0, 0, 0) }, uFogD: { value: 600 }, uNight: { value: 0 }, uEx: { value: 1 }, uTime: { value: 0 },
  uShS: { value: null }, uSM: { value: new THREE.Matrix4() }, uShD: { value: null }, uDM: { value: new THREE.Matrix4() }, uShC: { value: null }, uCM: { value: new THREE.Matrix4() },
  uCabI: { value: new THREE.Matrix4() }, uPower: { value: 1 }, uAlarm: { value: 0 }, uFlash: { value: 0 },
};
const read = (n) => { const p = PAL[n], a = p.az * Math.PI / 180, e = p.el * Math.PI / 180; return { uSun: V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)), uSunC: lin(...p.sun), uTop: lin(p.top), uMid: lin(p.mid), uLow: lin(p.low), uGlowC: lin(...p.glow), uUp: lin(...p.up), uDown: lin(...p.down), uSea: lin(p.sea), uCloud: lin(p.cloud), uFogD: p.fog, uNight: p.night, uEx: p.ex }; };
/* 時刻を a から b へ k だけ進めた空にする */
export function setSky(a, b = a, k = 0) {
  const p = read(a), q = read(b);
  for (const n in p) if (p[n].isVector3) U[n].value.copy(p[n]).lerp(q[n], k); else U[n].value = p[n] + (q[n] - p[n]) * k;
  U.uSun.value.normalize();
}

export const SKY = /* glsl */`
uniform vec3 uSun, uSunC, uTop, uMid, uLow, uGlowC, uUp, uDown; uniform float uFogD, uNight, uEx, uTime;
vec3 sky(vec3 d) {
  float e = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(uLow, uMid, smoothstep(0., .20, e)); c = mix(c, uTop, smoothstep(.12, .72, e));
  return c + uGlowC * (pow(s, 6.) * .24 + pow(s, 48.) * .42);
}
vec3 haze(vec3 o, vec3 w) { vec3 d = w - cameraPosition; float l = length(d); d /= l; float f = 1. - exp(-pow(l / uFogD, 1.35)); return mix(o, sky(vec3(d.x, max(d.y, 0.) * .5 + .015, d.z)), f * .94); }
vec3 film(vec3 x) { x *= uEx; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
`;
const LIT = /* glsl */`
uniform highp sampler2DShadow uShS, uShD, uShC; varying vec3 vW, vN, vC, vS, vD; varying vec4 vA; varying vec3 vI;
float tap(highp sampler2DShadow m, vec3 s, float bias) { return s.x < .004 || s.x > .996 || s.y < .004 || s.y > .996 || s.z > 1. ? 1. : texture(m, vec3(s.xy, s.z - bias)); }
`;
const VERT = /* glsl */`
attribute vec4 tint, aux; uniform mat4 uSM, uDM, uCM, uCabI;
varying vec3 vW, vN, vC, vS, vD; varying vec4 vA; varying vec3 vI;
#ifdef BLD
attribute vec4 aDim; attribute vec3 aCol; attribute vec3 aSt; varying vec3 vL, vLn, vSt; varying vec4 vDim;
#endif
#ifdef SWAY
uniform float uTime;
#endif
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; vI = vec3(0., 1., 1.);
  #ifdef USE_INSTANCING
  mat3 im = mat3(instanceMatrix); p = instanceMatrix * p; n = im * (n / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
  #endif
  #ifdef USE_INSTANCING_COLOR
  vI = instanceColor;
  #endif
  p = modelMatrix * p; vW = p.xyz; vN = normalize(mat3(modelMatrix) * n); vC = pow(tint.rgb, vec3(2.2)); vA = aux;
  #ifdef BLD
  vL = position * aDim.xyz; vLn = normal; vDim = aDim; vSt = aSt; vC *= mix(vec3(1.), aCol, tint.a);
  #endif
  #ifdef CAB
  vS = (uCM * p).xyz; vD = (uCabI * p).xyz;
  #else
  vS = (uSM * vec4(p.xyz + vN * .26, 1.)).xyz; vD = (uDM * vec4(p.xyz + vN * .13, 1.)).xyz;
  #endif
  gl_Position = projectionMatrix * viewMatrix * p;
}`;
// vA = (まわりの明るさ, つや, 光る強さ, 夜だけ光る)  vI = (白く光る量, 明るさ, 光る強さの倍率)
const FRAG = /* glsl */`
${SKY}${LIT}
#ifdef CAB
uniform float uPower, uAlarm, uFlash;
#endif
#ifdef BLD
varying vec3 vL, vLn, vSt; varying vec4 vDim;
float h1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float bar(float x, float a, float b, float w) { return clamp((x - a) / w + .5, 0., 1.) * clamp((b - x) / w + .5, 0., 1.); }
/* 壁1枚ごとに、窓が半端に切れないよう割りつける。戻り値は (窓, 明かり, 店の帯, ひさし) */
vec4 facade(out float seedW, out float depth) {
  bool xf = abs(vLn.x) > .5; float u = xf ? vL.z : vL.x, W = xf ? vDim.z : vDim.x, H = vDim.y * (vSt.x > 2.5 ? .6 : 1.), y = vL.y; u += W * .5; depth = 0.;
  float fu = fwidth(u) + .001, fy = fwidth(y) + .001, st = vSt.x;
  float base = st > 2.5 ? .6 : 4.0, nx = max(1., floor((W - 1.) / (st > .5 && st < 1.5 ? 4.2 : 2.5))), ny = max(1., floor((H - base - 1.1) / 3.1));
  float cw = (W - 1.) / nx, ch = (H - base - 1.1) / ny, cx = (u - .5) / cw, cy = (y - base) / ch; vec2 id = vec2(floor(cx), floor(cy)), f = vec2(fract(cx) * cw, fract(cy) * ch);
  float in1 = step(0., cx) * step(cx, nx) * step(0., cy) * step(cy, ny), mx = st > .5 && st < 1.5 ? .28 : st > 1.5 && st < 2.5 ? .72 : .52;
  float w = bar(f.x, mx, cw - mx, fu) * bar(f.y, .85, ch - .62, fy) * in1; float far = smoothstep(.25, 1.1, max(fu / cw, fy / ch)); w = mix(w, .36 * in1, far);
  seedW = h1(vec3(id + vec2(xf ? 17. : 3.), floor(vDim.w * 97. + .5) + floor((vLn.x + vLn.z) * 2. + .5) * 7.));      /* 棟の番号は整数にしてから使う（わずかな誤差で窓がざらつくのを防ぐ）*/
  depth = bar(f.y, ch - .92, ch - .62, fy) * bar(f.x, mx, cw - mx, fu) * in1 * (1. - far);
  float shop = st > 2.5 ? 0. : bar(y, .35, 2.7, fy) * bar(fract(u / 3.4) * 3.4, .22, 3.18, fu), awn = st > 2.5 ? 0. : bar(y, 2.85, 3.65, fy); return vec4(w, step(mix(.93, .42, uNight), seedW), shop, awn);
}
#endif
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), c = vC; float ao = vA.x, gl = vA.y, em = vA.z * mix(1., uNight, vA.w) * vI.z, burn = 0.;
  #ifdef BLD
  float wet = 0.;
  if (abs(vLn.y) < .5 && vSt.z < .5) {
    float sd, dp; vec4 f = facade(sd, dp); vec3 glass = mix(vec3(.030, .045, .075), vec3(.10, .13, .17), sd * .6), warm = mix(vec3(1.0, .62, .26), vec3(.85, .92, 1.), step(.86, fract(sd * 7.31)));
    vec3 trim = vC * 1.22 + .03, aw = .5 + .5 * cos(6.2831 * (vDim.w * 3.7 + vec3(0., .33, .67))); aw = mix(aw, vec3(.9), step(.5, fract((abs(vLn.x) > .5 ? vL.z : vL.x) * .62)) * .75);
    c = mix(c, trim, bar(vL.y, vDim.y - .95, vDim.y + 9., .05) * .9); c = mix(c, aw * .62, f.w); c = mix(c, glass, max(f.x, f.z)); c *= 1. - dp * .55; gl = max(gl, max(f.x, f.z) * .9);
    float lamp = (f.x * f.y * mix(.22, 1., uNight) + f.z * mix(.05, .85, uNight) * (.55 + .45 * smoothstep(.4, 2.6, vL.y))) * (1. - vSt.y); c = mix(c, warm, clamp(lamp, 0., 1.) * .9); em += lamp * mix(.30, .46, uNight);
    ao *= mix(.50, 1., smoothstep(-1., 11., vL.y)); wet = 1.;
  }
  else if (vLn.y > .95) {      // 平らな屋上：ふちの立ち上がりと、内側の色
    vec2 e = vDim.xz * .5 - abs(vL.xz); float m = min(e.x, e.y), w = fwidth(m) + .001, s = vDim.w; vec3 r = s < .3 ? vec3(.36, .37, .34) : s < .52 ? vec3(.20, .30, .23) : s < .72 ? vec3(.40, .20, .14) : s < .92 ? vec3(.17, .18, .20) : vec3(.05, .38, .50);
    c = mix(r * mix(.55, 1., smoothstep(.5, 1.7, m)), vC * 1.15 + .04, 1. - smoothstep(.55 - w, .55 + w, m)); gl = s > .92 ? .9 : .05;
  } else if (vLn.y > .3) {     // かわら屋根
    float s = vDim.w, w = fwidth(vL.y) / .5; vec3 r = s < .34 ? vec3(.42, .13, .06) : s < .6 ? vec3(.07, .14, .24) : s < .8 ? vec3(.06, .07, .09) : vec3(.07, .20, .14); c = r * (1. - .34 * (1. - smoothstep(.1, .35, fract(vL.y / .5))) * (1. - smoothstep(.2, .8, w))); gl = .25;
  }
  burn = vSt.y * (.55 + .45 * step(.5, fract(sin(dot(floor(vL.xyz * .7), vec3(12.9, 78.2, 37.7))) * 4375.5))); c = mix(c, vec3(.035, .030, .035), burn * .8);
  #endif
  float nl = max(dot(N, uSun), 0.), fr = pow(1. - max(dot(N, V), 0.), 4.); vec3 o;
  #ifdef CAB
  /* 操縦席：窓から入る空の明かり（焼きつけ）＋日差し＋計器の明かり */
  float sh = tap(uShC, vS, .004); vec3 l = vD, q = l - vec3(-.52, -.40, -.52), r = l - vec3(.52, -.36, -.56);
  vec3 L = (mix(uUp, uMid, .35) * 1.35 + uLow * .25) * ao + vec3(.052, .050, .058) + uSunC * nl * sh * .8;
  L += uPower * (vec3(.42, .95, .85) * .055 / (.05 + dot(q, q)) + vec3(1., .74, .42) * .050 / (.05 + dot(r, r))) * (.25 + .75 * ao) * mix(.28, 1., uNight);
  L += vec3(1.3, .16, .08) * uAlarm * (.25 + ao * .5) + vec3(1.6, 1.2, .8) * uFlash * ao;
  o = c * L + sky(reflect(-V, N)) * gl * (.025 + .30 * fr) * ao; em *= mix(.12, 1., uPower);
  #else
  float sh = min(tap(uShS, vS, .00045), tap(uShD, vD, .0016)); vec3 L = mix(uDown, uUp, N.y * .5 + .5) * ao * mix(.80, 1., sh) + uSunC * nl * sh;
  o = c * L * vI.y + sky(reflect(-V, N)) * gl * (.035 + .42 * fr) * ao * vI.y;
  #ifdef RIM
  o += (uUp * .5 + uGlowC * .5) * fr * .32 * (.35 + .65 * max(N.y * .5 + .5, 0.));
  #endif
  #endif
  o += c * em * 1.9; o = mix(o, vec3(1.9, 1.75, 1.5), vI.x);
  #ifndef CAB
  o = haze(o, vW);
  #endif
  gl_FragColor = vec4(film(o), 1.);
  #include <colorspace_fragment>
}`;
export const lit = (defs = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: U, defines: defs, ...o });

/* 光る面だけの素材。強さは vI.z と頂点色 */
export const glowMat = (o = {}) => new THREE.ShaderMaterial({
  uniforms: { ...U }, ...o,
  vertexShader: 'attribute vec4 tint; varying vec3 vC, vW; void main() { vec4 p = vec4(position, 1.); vec3 k = vec3(1.);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\n#ifdef USE_INSTANCING_COLOR\nk = instanceColor;\n#endif\np = modelMatrix * p; vW = p.xyz; vC = pow(tint.rgb, vec3(2.2)) * k; gl_Position = projectionMatrix * viewMatrix * p;\n#ifdef PULL\nvec4 z = projectionMatrix * viewMatrix * vec4(mix(cameraPosition, p.xyz, PULL), 1.); gl_Position.z = z.z / z.w * gl_Position.w;\n#endif\n}',
  fragmentShader: `${SKY} varying vec3 vC, vW; void main() { vec3 c = haze(vC, vW); gl_FragColor = vec4(min(c, vec3(1.)), 1.);\n#include <colorspace_fragment>\n}`,
});
/* 絵（キャンバス）を板に貼る素材。明るさは時刻に左右されない */
export const picMat = (tex, o = {}) => new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false, ...o });

/* 空のドーム。いちばん奥に描く */
export function skyDome() {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...U },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `${SKY} varying vec3 vD; float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() { vec3 d = normalize(vD); vec3 c = sky(d); float s = dot(d, uSun);
      float disc = smoothstep(.99885, .99900, s); vec3 q = normalize(uSun + vec3(.022, .012, 0.)); disc *= mix(1., smoothstep(.9991, .9989, dot(d, q)), step(.9, uNight));
      c = mix(c, mix(vec3(2.6, 2.2, 1.5), vec3(1.7, 1.75, 1.6), step(.9, uNight)), disc); gl_FragColor = vec4(film(c) + (h2(gl_FragCoord.xy) - .5) / 255., 1.);
      #include <colorspace_fragment>
    }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}

/* ---- 影 ---- */
export const CAST = 10, CABIN = 11;     // 影をおとす物のレイヤー。1番と2番は、VRで左目用・右目用に使われるので使わない
const depthOnly = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, vertexShader: 'void main() { vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: 'void main() { gl_FragColor = vec4(1.); }' });
export class Shadow {
  constructor(size, w, h, depth, layer, tex, mat) {
    const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.magFilter = d.minFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: d, generateMipmaps: false }); U[tex].value = d; this.M = U[mat].value; this.size = size; this.w = w; this.h = h; this.far = depth;
    this.cam = new THREE.OrthographicCamera(-w, w, h, -h, 0.05, depth); this.cam.layers.set(layer); this.r = new THREE.Vector3(); this.u = new THREE.Vector3(); this.p = new THREE.Vector3();
  }
  /* 中心 p を太陽の向きから見る。テクセルの境目に合わせて、動いてもちらつかせない */
  aim(p, sun, up) {
    const c = this.cam; c.up.copy(up || THREE.Object3D.DEFAULT_UP); c.position.copy(p).addScaledVector(sun, this.far * 0.5); c.lookAt(p); c.updateMatrixWorld(true);
    const e = c.matrixWorld.elements, tx = 2 * this.w / this.size, ty = 2 * this.h / this.size; this.r.set(e[0], e[1], e[2]); this.u.set(e[4], e[5], e[6]);
    if (!up) { const x = c.position.dot(this.r), y = c.position.dot(this.u); c.position.addScaledVector(this.r, Math.round(x / tx) * tx - x).addScaledVector(this.u, Math.round(y / ty) * ty - y); c.updateMatrixWorld(true); }
    c.updateProjectionMatrix(); this.M.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
  render(r, scene) {
    const xr = r.xr.enabled, rt = r.getRenderTarget(), m = scene.overrideMaterial, au = scene.matrixWorldAutoUpdate; r.xr.enabled = false; scene.overrideMaterial = depthOnly; scene.matrixWorldAutoUpdate = false;
    r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(scene, this.cam); r.setRenderTarget(rt); scene.overrideMaterial = m; scene.matrixWorldAutoUpdate = au; r.xr.enabled = xr;
  }
}
export const cast = (o, layer = CAST) => { o.traverse((m) => { if (m.isMesh) m.layers.enable(layer); }); return o; };

/* ---- 焼きつけ：いろいろな向きから見て、どれだけ空が見えるかを頂点の明るさにする ---- */
export function bakeAO(r, parts, o = {}) {      // parts: [[geometry, Matrix4], …]
  const gl = r.getContext(); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
  const box = new THREE.Box3(), bb = new THREE.Box3(), occ = new THREE.Scene(), dm = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  for (const [g, M] of parts) { const m = new THREE.Mesh(g, dm); m.matrixAutoUpdate = false; m.matrix.copy(M); m.frustumCulled = false; occ.add(m); g.computeBoundingBox(); box.union(bb.copy(g.boundingBox).applyMatrix4(M)); }
  occ.updateMatrixWorld(true); const mid = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2 * 1.02, N = parts.reduce((s, [g]) => s + g.attributes.position.count, 0), W = 512, H = Math.ceil(N / W), D = o.res || 512, eps = R * (o.eps || 0.010);
  const dt = new THREE.DepthTexture(D, D, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.magFilter = dt.minFilter = THREE.LinearFilter;
  const rd = new THREE.WebGLRenderTarget(D, D, { depthTexture: dt }), acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.01, R * 2 + 0.02), one = new THREE.Camera(), X = { sh: { value: dt }, M: { value: new THREE.Matrix4() }, d: { value: new THREE.Vector3() }, w: { value: 1 }, sz: { value: new THREE.Vector2(W, H) }, eps: { value: eps } };
  const pts = new THREE.Scene(); let base = 0;
  for (const [g, M] of parts) {
    const m = new THREE.ShaderMaterial({ transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, uniforms: { ...X, base: { value: base }, T: { value: M } },
      vertexShader: 'uniform mat4 M, T; uniform vec3 d; uniform vec2 sz; uniform float base, eps; varying vec3 vS; varying float vD; void main() { float i = float(gl_VertexID) + base; gl_Position = vec4((mod(i, sz.x) + .5) / sz.x * 2. - 1., (floor(i / sz.x) + .5) / sz.y * 2. - 1., 0., 1.); gl_PointSize = 1.; vec3 n = normalize(mat3(T) * normal), p = (T * vec4(position, 1.)).xyz + n * eps * 1.6 + d * eps; vS = (M * vec4(p, 1.)).xyz; vD = dot(n, d); }',
      fragmentShader: 'uniform highp sampler2DShadow sh; uniform float w; varying vec3 vS; varying float vD; void main() { float k = max(vD, 0.) * w, l = texture(sh, vec3(vS.xy, vS.z)); gl_FragColor = vec4(k * l, k, 0., 0.); }' });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); const P = new THREE.Points(q, m); P.frustumCulled = false; pts.add(P); base += g.attributes.position.count;
  }
  const xr = r.xr.enabled, rt = r.getRenderTarget(), auto = r.autoClear, col = new THREE.Color(), al = r.getClearAlpha(); r.getClearColor(col); r.xr.enabled = false; r.autoClear = false; r.setClearColor(0, 0); r.setRenderTarget(acc); r.clear(true, false, false);
  const n = o.dirs || 40, lowest = o.low ?? -0.55;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * (1 - lowest), a = i * 2.39996, s = Math.sqrt(Math.max(0, 1 - y * y)), d = X.d.value.set(Math.cos(a) * s, y, Math.sin(a) * s);
    X.w.value = o.weight ? o.weight(d) : y > 0 ? 1 : 0.45; if (X.w.value <= 0) continue;
    cam.up.set(0, Math.abs(y) > 0.95 ? 0 : 1, Math.abs(y) > 0.95 ? 1 : 0); cam.position.copy(mid).addScaledVector(d, R + 0.01); cam.lookAt(mid); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    X.M.value.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    r.setRenderTarget(rd); r.clear(true, true, false); r.render(occ, cam); r.setRenderTarget(acc); r.render(pts, one);
  }
  const px = new Uint16Array(W * H * 4); r.readRenderTargetPixels(acc, 0, 0, W, H, px);
  let k = 0; const f = THREE.DataUtils.fromHalfFloat, lo = o.min ?? 0.22;
  for (const [g] of parts) { const A = g.attributes.aux; for (let i = 0; i < A.count; i++, k += 4) { const t = f(px[k + 1]), v = t > 0 ? f(px[k]) / t : 1; A.array[i * 4] = Math.round(255 * (lo + (1 - lo) * Math.min(1, Math.pow(v, o.pow || 0.8) * (o.gain || 1.08)))); } A.needsUpdate = true; }
  r.setRenderTarget(rt); r.autoClear = auto; r.setClearColor(col, al); r.xr.enabled = xr; pts.children.forEach((p) => { p.material.dispose(); p.geometry.dispose(); }); rd.dispose(); acc.dispose(); dt.dispose(); dm.dispose();
  return true;
}
