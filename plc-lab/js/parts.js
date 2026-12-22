// たくさん並ぶ小さな物を、1回の描画でまとめて出す道具：LED・光の線・札・光の粒
import * as THREE from 'three';
import { FONT, rr } from './kit.js';

const _o = new THREE.Object3D(), _c = new THREE.Color();
/* 小さなランプ（四角・丸）。点くと明るい色になる */
export class Leds {
  constructor(scene, n, round) { const g = round ? new THREE.CylinderGeometry(0.5, 0.5, 1, 14) : new THREE.BoxGeometry(1, 1, 1); this.m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ toneMapped: false }), n); this.m.count = 0; this.m.frustumCulled = false; this.on = []; this.off = []; this.v = []; scene.add(this.m); }
  add(p, s, on, off, rot) { const i = this.m.count++; _o.position.set(...p); _o.rotation.set(...(rot || [0, 0, 0])); _o.scale.set(...s); _o.updateMatrix(); this.m.setMatrixAt(i, _o.matrix); this.on[i] = new THREE.Color(on); this.off[i] = new THREE.Color(off || '#3a4643'); this.v[i] = -1; this.m.setColorAt(i, this.off[i]); return i; }
  /* 部品 par の中の位置 p に置く（par は動かない物） */
  in(par, p, s, on, off, rot) { par.updateWorldMatrix(true, false); const i = this.add(p, s, on, off, rot); const m = new THREE.Matrix4(); this.m.getMatrixAt(i, m); m.premultiply(par.matrixWorld); this.m.setMatrixAt(i, m); this.m.instanceMatrix.needsUpdate = true; return i; }
  set(i, v) { v = v ? 1 : 0; if (this.v[i] === v) return; this.v[i] = v; this.m.setColorAt(i, v ? this.on[i] : this.off[i]); this.m.instanceColor.needsUpdate = true; }
}
/* 光の線：いつもカメラのほうを向く細い帯。遠くでも消えないよう、太さに下限を持たせる */
export class Rays {
  constructor(scene, n, o = {}) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    const at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.a = at('a', 3); this.b = at('b', 3); this.c = at('col', 4); g.instanceCount = 0; this.g = g; this.n = n;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { w: { value: o.w || 0.004 } },
      vertexShader: 'attribute vec3 a, b; attribute vec4 col; uniform float w; varying vec4 vC; varying float vY; void main() { vec3 p = mix(a, b, position.x), d = normalize(b - a + vec3(1e-6)), e = cameraPosition - p; float l = length(e); vec3 s = normalize(cross(d, e)); p += s * position.y * max(w * col.a, l * .0021); vC = col; vY = position.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: 'varying vec4 vC; varying float vY; void main() { float y = abs(vY), g = exp(-y * y * 4.5), k = 1. - smoothstep(.1, .42, y), m = max(max(vC.r, vC.g), max(vC.b, .001)); vec3 c = vC.rgb / m; float a = min(1., m) * (.42 * g + .55 * k); gl_FragColor = vec4((c + vec3(.35) * k * min(1., m)) * a, a); }' });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = o.order || 8; scene.add(this.m);
  }
  begin() { this.k = 0; }
  /* 色は 0〜1。wide は太さの倍率 */
  line(x0, y0, z0, x1, y1, z1, r, g, b, wide = 1) { const k = this.k++; if (k >= this.n) return; this.a.setXYZ(k, x0, y0, z0); this.b.setXYZ(k, x1, y1, z1); this.c.setXYZW(k, r, g, b, wide); }
  end() { this.g.instanceCount = Math.min(this.k, this.n); this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; this.m.visible = this.k > 0; }
}
/* 札：文字の絵を持ち、こちらを向いて浮かぶ */
export class Tags {
  constructor(scene, n, w = 2048, h = 1024) {
    this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h; this.cx = this.cv.getContext('2d'); this.size = w; this.sizeH = h; this.x = this.y = this.row = 0; this.rect = {};
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.flipY = false; this.tex.anisotropy = 4;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    const at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.p = at('at', 3); this.s = at('sz', 2); this.u = at('uvr', 4); this.c = at('col', 4); g.instanceCount = 0; this.g = g; this.n = n;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: this.tex } },
      vertexShader: 'attribute vec3 at; attribute vec2 sz; attribute vec4 uvr, col; varying vec2 vU; varying vec4 vC; void main() { vec3 f = normalize(cameraPosition - at), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r); vec3 p = at + r * position.x * sz.x + u * position.y * sz.y; vU = vec2(mix(uvr.x, uvr.z, position.x + .5), mix(uvr.w, uvr.y, position.y + .5)); vC = col; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform sampler2D t; varying vec2 vU; varying vec4 vC; void main() { vec4 c = texture2D(t, vU); if (c.a < .02) discard; gl_FragColor = vec4(c.rgb * vC.rgb, c.a * vC.a);\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = 12; scene.add(this.m);
  }
  def(id, w, h, draw) { const g = this.cx; if (this.x + w + 4 > this.size) { this.x = 0; this.y += this.row + 4; this.row = 0; } g.save(); g.translate(this.x, this.y); draw(g, w, h); g.restore(); if (this.y + h > this.sizeH) console.warn('札の地図がいっぱいです', id); const n = this.size, k = this.sizeH; this.rect[id] = [this.x / n, this.y / k, (this.x + w) / n, (this.y + h) / k, w / h]; this.x += w + 4; this.row = Math.max(this.row, h); this.tex.needsUpdate = true; }
  /* 番号札：左に番号、右に名前 */
  name(id, code, text, on) { this.def(id, 250, 76, (g, w, h) => { g.fillStyle = on ? (code[0] === 'X' ? '#0f63c9' : '#d1571a') : '#26343a'; rr(g, 2, 2, w - 4, h - 4, 16); g.fill(); g.lineWidth = 4; g.strokeStyle = on ? '#ffffff' : code[0] === 'X' ? '#5fa8f0' : '#f0a060'; g.stroke(); g.textBaseline = 'middle'; g.fillStyle = on ? '#fff' : '#dfe8e6'; g.font = `36px ${FONT}`; g.textAlign = 'left'; g.fillText(code, 14, h * 0.52); const x = 22 + g.measureText(code).width; let f = 26; g.font = `${f}px ${FONT}`; const m = g.measureText(text).width; if (m > w - x - 12) g.font = `${f = f * (w - x - 12) / m}px ${FONT}`; g.fillText(text, x, h * 0.53); }); }
  begin() { this.k = 0; }
  put(id, x, y, z, h, r = 1, g = 1, b = 1, a = 1) { const q = this.rect[id]; if (!q || this.k >= this.n) return; const k = this.k++; this.p.setXYZ(k, x, y, z); this.s.setXY(k, h * q[4], h); this.u.setXYZW(k, q[0], q[1], q[2], q[3]); this.c.setXYZW(k, r, g, b, a); }
  end() { this.g.instanceCount = this.k; for (const a of [this.p, this.s, this.u, this.c]) a.needsUpdate = true; this.m.visible = this.k > 0; }
}
/* 光の玉：やわらかく光る丸。ランプのにじみと、信号の粒 */
export class Glows {
  constructor(scene, n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); const at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.p = at('at', 4); this.c = at('col', 3); g.instanceCount = 0; this.g = g; this.n = n;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 at; attribute vec3 col; varying vec2 q; varying vec3 vC; void main() { q = position.xy; vC = col; vec4 p = viewMatrix * vec4(at.xyz, 1.); p.xy += position.xy * at.w; p.z += at.w * .4; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 q; varying vec3 vC; void main() { float d = dot(q, q); if (d > 1.) discard; float g = (1. - d); gl_FragColor = vec4(vC * g * g, 1.); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 9; scene.add(this.m);
  }
  begin() { this.k = 0; }
  put(x, y, z, s, r, g, b) { const k = this.k++; if (k >= this.n) return; this.p.setXYZW(k, x, y, z, s); this.c.setXYZ(k, r, g, b); }
  end() { this.g.instanceCount = Math.min(this.k, this.n); this.p.needsUpdate = this.c.needsUpdate = true; this.m.visible = this.k > 0; }
}
