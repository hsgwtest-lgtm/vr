// 空・雲・星・カモメと、夕日のきらめく海
import * as THREE from 'three';
import { build, rnd, pick, reseed } from './kit.js';
import { U, SKY, skyDome } from './shade.js';
import { SEA_Z, SEA_Y } from './city.js';

export function buildAir(scene) {
  scene.add(skyDome());
  /* 雲：底が平らな、紙細工のような雲 */
  const cloud = new THREE.Mesh(build((k) => { reseed(41); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rnd(-0.1, 0.1), r = rnd(430, 760), y = rnd(95, 215), s = rnd(13, 30); k.at(Math.sin(a) * r, y, Math.cos(a) * r, (q) => { const n = 3 + Math.floor(rnd(0, 3)); for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * s * 1.05, h = s * (1 - Math.abs(j - (n - 1) / 2) / n) * rnd(0.72, 1); q.raw(new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), '#ffffff', x, 0, rnd(-4, 4), { s: [h * 1.15, h * 0.72, h], j: 0.03 }); } }, 0, a, 0); } }), new THREE.ShaderMaterial({ uniforms: { ...U },
    vertexShader: 'varying vec3 vN, vW; varying float vY; void main() { vec4 p = modelMatrix * vec4(position, 1.); vW = p.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `${SKY} uniform vec3 uCloud; varying vec3 vN, vW; void main() { vec3 N = normalize(vN), d = normalize(vW - cameraPosition); float l = max(dot(N, uSun), 0.); vec3 c = uCloud * (mix(uDown * .6 + uUp * .5, uUp * 1.15, N.y * .5 + .5) + uSunC * l * .34) + uGlowC * pow(max(dot(d, uSun), 0.), 8.) * .5; gl_FragColor = vec4(film(mix(c, sky(d), .26)), 1.);\n#include <colorspace_fragment>\n}` })); cloud.frustumCulled = false; cloud.position.y = 0; scene.add(cloud);
  /* 星 */
  reseed(9); const sp = [], sc = []; for (let i = 0; i < 520; i++) { const a = rnd(0, 6.283), y = Math.pow(rnd(0.02, 1), 0.8), r = Math.sqrt(1 - y * y) || 0.01, b = rnd(0.35, 1); sp.push(Math.cos(a) * r * 900, y * 900, Math.sin(a) * r * 900); sc.push(b, b * rnd(0.86, 1), b * rnd(0.8, 1.1)); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); const star = new THREE.Points(sg, new THREE.PointsMaterial({ size: 3.4, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })); star.frustumCulled = false; star.renderOrder = 6; scene.add(star);
  /* 海：面ごとに空を映す。沖ほど波を小さくしてちらつきをおさえる */
  const g = new THREE.PlaneGeometry(1, 1, 72, 46).rotateX(-Math.PI / 2), P = g.attributes.position; reseed(6); for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = 0.5 - P.getZ(i), e = v <= 0.001 || v >= 0.999 || Math.abs(u) > 0.499; P.setXYZ(i, Math.sign(u) * Math.pow(Math.abs(u) * 2, 1.7) * 760 + (e ? 0 : rnd(-2.6, 2.6)), 0, SEA_Z + 10 - Math.pow(v, 1.9) * 900 + (e ? 0 : rnd(-1.6, 1.6))); }
  const rings = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, sea = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uRing: rings },
    vertexShader: 'uniform float uTime; varying vec3 vW; void main() { vec3 w = position; float a = exp(-max(-w.z - 150., 0.) / 260.) * smoothstep(-142., -168., w.z); w.y = ' + SEA_Y.toFixed(2) + ' + a * (sin(w.x * .19 + uTime * 1.05) * .30 + sin(w.z * .16 - uTime * .85 + w.x * .06) * .34 + sin((w.x - w.z) * .37 + uTime * 1.6) * .14); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `${SKY} uniform vec3 uSea; uniform vec4 uRing[4]; varying vec3 vW; float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    void main() { vec3 V = normalize(cameraPosition - vW), N = normalize(cross(dFdx(vW), dFdy(vW))); if (N.y < 0.) N = -N; float l = distance(cameraPosition, vW); N = normalize(mix(N, vec3(0., 1., 0.), smoothstep(120., 460., l) * .85)); vec3 R = reflect(-V, N); R.y = abs(R.y) + .02;
      float f = .04 + .86 * pow(1. - max(dot(N, V), 0.), 4.5); vec3 lit = uSea * (.30 + .55 * dot(uUp, vec3(.333))) * (1. + .5 * max(dot(N, uSun), 0.)); vec3 o = mix(lit, sky(R), f); float s = max(dot(normalize(R), uSun), 0.); o += uSunC * (pow(s, 240.) * 1.6 + pow(s, 26.) * .09) * smoothstep(0., .1, uSun.y);
      vec2 c = floor(vW.xz * .8); float n = h2(c), z = vW.z - (${SEA_Z.toFixed(1)}), fo = 0.; float w1 = z + 3. + sin(uTime * .55 + vW.x * .05) * 2.4 + n * 1.3; fo = smoothstep(-1.2, 0., w1) * (1. - smoothstep(.0, 2.6, w1)) + smoothstep(.55, .8, sin(z * .42 + uTime * .9 + n)) * smoothstep(-20., -5., z) * .4;
      for (int i = 0; i < 4; i++) { vec4 r = uRing[i]; if (r.w <= 0.) continue; float d = distance(vW.xz, r.xy) - r.z + (n - .5) * 1.1; fo += r.w * (smoothstep(1.7, .2, abs(d - .3 - .3 * sin(uTime * 2.4))) + .5 * smoothstep(.75, .95, sin(d * 1.15 - uTime * 3.6)) * smoothstep(13., 1., d) * step(0., d)); }
      o = mix(o, (uUp * .8 + uSunC * .32) * .95 + .02, clamp(fo, 0., 1.) * .82); gl_FragColor = vec4(film(haze(o, vW)), 1.);
      #include <colorspace_fragment>
    }` })); sea.frustumCulled = false; scene.add(sea);
  /* カモメ */
  const ng = 16, gull = new THREE.InstancedMesh(build((k) => { const o = { j: 0, one: 0 }; k.tri([0, 0, 0.55], [0, 0, -0.6], [1.5, 0.5, 0.12], '#ffffff', o); k.tri([0, 0, 0.55], [-1.5, 0.5, 0.12], [0, 0, -0.6], '#ffffff', o); k.tri([1.5, 0.5, 0.12], [0.8, 0.27, -0.1], [2.4, 0.42, 0.5], '#5b6270', o); k.tri([-1.5, 0.5, 0.12], [-2.4, 0.42, 0.5], [-0.8, 0.27, -0.1], '#5b6270', o); }), null, ng); gull.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gull.frustumCulled = false; scene.add(gull);
  const O = new THREE.Object3D(); reseed(14); const G = Array.from({ length: ng }, (_, i) => ({ a: rnd(0, 6), r: rnd(16, 52), h: rnd(11, 34), s: rnd(0.10, 0.2) * (i % 2 ? 1 : -1), cx: i < 8 ? -30 : 74, cz: -186, f: rnd(0, 6) })); void pick; let t = 0;
  return {
    sea, rings: rings.value, gull,
    update(dt, eye) {
      t += dt; U.uTime.value = t; cloud.rotation.y = t * 0.0022; star.material.opacity = THREE.MathUtils.clamp((U.uNight.value - 0.55) * 2.2, 0, 1); star.visible = star.material.opacity > 0.01; star.position.copy(eye);
      G.forEach((b, i) => { b.a += dt * b.s; O.position.set(b.cx + Math.cos(b.a) * b.r * 1.5, b.h + Math.sin(t * 0.5 + b.f) * 3, b.cz + Math.sin(b.a) * b.r); O.rotation.set(0, -b.a + (b.s > 0 ? Math.PI : 0), (b.s > 0 ? 1 : -1) * 0.28); const fl = Math.sin(t * 6 + b.f) * (Math.sin(t * 0.7 + b.f) > 0 ? 1 : 0.1); O.scale.set(1.25, 0.6 + fl * 1.5, 1.25); O.updateMatrix(); gull.setMatrixAt(i, O.matrix); }); gull.instanceMatrix.needsUpdate = true;
    },
  };
}
