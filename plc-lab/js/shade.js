// 絵づくりの土台。Quest 2 で軽く動くよう、ほぼすべての物を1つの素材で描く
//   ・部屋の明るさと置いた物の影は、起動のときに一度だけGPUで計算して、頂点と床に焼きつける
//   ・動く物（ロボット・ワーク・手）の影だけ、毎フレーム描く
//   ・つやは、天井の照明が映りこむ様子を式で計算する（画像は使わない）
import * as THREE from 'three';
import { HALL } from './layout.js';

export const SUN = new THREE.Vector3(-0.42, 1, 0.5).normalize();
const SH = 1024;
const LIGHT = {
  uSun: { value: SUN }, uSunC: { value: new THREE.Color(1.0, 0.89, 0.7).multiplyScalar(1.2) }, uSky: { value: new THREE.Color(0.86, 0.9, 0.92).multiplyScalar(0.8) }, uGnd: { value: new THREE.Color(0.40, 0.47, 0.42).multiplyScalar(0.72) },
  uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uMap: { value: null }, uH: { value: HALL.h - 0.35 }, uFog: { value: new THREE.Color(0.72, 0.76, 0.72) }, uDim: { value: 1 },
};
const COMMON = /* glsl */`
uniform vec3 uSun, uSunC, uSky, uGnd, uFog; uniform float uH, uDim; uniform highp sampler2DShadow uSh;
varying vec3 vW, vN, vS;
float shade() { vec3 s = vS; if (s.x < .01 || s.x > .99 || s.y < .01 || s.y > .99) return 1.; return texture(uSh, vec3(s.xy, s.z - .0016)); }
/* 点 p から r の向きに見える工場：天井の蛍光灯、窓、壁、床 */
vec3 hall(vec3 p, vec3 r, float k) {
  float up = smoothstep(-.06 - k * .3, .10 + k * .3, r.y);
  float t = (uH - p.y) / max(r.y, .045); vec2 q = p.xz + r.xz * t;
  float w = mix(.10, 1.0, k), d = abs(fract(q.y / 2.6 + .5) - .5) * 2.6, e = abs(fract(q.x / 3.4 + .5) - .5) * 3.4;
  float s = (1. - smoothstep(w * .5, w * 1.1 + .05, d)) * (1. - smoothstep(1.25 - w * .3, 1.25 + w * .5, e));
  float in1 = (1. - smoothstep(8.2, 9.0, abs(q.x))) * (1. - smoothstep(6.0, 6.8, abs(q.y + .8)));
  vec3 wall = mix(vec3(.62, .66, .60), vec3(1.15, 1.25, 1.3), smoothstep(.16, .3, r.y) * (1. - smoothstep(.42, .7, r.y)));
  vec3 c = mix(wall, vec3(.42, .46, .46) + vec3(3.4, 3.3, 3.0) * s * mix(1., .55, k), in1);
  return mix(vec3(.17, .25, .21), c, up);
}
vec3 film(vec3 x) { x *= uDim; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
`;
const VERT = /* glsl */`
attribute vec3 tint; attribute vec4 aux; attribute vec2 uvl;
#ifdef INST_TINT
attribute vec3 itint;
#endif
uniform mat4 uShM; varying vec3 vW, vN, vS, vC; varying vec4 vA; varying vec2 vU;
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  p = modelMatrix * p; vW = p.xyz; vN = mat3(modelMatrix) * n; vC = pow(tint, vec3(2.2)); vA = aux; vU = uvl;
  #ifdef INST_TINT
  vC = mix(vC, vC * itint, step(.5, aux.w)); vA.w = 0.;
  #endif
  vS = (uShM * p).xyz; gl_Position = projectionMatrix * viewMatrix * p;
}`;
// aux = (まわりの明るさ, 日なた, つや, 金属)
const FRAG = /* glsl */`
uniform sampler2D uMap; varying vec3 vC; varying vec4 vA; varying vec2 vU;
${COMMON}
#ifdef GLOW
uniform vec3 uGlow;
#endif
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), c = vC;
  vec4 m = texture2D(uMap, max(vU, 0.)); c = mix(c, m.rgb, m.a * step(0., vU.x));
  float ao = vA.x, sh = shade(), sun = max(dot(N, uSun), 0.) * vA.y * sh, k = 1. - vA.z;
  vec3 L = mix(uGnd, uSky, N.y * .5 + .5) * ao * mix(.86, 1., sh) + uSunC * sun;
  float f = pow(1. - max(dot(N, V), 0.), 5.); vec3 R = hall(vW, reflect(-V, N), k);
  vec3 o = mix(c * L, c * R * mix(.55, 1.05, ao), vA.w * .85) + R * (.04 + .5 * f) * vA.z * ao * (1. - vA.w * .6);
  #ifdef GLOW
  o += uGlow;
  #endif
  gl_FragColor = vec4(film(o), 1.);
  #include <colorspace_fragment>
}`;
export function lab(o = {}) {
  const u = { ...LIGHT }; if (o.glow) u.uGlow = { value: new THREE.Color(0, 0, 0) };
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines: { ...(o.inst ? { INST_TINT: 1 } : {}), ...(o.glow ? { GLOW: 1 } : {}) }, side: o.side || THREE.FrontSide });
}
/* 床：塗り床のつや。照明が映り、頭を動かすと動く */
export function floorMat() {
  return new THREE.ShaderMaterial({
    uniforms: { ...LIGHT, uBake: { value: null }, uA: { value: new THREE.Vector4(HALL.x0, HALL.z0, HALL.x1 - HALL.x0, HALL.z1 - HALL.z0) } },
    vertexShader: `uniform mat4 uShM; varying vec3 vW, vN, vS; void main() { vec4 p = modelMatrix * vec4(position, 1.); vW = p.xyz; vN = vec3(0., 1., 0.); vS = (uShM * p).xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `uniform sampler2D uBake; uniform vec4 uA; ${COMMON}
    float h21(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    void main() {
      vec4 b = texture2D(uBake, (vW.xz - uA.xy) / uA.zw); vec3 V = normalize(cameraPosition - vW); float dist = distance(cameraPosition, vW), sh = shade();
      vec3 c = vec3(.014, .148, .092) * (1. + (h21(floor(vW.xz * 90.)) - .5) * .16 * exp(-dist * .5)); float j = max(1. - smoothstep(.0, .006 + dist * .0012, abs(fract(vW.x / 3. + .5) - .5) * 3.), 1. - smoothstep(.0, .006 + dist * .0012, abs(fract(vW.z / 3. + .33) - .5) * 3.)); c *= 1. - j * .25 * exp(-dist * .12);
      vec3 L = uSky * b.r * mix(.80, 1., sh) + uSunC * uSun.y * b.g * sh; float f = pow(1. - max(V.y, 0.), 5.);
      vec3 R = hall(vW, vec3(-V.x, V.y, -V.z), .20 + .35 * h21(floor(vW.xz * 1.7)) * .3); vec3 o = c * L + R * (.035 + .62 * f) * mix(.25, 1., b.r);
      gl_FragColor = vec4(film(o), 1.);
      #include <colorspace_fragment>
    }`,
  });
}
/* 床に刷った文字：床の色を残して、字だけを重ねる */
export const decalMat = () => { const m = lab(); m.transparent = true; m.depthWrite = false; m.fragmentShader = m.fragmentShader.replace('vec4(film(o), 1.)', 'vec4(film(o), m.a)').replace('vec3 L = ', 'c = m.rgb; vec3 L = '); m.polygonOffset = true; m.polygonOffsetFactor = -1; return m; };
/* 透明な板：うすく白く、斜めから見ると照明が映る */
export const glassMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...LIGHT }, vertexShader: 'uniform mat4 uShM; varying vec3 vW, vN, vS; void main() { vec4 p = modelMatrix * vec4(position, 1.); vW = p.xyz; vN = mat3(modelMatrix) * normal; vS = vec3(0.); gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `${COMMON} void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float n = abs(dot(N, V)), f = pow(1. - n, 4.); vec3 R = hall(vW, reflect(-V, N), .12); gl_FragColor = vec4(film(R), .05 + .55 * f);\n#include <colorspace_fragment>\n}` });
/* 光る面：窓と照明 */
export const glowMat = () => new THREE.ShaderMaterial({ uniforms: { uDim: LIGHT.uDim }, vertexShader: 'attribute vec3 tint; varying vec3 vC; void main() { vC = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uDim; varying vec3 vC; void main() { gl_FragColor = vec4(vC * min(1., uDim), 1.); }' });
export const uniforms = LIGHT;

/* ---- 動く物の影 ---- */
const CAST = 2;
export class Shadow {
  constructor(renderer) {
    this.r = renderer; const d = new THREE.DepthTexture(SH, SH, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.magFilter = d.minFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(SH, SH, { depthTexture: d, generateMipmaps: false }); LIGHT.uSh.value = d;
    const c = this.cam = new THREE.OrthographicCamera(-3.7, 3.7, 2.9, -2.9, 1, 16); c.layers.set(CAST);
    this.mat = new THREE.ShaderMaterial({ vertexShader: 'void main() { vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', side: THREE.DoubleSide, colorWrite: false });
    this.aim(-0.1, -0.9);
  }
  aim(x, z) { const c = this.cam; c.position.set(x, 0.6, z).addScaledVector(SUN, 8); c.lookAt(x, 0.6, z); c.updateMatrixWorld(true); c.updateProjectionMatrix(); LIGHT.uShM.value.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); }
  add(o) { o.traverse((m) => { if (m.isMesh) m.layers.enable(CAST); }); return o; }
  render(scene) {
    const r = this.r, xr = r.xr.enabled, rt = r.getRenderTarget(), m = scene.overrideMaterial, bg = scene.background; r.xr.enabled = false; scene.overrideMaterial = this.mat; scene.background = null;
    r.setRenderTarget(this.rt); r.clear(true, true, false); r.render(scene, this.cam); r.setRenderTarget(rt); scene.overrideMaterial = m; scene.background = bg; r.xr.enabled = xr;
  }
}

/* ---- 焼きつけ：いろいろな向きから光を当てて、届いた割合を数える ---- */
export async function bake(renderer, geos, occ, floor, tick) {
  const r = renderer, N = geos.reduce((s, g) => s + g.attributes.position.count, 0), W = 1024, H = Math.ceil(N / W);
  const gl = r.getContext(); if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
  const D = 1024, dt = new THREE.DepthTexture(D, D, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.magFilter = dt.minFilter = THREE.LinearFilter;
  const rd = new THREE.WebGLRenderTarget(D, D, { depthTexture: dt }), half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const FW = 1024, FH = 704, rv = new THREE.WebGLRenderTarget(W, H, half), rf = new THREE.WebGLRenderTarget(FW, FH, { ...half, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const cam = new THREE.OrthographicCamera(-9.4, 9.4, 7.4, -7.4, 0.5, 40), mid = new THREE.Vector3(0, 0.6, -0.9), one = new THREE.Camera();
  const S1 = new THREE.Scene(), dm = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); for (const g of occ) { const m = new THREE.Mesh(g, dm); m.frustumCulled = false; S1.add(m); }
  const U = { sh: { value: dt }, M: { value: new THREE.Matrix4() }, d: { value: new THREE.Vector3() }, w: { value: new THREE.Vector4() }, sz: { value: new THREE.Vector2(W, H) }, base: { value: 0 }, uA: floor.material.uniforms.uA };
  const add = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false };
  const FR = 'uniform highp sampler2DShadow sh; uniform vec4 w; varying vec3 vS; varying float vD; void main() { float l = vD > 0. && vS.x > 0. && vS.x < 1. && vS.y > 0. && vS.y < 1. ? texture(sh, vec3(vS.xy, vS.z)) : 1.; gl_FragColor = vec4(l * vD * w.x, vD * w.x, l * w.y, w.y); if (vD <= 0.) gl_FragColor = vec4(0., 0., 0., w.y); }';
  const S2 = new THREE.Scene(); let base = 0;
  for (const g of geos) {
    const n = g.attributes.position.count, q = new THREE.BufferGeometry(); q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal);
    const m = new THREE.ShaderMaterial({ ...add, uniforms: { ...U, base: { value: base } }, vertexShader: 'uniform mat4 M; uniform vec3 d; uniform vec2 sz; uniform float base; varying vec3 vS; varying float vD; void main() { float i = float(gl_VertexID) + base; gl_Position = vec4((mod(i, sz.x) + .5) / sz.x * 2. - 1., (floor(i / sz.x) + .5) / sz.y * 2. - 1., 0., 1.); gl_PointSize = 1.; vec3 p = position + normal * .022 + d * .012; vS = (M * vec4(p, 1.)).xyz; vD = dot(normal, d); }', fragmentShader: FR });
    const pt = new THREE.Points(q, m); pt.frustumCulled = false; S2.add(pt); base += n;
  }
  const S3 = new THREE.Scene(), fm = new THREE.ShaderMaterial({ ...add, uniforms: U, vertexShader: 'uniform mat4 M; uniform vec4 uA; uniform vec3 d; varying vec3 vS; varying float vD; void main() { vec2 q = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); vS = (M * vec4(uA.x + q.x * uA.z, .012, uA.y + q.y * uA.w, 1.)).xyz; vD = d.y; }', fragmentShader: FR });
  const fq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fm); fq.frustumCulled = false; S3.add(fq);
  /* 光の向き：上半分を中心に64方向。日なたは12方向に少しずらして、やわらかい影にする */
  const dirs = []; const A = 40, B = 12, C2 = 12;
  for (let i = 0; i < A; i++) { const y = 1 - (i + 0.5) / A * 0.92, a = i * 2.39996; dirs.push([Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y), 1, 0]); }
  for (let i = 0; i < B; i++) { const y = -(i + 0.5) / B * 0.9 - 0.05, a = i * 2.39996 + 1; dirs.push([Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y), 0.35, 0]); }
  for (let i = 0; i < C2; i++) { const a = i * 2.39996, q = 0.075 * Math.sqrt((i + 0.5) / C2); dirs.push([SUN.x + Math.cos(a) * q, SUN.y, SUN.z + Math.sin(a) * q, 0, 1]); }
  const col = new THREE.Color(), al = r.getClearAlpha(); r.getClearColor(col); const auto = r.autoClear; r.autoClear = false; r.setClearColor(0, 0);
  for (const t of [rv, rf]) { r.setRenderTarget(t); r.clear(true, false, false); }
  for (let i = 0; i < dirs.length; i++) {
    const [x, y, z, a, s] = dirs[i], d = U.d.value.set(x, y, z).normalize(); cam.up.set(0, Math.abs(d.y) > 0.95 ? 0 : 1, Math.abs(d.y) > 0.95 ? 1 : 0); cam.position.copy(mid).addScaledVector(d, 18); cam.lookAt(mid); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    U.M.value.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); U.w.value.set(a, s, 0, 0);
    r.setRenderTarget(rd); r.clear(true, true, false); r.render(S1, cam); r.setRenderTarget(rv); r.render(S2, one); if (y > 0) { r.setRenderTarget(rf); r.render(S3, one); }
    if (i % 8 === 7) { tick?.(i / dirs.length); await new Promise((q) => setTimeout(q)); }
  }
  /* まとめ：8ビットに直して読み出し、頂点の aux と床の絵に書く */
  const S4 = new THREE.Scene(), qm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rv.texture } }, vertexShader: 'varying vec2 q; void main() { q = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 q; void main() { vec4 a = texture2D(t, q); float o = a.y > 0. ? a.x / a.y : 1.; gl_FragColor = vec4(mix(.16, 1., pow(o, .85)), a.w > 0. ? a.z / a.w : 1., 0., 1.); }' });
  const qq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), qm); qq.frustumCulled = false; S4.add(qq);
  const out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), px = new Uint8Array(W * H * 4); r.setRenderTarget(out); r.render(S4, one); r.readRenderTargetPixels(out, 0, 0, W, H, px);
  let k = 0; for (const g of geos) { const a = g.attributes.aux, n = a.count; for (let i = 0; i < n; i++, k += 4) { a.array[i * 4] = px[k]; a.array[i * 4 + 1] = px[k + 1]; } a.needsUpdate = true; }
  const ft = new THREE.WebGLRenderTarget(FW, FH, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); qm.uniforms.t.value = rf.texture; r.setRenderTarget(ft); r.render(S4, one); floor.material.uniforms.uBake.value = ft.texture;
  r.setRenderTarget(null); r.autoClear = auto; r.setClearColor(col, al);
  for (const t of [rd, rv, rf, out]) t.dispose(); S2.children.forEach((p) => p.material.dispose()); return true;
}
