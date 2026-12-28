// モササウルスの体。model/ の形を読み、背骨・あご・ヒレを動かして描く。頭がどこへ行くかは hunt.js が決める
import * as THREE from 'three';
import { U, SEA, solid } from './sea.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, X = new V3(1, 0, 0), Z = new V3(0, 0, 1), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const TYPE = { '<f4': Float32Array, '|i1': Int8Array, '|u1': Uint8Array, '<u2': Uint16Array };
export async function loadModels(tick) {
  const get = (f, k) => fetch('model/' + f).then((r) => { if (!r.ok) throw new Error(f); return r[k](); }), [meta, bin] = await Promise.all([get('zukan.json', 'json'), get('zukan.bin', 'arrayBuffer')]); tick?.(0.4);
  const geo = (m) => { const g = new THREE.BufferGeometry(); for (const [n, [off, len, k, t]] of Object.entries(m.attr)) { const a = new THREE.BufferAttribute(new TYPE[t](bin, off, len), k, n === 'normal' || n === 'tint' || n === 'aux' || n === 'bw'); if (n === 'index') g.setIndex(a); else g.setAttribute(n, a); } return g; };
  const L = new THREE.TextureLoader(), tex = async (f, rep) => { const t = await L.loadAsync('model/' + f); t.flipY = false; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }; const [skin, bump, scale] = await Promise.all([tex('skin.webp'), tex('bump.webp'), tex('scale.webp', true)]); tick?.(0.7);
  const out = { meta, skin, bump, scale }; for (const k in meta) if (meta[k].attr) out[k] = geo(meta[k]); return out;
}
const NB = 28, NJ = 19;
export function buildBeast(scene, models, full = true) {
  const { meta } = models, [J0, JS] = meta.spine, bones = Array.from({ length: NB }, () => new M4()), uHurt = { value: 0 }, uEye = { value: 0.25 };
  const own = { uB: { value: bones }, uSkin: { value: models.skin }, uBump: { value: models.bump }, uScale: { value: models.scale }, uHurt, uEye, uX: { value: 0 }, uHi: { value: 0 }, uHeat: { value: 0 }, uFood: { value: new THREE.Vector4(0, 0, 0, 0) }, uOrg: { value: 1 }, uTone: { value: 0 } };
  /* kind: 0 皮膚 1 骨 2 内臓・筋肉 */
  const make = (kind, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, defines: { KIND: kind }, ...o,
    vertexShader: `attribute vec2 uv2; attribute vec4 tint, aux, bi, bw; uniform mat4 uB[${NB}]; varying vec3 vW, vN; varying vec2 vU, vS; varying vec4 vC, vA; varying float vI, vG;
    void main() { vG = length(modelMatrix[0].xyz); mat4 m = uB[int(bi.x)] * bw.x + uB[int(bi.y)] * bw.y + uB[int(bi.z)] * bw.z; vec4 p = m * vec4(position, 1.); p /= p.w; p = modelMatrix * p; vW = p.xyz; vN = mat3(modelMatrix) * mat3(m) * normal; vU = uv; vS = uv2; vC = vec4(pow(tint.rgb, vec3(2.2)), tint.a); vA = aux; vI = bi.w; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${SEA} uniform sampler2D uSkin, uBump, uScale; uniform float uHurt, uEye, uX, uHi, uHeat, uOrg, uTone; uniform vec4 uFood; varying vec3 vW, vN; varying vec2 vU, vS; varying vec4 vC, vA; varying float vI, vG;
    float hole(vec2 c, vec2 r) { vec2 q = (vS - c) / r; return dot(q, q); }
    void main() { vec3 N = normalize(vN), c = vC.rgb; float g = vA.x, ao = vA.y, near = smoothstep(9., 2., length(vW - cameraPosition)); vec3 E = normalize(cameraPosition - vW); float alpha = 1.;
      #if KIND == 1
      if (vA.w > .2 && vA.w < .4 && (hole(vec2(2.04, .47), vec2(.27, .20)) < 1. || hole(vec2(2.72, .40), vec2(.34, .22)) < 1. || hole(vec2(1.02, .46), vec2(.40, .055)) < 1. || hole(vec2(2.70, -.02), vec2(.36, .15)) < 1. || vS.x > 3.06 + .10 * sin(vS.y * 5.))) discard;
      if (!gl_FrontFacing) { N = -N; c *= .55; } c *= .92 + .10 * sin(vS.x * 60. + sin(vS.y * 50.));
      #endif
      #if KIND == 0
      if (vC.a > .5) { vec3 t = texture2D(uSkin, vU).rgb, s = texture2D(uScale, vS * 2.1).rgb; c = pow(t, vec3(2.2)) * (1. - near * .35 * (1. - s.b)); vec2 h = (texture2D(uBump, vU).rg - .5) * 2.4 + (s.rg - .5) * near;
        vec3 px = dFdx(vW), py = dFdy(vW), r1 = cross(py, N), r2 = cross(N, px); float det = dot(px, r1); vec3 sg = sign(det) * (dot(h, dFdx(vS)) * r1 + dot(h, dFdy(vS)) * r2); N = normalize(abs(det) * N - sg * vG); g = .22 + s.b * .16 * near; ao *= .8 + .2 * s.b; }
      if (uX > .4 && vA.w > .5) discard; float rim = 1. - abs(dot(normalize(vN), E)); alpha = mix(1., .035 + .42 * pow(rim, 2.4), uX);
      #endif
      vec3 o = shade(vW, N, c, g, ao); 
      #if KIND == 0
      if (vA.w > .5) o *= .35 + .65 * ao; o += c * vA.z * uEye; o = mix(o, vec3(.35, .80, .85) * (.25 + rim), uX * .85);
      #endif
      #if KIND == 2
      o += c * .35; if (uTone > .5) o = mix(o, vec3(1.2, .35, .15) * (.5 + .5 * sin(uTime * 6. - vS.x * 1.4)), .45);
      #endif
      #if KIND == 1
      o += c * (uAir > 1.5 ? .12 : .34);
      #endif
      if (uHi > .5) { if (abs(vI - uHi) < .5) o = mix(o, vec3(1., .72, .18) * (.7 + .3 * N.y), .45 + .25 * sin(uTime * 4.)); else if (KIND != 0) o *= .62; }
      vec3 q = uFood.xyz - vW; o += vec3(1., .62, .15) * uFood.w * exp(-dot(q, q) * 26.) * 2.4;
      if (uHeat > .5) { float k = max(dot(N, E), 0.); o = mix(vec3(.55, .03, .10), mix(vec3(.95, .25, .05), vec3(1., .75, .15), smoothstep(.45, 1., k)), smoothstep(.1, .6, k)); }
      gl_FragColor = film(haze(o, vW)); gl_FragColor.a = alpha;
      #include <colorspace_fragment>
    }` });
  const group = new THREE.Group(), skinM = make(0), xrayM = make(0, { transparent: true }), mesh = new THREE.Mesh(models.mosa, skinM); mesh.frustumCulled = false; mesh.renderOrder = 4; group.add(mesh); scene.add(group);
  const inner = {}; if (full) for (const [k, m] of [['bones', make(1, { side: THREE.DoubleSide })], ['organs', make(2)], ['muscle', make(2)]]) { const q = new THREE.Mesh(models[k], m); q.frustumCulled = false; q.visible = false; group.add(q); inner[k] = q; }
  const B = { mesh, group, inner, own, bones, meta, pos: new V3(0, 0, 60), q: new Q4(), jaw: 0, jawTo: 0, jawSp: 5, amp: 1, beat: 0, freq: 3, shake: 0, flap: 0, roll: 0, vel: new V3(), P: Array.from({ length: NJ }, () => new V3()), S: Array.from({ length: NJ }, () => new V3()), hurt: 0, uEye, visible: true };     // pos = 首のつけ根（鼻先から3.5m後ろ）
  const HI = new V3(...meta.hinge), t = new V3(), r = new V3(), u = new V3(), up = new V3(), d = new V3(), q = new Q4(), qa = new Q4(), qh = new Q4(), T = new M4(), M = new M4(), side = new V3(), ONE = new V3(1, 1, 1);
  const about = (out, parent, piv, rot) => { T.makeTranslation(piv.x, piv.y, piv.z); M.makeRotationFromQuaternion(rot); out.copy(parent).multiply(T).multiply(M).multiply(T.makeTranslation(-piv.x, -piv.y, -piv.z)); };
  const fins = ['front0', 'front1', 'hind0', 'hind1'].map((k) => meta.pose[k].map((p) => new V3(...p)));
  /* 皮膚の透け具合。0=ふつう 1=すける */
  B.xray = (k) => { own.uX.value = k; mesh.material = k > 0.01 ? xrayM : skinM; };
  /* 図面の座標 → 世界（背骨の曲がりにそう） */
  B.at = (o, x, y, z, jaw) => { if (jaw) return o.set(x, y, z).applyMatrix4(bones[19]).applyMatrix4(group.matrixWorld); const f = z < 3 ? 0 : clamp((z - (J0 - 0.35)) / JS + 0.13, 0, 18), i = Math.min(17, Math.floor(f)), k = f - i; o.set(x, y, z).applyMatrix4(bones[i]); if (k > 0) o.lerp(new V3(x, y, z).applyMatrix4(bones[i + 1]), k); return o.applyMatrix4(group.matrixWorld); };
  /* 体をまっすぐに置き直す */
  B.place = (pos, look, upv) => { B.pos.copy(pos); M.lookAt(pos, look, upv || THREE.Object3D.DEFAULT_UP); B.q.setFromRotationMatrix(M); t.set(0, 0, 1).applyQuaternion(B.q); B.P.forEach((p, i) => p.copy(pos).addScaledVector(t, i * JS)); };
  B.fwd = (o) => o.set(0, 0, -1).applyQuaternion(B.q); B.local = (o, x, y, z) => o.set(x, y, z - J0).applyQuaternion(qh).add(B.pos);      // 体の図面の座標 → 世界（頭まわり）
  B.nose = (o) => B.local(o, 0, 0, 0); B.mouth = (o) => B.local(o, 0, -0.1 - B.jaw * 0.75, 1.55); B.eye = (o, s) => B.local(o, s * 0.68, meta.eye[1], meta.eye[2]);
  B.step = (dt) => {
    B.jaw += clamp(B.jawTo - B.jaw, -dt * B.jawSp, dt * B.jawSp); B.beat += dt * B.freq; B.hurt = Math.max(0, B.hurt - dt * 2.2); uHurt.value = B.hurt * (0.6 + 0.4 * Math.sin(B.beat * 40)); const n = dt > 0.03 ? 2 : 1;
    B.P[0].copy(B.pos); d.set(0, 0, 1).applyQuaternion(B.q); for (let k = 0; k < n; k++) for (let i = 1; i < NJ; i++) { t.copy(B.P[i]).sub(B.P[i - 1]); if (t.lengthSq() < 1e-6) t.copy(d); t.normalize(); if (i === 1) r.copy(d); const lim = i < 4 ? 0.965 : 0.93, c = t.dot(r); if (c < lim) t.lerp(r, clamp((lim - c) * 3, 0, 1)).normalize(); else t.lerp(r, Math.min(0.5, dt * 0.55)).normalize(); B.P[i].copy(B.P[i - 1]).addScaledVector(t, JS); r.copy(t); }
    /* 尾をふる波をのせる */
    up.set(0, 1, 0).applyQuaternion(B.q); const sh = B.shake; q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.sin(B.beat + 0.5) * 0.05 * B.amp + Math.sin(B.beat * 3.1) * 0.10 * sh); qh.copy(B.q).multiply(q).multiply(qa.setFromAxisAngle(Z, B.roll + Math.sin(B.beat * 2.3) * 0.13 * sh)); if (B.jaw > 0) qh.multiply(qa.setFromAxisAngle(X, B.jaw * 0.30));
    for (let i = 0; i < NJ; i++) { const s = i / (NJ - 1); t.copy(B.P[Math.min(i + 1, NJ - 1)]).sub(B.P[Math.max(i - 1, 0)]).normalize(); side.crossVectors(up, t).normalize(); B.S[i].copy(B.P[i]).addScaledVector(side, Math.sin(B.beat - s * 4.6) * (0.03 + 1.25 * Math.pow(s, 1.7)) * B.amp * Math.min(1, i)); }
    bones[0].compose(B.pos, qh, ONE).multiply(T.makeTranslation(0, 0, -J0)); u.copy(up);
    for (let i = 1; i < NJ; i++) { t.copy(B.S[i]).sub(B.S[i - 1]).normalize(); u.addScaledVector(t, -u.dot(t)).normalize(); r.crossVectors(u, t); M.makeBasis(r, u, t).setPosition(B.S[i - 1]); bones[i].copy(M).multiply(T.makeTranslation(0, 0, -(J0 + (i - 1) * JS))); }
    about(bones[19], bones[0], HI, qa.setFromAxisAngle(X, -B.jaw));
    fins.forEach(([a, b], i) => { const s = i % 2 ? -1 : 1, hind = i > 1, ph = B.beat * 0.5 + (hind ? 1.4 : 0), f = (Math.sin(ph) * 0.16 + B.flap * (hind ? 0.3 : 0.7)) * s, k = bones[hind ? 9 : 3]; q.setFromAxisAngle(Z, f).multiply(qa.setFromAxisAngle(X, Math.cos(ph) * 0.12)); about(bones[20 + i * 2], k, a, q); about(bones[21 + i * 2], bones[20 + i * 2], b, qa.setFromAxisAngle(Z, Math.sin(ph - 0.9) * 0.2 * s + f * 0.4)); });
    mesh.visible = B.visible;
  };
  /* どこに当たったか：'mouth' 'eye' 'body' ／ from→to の線分 */
  const c = new V3(), ab = new V3(), rad = meta.rad, dist = (p, a, b) => { ab.copy(b).sub(a); const k = clamp(d.copy(p).sub(a).dot(ab) / Math.max(1e-6, ab.lengthSq()), 0, 1); return { d: c.copy(a).addScaledVector(ab, k).distanceTo(p), k }; };
  B.hit = (a, b) => {
    if (!B.visible) return null; let best = null; const see = (p, R, kind, bone) => { const h = dist(p, a, b); if (h.d < R && (!best || h.k < best.k - 0.02)) best = { k: h.k, kind, bone }; };
    for (const s of [-1, 1]) see(B.eye(t, s), 0.36, 'eye', 0); if (B.jaw > 0.3) { const h = dist(B.mouth(t), a, b); if (h.d < 0.95) best = { k: Math.min(1, h.k), kind: 'mouth', bone: 0 }; } if (best) return best;
    see(B.local(t, 0, 0.2, 1.1), 0.5, 'body', 0); see(B.local(t, 0, 0.1, 2.3), 0.95, 'body', 0); for (let i = 1; i < NJ - 1; i++) see(B.S[i], rad[Math.min(20, Math.round(J0 + i * JS - 0.5))][1] * 0.98 + 0.05, 'body', i); return best;
  };
  B.radius = (i) => rad[Math.min(20, Math.round(J0 + i * JS - 0.5))][1];
  return B;
}
