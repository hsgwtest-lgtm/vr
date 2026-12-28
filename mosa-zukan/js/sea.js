// 海の光。水の色・にごり・日ざし・ライト・発炎筒の明かりを、すべての物で同じ式にそろえる
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const U = {
  uTime: { value: 0 }, uAir: { value: 0 }, uLampP: { value: V(0, -9999, 0) }, uLampD: { value: V(0, 0, -1) }, uLampK: { value: 0 },
  uRoomP: { value: V() }, uRoomC: { value: V(0, 0, 0) }, uFl: { value: [new THREE.Vector4(0, -9999, 0, 0), new THREE.Vector4(0, -9999, 0, 0), new THREE.Vector4(0, -9999, 0, 0)] }, uZap: { value: new THREE.Vector4(0, -9999, 0, 0) }, uDim: { value: 1 }, uInC: { value: V() }, uInK: { value: 0.05 }, uInA: { value: V(0.5, 0.5, 0.5) }, uInH: { value: 1 }, uSunC: { value: V() },
};
export const SUN = V(-0.42, 0.20, -0.88).normalize();      // 夕日の向き（水の上）
export const SEA = /* glsl */`
uniform float uTime, uAir, uLampK, uDim, uInK, uInH; uniform vec3 uInC, uInA, uSunC; uniform vec3 uLampP, uLampD, uRoomP, uRoomC; uniform vec4 uFl[3], uZap;
const vec3 SUN = vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)});
float sunAt(float y) { return exp(min(y, 0.) * .041) * uDim; }
/* 水の中で、d の向きに見える色 */
vec3 water(vec3 d, float y) {
  float u = d.y * .5 + .5, k = sunAt(y); vec3 c = mix(vec3(.0016, .0075, .013), vec3(.010, .075, .100), smoothstep(.12, .80, u)) * (.42 + 2.1 * k);
  return (c + vec3(.10, .40, .43) * pow(max(d.y, 0.), 3.5) * k * k * 1.5) * (.12 + .88 * uDim);
}
vec3 sky(vec3 d) {
  float e = max(d.y, 0.), s = max(dot(d, SUN), 0.); vec3 c = mix(vec3(1.0, .50, .24), vec3(.62, .30, .36), smoothstep(0., .16, e)); c = mix(c, vec3(.10, .15, .32), smoothstep(.08, .62, e));
  return c + vec3(1., .55, .2) * (pow(s, 7.) * .35 + pow(s, 90.) * .7) + vec3(3., 2.1, 1.1) * smoothstep(.9988, .9992, s);
}
vec3 around(vec3 d, float y) { return uAir > 1.5 ? uInC * (1. + .35 * d.y) : uAir > .5 ? sky(d) : water(d, y); }
float ripple(vec2 p) { float t = uTime * .55; vec2 q = p * .75; float s = 0.; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.3 + t), cos(q.x * 1.2 - t * .8)) * .75; s += abs(sin(q.x + q.y * .6 + t * .3)); q = mat2(.8, -.6, .6, .8) * q * 1.22; } return s / 3.; }
/* 物の色。a: 色 g: つや ao: かげり e: 光る強さ */
vec3 shade(vec3 w, vec3 N, vec3 a, float g, float ao) {
  vec3 E = normalize(cameraPosition - w), L; float up = N.y * .5 + .5;
  if (uAir > 1.5) { vec3 q = cameraPosition - w; float d2 = dot(q, q); L = uInA * (.5 + .5 * up) * ao + uSunC * max(dot(N, normalize(vec3(.4, .8, .45))), 0.) + vec3(1., .95, .88) * uInH * max(dot(N, E), 0.) / (1. + d2 * .035); vec3 o = a * L + vec3(1., .95, .9) * (uInH + uSunC.x * .5) * g * pow(max(dot(N, normalize(E + vec3(.12, .35, .1))), 0.), 24.) * .30 / (1. + d2 * .02); for (int i = 0; i < 3; i++) { q = uFl[i].xyz - w; o += a * vec3(1., .75, .4) * uFl[i].w * (max(dot(N, normalize(q)), 0.) + .2) / (.4 + dot(q, q) * .3); } return o; }
  if (uAir > .5) { L = mix(vec3(.20, .16, .17), vec3(.42, .36, .46), up) * ao + vec3(1.9, 1.05, .55) * max(dot(N, SUN), 0.); vec3 o = a * L + sky(reflect(-E, N)) * g * (.05 + .5 * pow(1. - max(dot(N, E), 0.), 4.)) * ao; vec3 q = uRoomP - w; return o + a * uRoomC * .4 / (1. + dot(q, q) * .6); }
  float k = sunAt(w.y); L = mix(vec3(.006, .022, .030), vec3(.055, .20, .24), up * up) * (.70 + 2.6 * k) * ao;
  float c = w.y > -34. ? pow(1. - ripple(w.xz), 3.) * 5. * smoothstep(-34., -6., w.y) : 0.; L += vec3(.32, .72, .72) * k * k * max(N.y, 0.) * (.75 + c);
  vec3 q = uRoomP - w; float d = length(q); L += uRoomC * (max(dot(N, q / d), 0.) * .8 + .2) / (1. + d * d * .55) * ao; vec3 sp = vec3(0.);
  q = uLampP - w; d = length(q); q /= d; float spot = (smoothstep(.888, .985, dot(-q, uLampD)) + .035 * smoothstep(.4, .9, dot(-q, uLampD))) * uLampK * exp(-d * .055) / (.25 + d * d * .011); vec3 lc = vec3(1., .97, .86) * mix(vec3(1.), vec3(.55, .95, 1.), min(d * .035, 1.));
  L += lc * spot * (max(dot(N, q), 0.) * .92 + .05) * 1.25 * (.45 + .55 * ao); sp += lc * spot * pow(max(dot(N, normalize(q + E)), 0.), 8. + g * 60.) * g * 1.1;
  for (int i = 0; i < 3; i++) { q = uFl[i].xyz - w; d = length(q); q /= d; float f = uFl[i].w * exp(-d * .10) / (.25 + d * d * .10); L += vec3(1., .20, .055) * f * (max(dot(N, q), 0.) + .16) * 3.; sp += vec3(1., .3, .1) * f * pow(max(dot(N, normalize(q + E)), 0.), 20.) * g; }
  q = uZap.xyz - w; d = length(q); L += vec3(.35, .75, 1.) * uZap.w * (max(dot(N, q / d), 0.) + .25) * 5. / (1. + d * d * .5);
  return a * L + sp + water(reflect(-E, N), w.y) * g * (.10 + .9 * pow(1. - max(dot(N, E), 0.), 4.)) * ao;
}
/* 遠いほど水の色にとける */
vec3 haze(vec3 o, vec3 w) { vec3 d = w - cameraPosition; float l = length(d); d /= l; if (uAir > 1.5) return mix(o, uInC * (1. + .35 * d.y), 1. - exp(-pow(l * uInK, 1.3))); if (uAir > .5) return mix(o, sky(vec3(d.x, abs(d.y) * .3 + .01, d.z)), (1. - exp(-l * .0022)) * .9); return mix(o * mix(vec3(1.), exp(-l * vec3(.055, .012, .010)), .8), water(d, cameraPosition.y), 1. - exp(-pow(l * .042, 1.25))); }
vec4 film(vec3 x) { x *= 1.12; return vec4(clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.), 1.); }
`;
/* 頂点の色で塗る素材。defs.INST で同じ形をたくさん置ける */
export function solid(defs = {}, o = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...(o.uniforms || {}) }, defines: defs, side: o.side ?? THREE.FrontSide,
    vertexShader: `attribute vec4 tint, aux; uniform float uTime; varying vec3 vW, vN, vC; varying vec4 vA;
    #ifdef DISSOLVE
    varying vec3 vP;
    #endif
    void main() { vec4 p = vec4(position, 1.); vec3 n = normal; vC = pow(tint.rgb, vec3(2.2)); vA = aux;
    #ifdef DISSOLVE
    vP = position;
    #endif
    #ifdef WIGGLE
    float ph = uTime * WIGGLE; 
    #ifdef USE_INSTANCING
    ph += instanceMatrix[3].x * 3. + instanceMatrix[3].z * 2.;
    #endif
    float s = smoothstep(.1, 1., position.z / LENG); p.x += sin(ph - s * 3.2) * s * s * LENG * .13;
    #endif
    #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #ifdef SWAY
    { float k = position.y; p.xyz += vec3(sin(uTime * 1.7 + instanceMatrix[3].z * 1.4 + instanceMatrix[3].x), cos(uTime * 1.3 + instanceMatrix[3].z), sin(uTime * 1.5 + instanceMatrix[3].y * 2.)) * k * k * SWAY; }
    #endif
    #endif
    #ifdef USE_INSTANCING_COLOR
    vC *= instanceColor;
    #endif
    p = modelMatrix * p; vW = p.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${SEA} varying vec3 vW, vN, vC; varying vec4 vA;
    
    #ifdef DISSOLVE
    uniform float uDis; varying vec3 vP;
    #endif
    void main() { vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 vC2 = vC;
    #ifdef DISSOLVE
    float ds = .5 + .25 * (sin(vP.x * 17. + sin(vP.y * 23.)) + sin(vP.z * 13. + vP.y * 9.)) ; if (ds < uDis) discard; vC2 = mix(vec3(.75, .62, .12), vC, smoothstep(.0, .12 * min(1., uDis * 6.) + .0001, ds - uDis));
    #endif
    vec3 o = shade(vW, N, vC2, vA.x, vA.y) + vC2 * vA.z * 2.2; gl_FragColor = film(haze(o, vW));
    #include <colorspace_fragment>
    }` });
}

export function buildSea(scene) {
  /* まわりの色 */
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.)).xyww; }',
    fragmentShader: `${SEA} varying vec3 vD; float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } void main() { vec3 d = normalize(vD); vec3 c = around(d, cameraPosition.y); if (uAir > .5 && uAir < 1.5) { vec2 q = d.xz / (d.y + .12) * 2.2; float s = sin(q.x * 1.1 + sin(q.y * 2.1) * .8) * sin(q.y * 1.7 + q.x * .4) + .5 * sin(q.x * 3.1 + q.y * 2.3); c = mix(c, c * .62 + vec3(.42, .20, .16), smoothstep(.35, 1.2, s) * smoothstep(.0, .12, d.y) * .75); } gl_FragColor = film(c); gl_FragColor.rgb += (h(gl_FragCoord.xy) - .5) / 200.;
    #include <colorspace_fragment>
    }` })); dome.frustumCulled = false; dome.renderOrder = -5; scene.add(dome);
  /* 海面。上からも下からも見える */
  const R = 46, S = 72, pos = [0, 0, 0], idx = []; for (let i = 1; i <= R; i++) for (let k = 0; k < S; k++) { const r = 0.6 * i + Math.pow(i / R, 5) * 900, a = k / S * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let k = 0; k < S; k++) idx.push(0, 1 + (k + 1) % S, 1 + k); for (let i = 0; i < R - 1; i++) for (let k = 0; k < S; k++) { const a = 1 + i * S + k, b = 1 + i * S + (k + 1) % S; idx.push(a, b, a + S, b, b + S, a + S); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx);
  const WAVE = 'float wave(vec2 p, float t) { return (sin(p.x * .55 + t * .9) * .11 + sin(p.y * .42 - t * .8 + p.x * .2) * .13 + sin((p.x - p.y) * 1.1 + t * 1.6) * .04) * exp(-dot(p, p) * .00003); }';
  const top = new THREE.Mesh(sg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U,
    vertexShader: `uniform float uTime; varying vec3 vW; ${WAVE} void main() { vec4 p = modelMatrix * vec4(position, 1.); p.y += wave(p.xz, uTime); vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${SEA} varying vec3 vW; ${WAVE}
    void main() { vec2 p = vW.xz; float l = length(vW - cameraPosition), e = .25, h = wave(p, uTime), dt = smoothstep(90., 6., l); vec2 q = p * 2.1 + vec2(uTime * .7, -uTime * .5); vec2 g = vec2(wave(p + vec2(e, 0.), uTime) - h, wave(p + vec2(0., e), uTime) - h) / e + vec2(cos(q.x + sin(q.y * 1.3)) , cos(q.y * 1.2 + sin(q.x * .8))) * .085 * (dt + .25) + vec2(cos(q.x * 2.9 - q.y), sin(q.y * 3.1 + q.x)) * .05 * dt;
      vec3 N = normalize(vec3(-g.x, 1., -g.y)), E = normalize(vW - cameraPosition), c;
      if (cameraPosition.y > h) { float f = .03 + .97 * pow(1. - max(dot(N, -E), 0.), 5.); vec3 r = reflect(E, N); r.y = abs(r.y); c = mix(vec3(.012, .075, .095) + vec3(.02, .10, .10) * max(h, 0.) * 2., sky(normalize(r)), f); vec3 d = E; c = mix(c, sky(vec3(d.x, .01, d.z)), 1. - exp(-l * .0030)); }
      else { vec3 t = refract(E, -N, 1.33); float in1 = smoothstep(.0, .35, dot(t, t) > 0. ? t.y : 0.); c = mix(water(reflect(E, -N), vW.y - 4.) * 1.2, vec3(.62, .95, .90) + vec3(.9, .7, .4) * pow(max(dot(t, normalize(SUN + vec3(0., .5, 0.))), 0.), 12.), in1); c = haze(c, vW); }
      gl_FragColor = film(c);
      #include <colorspace_fragment>
    }` })); top.frustumCulled = false; scene.add(top);
  /* 水にただようつぶ（マリンスノー）。ライトの中で光る */
  const N = 1100, sp = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) sp[i] = Math.random() * 18; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uPx: { value: 900 } },
    vertexShader: `${SEA} uniform float uPx; varying vec3 vC; void main() { vec3 p = position + vec3(sin(uTime * .21 + position.y) * .4, -uTime * .07, cos(uTime * .17 + position.x) * .4); p = cameraPosition + mod(p - cameraPosition, 18.) - 9.; vec4 v = viewMatrix * vec4(p, 1.); float d = length(v.xyz), z = fract(position.x * 7.3); vec3 q = uLampP - p; float l = length(q), s = smoothstep(.90, .985, dot(-q / l, uLampD)) * uLampK / (.5 + l * l * .03), fl = 0.; for (int i = 0; i < 3; i++) { vec3 r = uFl[i].xyz - p; fl += uFl[i].w / (.6 + dot(r, r) * .5); }
      vC = (water(vec3(0., .6, 0.), p.y) * .5 + vec3(.8, .95, .9) * s * .55 + vec3(1., .25, .08) * fl * .5) * smoothstep(9., 5., d) * smoothstep(.25, .8, d); gl_PointSize = p.y > -.15 ? 0. : (.007 + z * z * .016) * uPx / max(d, .3); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord - .5; float a = smoothstep(.5, .1, length(q)); gl_FragColor = vec4(vC * a, 1.);\n#include <colorspace_fragment>\n}' })); snow.frustumCulled = false; snow.renderOrder = 8; scene.add(snow);
  /* 光のすじ */
  const rn = 16, rg = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, -0.5, 0), ray = new THREE.InstancedMesh(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `${SEA} varying vec2 vU; varying float vK; void main() { vec4 o = instanceMatrix * vec4(0., 0., 0., 1.); float w = instanceMatrix[0][0], h = 30.; vec3 b = vec3(o.x + cameraPosition.x, 0., o.z + cameraPosition.z), s = normalize(cross(vec3(0., 1., 0.), b - vec3(cameraPosition.x, 0., cameraPosition.z))); vec3 p = b + s * position.x * w * (1. - position.y * .7) + vec3(.30, 1., .22) * position.y * h; vU = vec2(position.x, -position.y); vK = (.5 + .5 * sin(uTime * (.25 + w * .1) + o.x * 3.)) * sunAt(cameraPosition.y) * smoothstep(-42., -12., cameraPosition.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: 'varying vec2 vU; varying float vK; void main() { float a = pow(max(0., 1. - abs(vU.x) * 2.), 1.6) * pow(1. - vU.y, 1.5); gl_FragColor = vec4(vec3(.16, .42, .40) * a * vK * .26, 1.);\n#include <colorspace_fragment>\n}' }), rn);
  const m = new THREE.Matrix4(); for (let i = 0; i < rn; i++) { const a = i * 2.4, r = 5 + (i * 7 % 13); m.makeScale(0.7 + (i % 5) * 0.5, 1, 1).setPosition(Math.cos(a) * r, 0, Math.sin(a) * r); ray.setMatrixAt(i, m); } ray.frustumCulled = false; ray.renderOrder = 7; scene.add(ray);
  return { dome, top, snow, ray, setPx(v) { snow.material.uniforms.uPx.value = v; }, update(t, air) { U.uTime.value = t; U.uAir.value = air; snow.visible = ray.visible = !air; top.visible = air < 2; } };
}
export const wave = (x, z, t) => (Math.sin(x * 0.55 + t * 0.9) * 0.11 + Math.sin(z * 0.42 - t * 0.8 + x * 0.2) * 0.13 + Math.sin((x - z) * 1.1 + t * 1.6) * 0.04);
