// 操縦席の中身を動かす：ランプの列、立体地図、メーター、レバー、ひよこ隊長と吹き出し
import * as THREE from 'three';
import { build, C } from './kit.js';
import * as M from './cockpit-model.js';
import { U, SKY, glowMat, picMat, CABIN } from './shade.js';
import { FONT, screen, wrap } from './ui.js';
import { sfx } from './sound.js';

const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, RANGE = 105, MAPR = 0.174;
const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, OFF = col('#1c2027'), RED = col('#ff3b20'), AMB = col('#ffb02e'), CYN = col('#4fe6ff'), GRN = col('#5fe08a'), MAG = col('#ff3fa0'), WHT = col('#fff3d6');

export function buildCockpit(parent, bank, mat, city) {
  const g = new THREE.Group(); parent.add(g);
  const add = (geo, m = mat, p = g) => { const o = new THREE.Mesh(geo, m); p.add(o); return o; };
  const shell = add(M.shell()), desks = add(M.desks()), floor = add(M.floor()); floor.position.y = M.FLOOR; for (const m of [shell, desks, floor]) m.layers.enable(CABIN);
  bank.add('lever', M.lever(), 2, mat); bank.add('needle', M.needle(), 3, mat);
  const desk = M.DESK.map((d) => { const o = new THREE.Group(); o.position.set(...d.p); o.rotation.set(d.rx, d.ry, 0, 'XYZ'); g.add(o); return o; });

  /* ---- ランプ：帯状のランプをすべて1回で描く ---- */
  const L = [], led = (x, y, z, w, h, p = g) => { const o = new THREE.Object3D(); o.position.set(x, y, z); o.scale.set(w, h, 0.006); p.add(o); L.push(o); return L.length - 1; }, group = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const N = 14, bars = [-0.56, 0.035, 0.63].map((x) => group(N, (i) => led(x - 0.135 + i * 0.0265, -0.482, -1.034, 0.021, 0.019))), foe = group(26, (i) => led(-0.215 + i * 0.0242, 0.592, -0.918, 0.0185, 0.034));
  const side = [-1, 1].map((s) => group(8, (i) => { const k = led(s * (0.955 + (0.3 - i * 0.075) * -0.02), 0.34 - i * 0.082, -1.0 - i * 0.004, 0.022, 0.058); L[k].rotation.y = -s * 0.5; return k; }));
  const ringL = group(8, (i) => { const a = i / 8 * 6.283, k = led(Math.sin(a) * 0.2015, 0.012, -0.012 - Math.cos(a) * 0.2015, 0.020, 0.010, desk[0]); L[k].rotation.set(-Math.PI / 2, 0, a, 'XYZ'); return k; });
  const leds = new THREE.InstancedMesh(build((k) => k.box(1, 1, 1, 0, 0, 0, '#ffffff', { c: 0, j: 0 })), glowMat(), L.length); leds.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 3), 3); leds.frustumCulled = false; g.add(leds);
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(); L.forEach((o, i) => leds.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
  const lamp = (i, c, k = 1) => { const a = leds.instanceColor.array; a[i * 3] = c[0] * k; a[i * 3 + 1] = c[1] * k; a[i * 3 + 2] = c[2] * k; };

  /* ---- 札（文字の板）---- */
  const tags = [], tag = (t, w, h, x, y, z, o = {}) => tags.push({ t, w, h, x, y, z, ...o });
  tag('機体', 0.062, 0.030, -0.752, -0.481, -1.030, { fg: '#ffd9a0', bg: null }); tag('ビーム', 0.084, 0.030, -0.166, -0.481, -1.030, { fg: '#b8f4ff', bg: null }); tag('町', 0.034, 0.030, 0.462, -0.481, -1.030, { fg: '#ffe48f', bg: null });
  tag('速さ', 0.040, 0.016, -0.145, 0.002, 0.117, { d: 1 }); tag('腕の力', 0.050, 0.016, -0.030, 0.002, 0.117, { d: 1 }); tag('高ぶり', 0.050, 0.016, 0.085, 0.002, 0.117, { d: 1 }); tag('周辺地図', 0.085, 0.022, -0.17, 0.002, -0.198, { d: 0 }); tag('警笛', 0.044, 0.020, 0.166, 0.002, 0.108, { d: 1, bg: '#f6c61d' }); tag('前へ・まがる', 0.080, 0.016, -0.165, 0.002, 0.205, { d: 0 });
  tag('おしつづけて中止', 0.090, 0.015, 0.160, 0.002, 0.212, { d: 0, bg: '#e2382a', fg: '#fff' }); tag('頭上注意', 0.16, 0.036, 0, 0.823, -0.222, { rx: Math.PI / 2, bg: '#f6c61d' }); tag('定員　1名と1羽', 0.24, 0.05, -0.50, 0.42, 0.935, { ry: Math.PI }); tag('非常口', 0.16, 0.05, 0.02, 0.655, 0.935, { ry: Math.PI, bg: '#2f9e58', fg: '#fff' }); tag('安全第一', 0.30, 0.075, 0.60, 0.42, 0.935, { ry: Math.PI, bg: '#fdfbf2', fg: '#2f9e58' }); tag('点検　ヨシ！', 0.15, 0.034, -0.16, 0.7735, 0.10, { rx: Math.PI / 2 });
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const cg = cv.getContext('2d'), P = [], UV = [], q = new THREE.Object3D(); let cx = 4, cy = 4, row = 0;
  for (const t of tags) {
    const s = t.w > 0.12 ? 1100 : 1900, w = Math.round(t.w * s), h = Math.round(t.h * s); if (cx + w > 1020) { cx = 4; cy += row + 4; row = 0; } row = Math.max(row, h);
    if (t.bg !== null) { cg.fillStyle = t.bg || '#f4efdf'; cg.beginPath(); cg.roundRect(cx, cy, w, h, h * 0.16); cg.fill(); } let fs = h * (t.bg === null ? 0.95 : 0.72); cg.font = `${fs}px ${FONT}`; const mw = cg.measureText(t.t).width; if (mw > w * 0.92) fs *= w * 0.92 / mw; cg.font = `${fs}px ${FONT}`; cg.fillStyle = t.fg || '#22303a'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText(t.t, cx + w / 2, cy + h / 2 + fs * 0.04);
    (t.d === undefined ? g : desk[t.d]).add(q); q.position.set(t.x, t.y, t.z); q.rotation.set(t.d === undefined ? t.rx || 0 : -Math.PI / 2, t.ry || 0, 0); q.updateWorldMatrix(true, false); const T = q.matrixWorld.clone().premultiply(inv), v = new V3(), u0 = cx / 1024, u1 = (cx + w) / 1024, v0 = 1 - (cy + h) / 512, v1 = 1 - cy / 512;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * t.w, (b - 0.5) * t.h, 0).applyMatrix4(T); P.push(v.x, v.y, v.z); UV.push(a ? u1 : u0, b ? v1 : v0); } cx += w + 4;
  }
  q.removeFromParent(); const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); const tt = new THREE.CanvasTexture(cv); tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 4; const tagM = add(tg, picMat(tt, { transparent: true }));

  /* ---- 画面と吹き出し ---- */
  const mon = screen(640, 400, M.MONITOR.w, M.MONITOR.h); mon.mesh.position.set(...M.MONITOR.p); mon.mesh.rotation.set(M.MONITOR.rx, M.MONITOR.ry, 0, 'XYZ'); mon.mesh.translateZ(0.008); g.add(mon.mesh);
  const bub = screen(1024, 300, 0.64, 0.1875, { transparent: true }); bub.mesh.position.set(-0.06, 0.415, -0.975); bub.mesh.renderOrder = 12; bub.mesh.visible = false; g.add(bub.mesh);
  const name = screen(256, 64, 0.17, 0.0425, { transparent: true }); name.mesh.position.set(-0.325, 0.592, -0.917); name.mesh.visible = false; g.add(name.mesh);

  /* ---- 立体地図：町のビルをそのまま小さく描く ---- */
  const map = new THREE.Group(); map.position.set(0, 0.013, -0.012); desk[0].add(map); const mU = { ...U, uC: { value: new THREE.Vector2() }, uRot: { value: new THREE.Vector2(1, 0) }, uK: { value: MAPR / RANGE }, uPow: U.uPower };
  const mv = 'uniform vec2 uC, uRot; uniform float uK; varying vec2 vR; varying vec3 vN2, vC2; varying float vH; vec3 toMap(vec3 w) { vec2 r = w.xz - uC; vR = r; return vec3(uRot.x * r.x - uRot.y * r.y, w.y * 1.25, uRot.y * r.x + uRot.x * r.y) * uK; }\n';
  const mini = new THREE.InstancedMesh(city.boxGeo, new THREE.ShaderMaterial({ uniforms: mU,
    vertexShader: `attribute vec3 aCol; ${mv} void main() { vec4 w = instanceMatrix * vec4(position, 1.); vN2 = normal; vN2.xz = vec2(uRot.x * normal.x - uRot.y * normal.z, uRot.y * normal.x + uRot.x * normal.z); vC2 = aCol; vH = w.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(toMap(w.xyz), 1.); }`,
    fragmentShader: `uniform float uPow; varying vec2 vR; varying vec3 vN2, vC2; varying float vH; void main() { float d = length(vR) / ${RANGE}.; if (d > 1.) discard; vec3 c = vC2 * (.34 + .62 * max(dot(vN2, normalize(vec3(-.5, .8, .5))), 0.)) * (1.15 - .5 * d * d) * (.75 + .012 * vH); gl_FragColor = vec4(c * uPow, 1.);\n#include <colorspace_fragment>\n}` }), city.count);
  mini.instanceMatrix = city.mesh.instanceMatrix; mini.frustumCulled = false; map.add(mini);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(MAPR, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: mU, vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec2 uC, uRot; uniform float uK, uPow, uTime; varying vec2 vP; void main() { vec2 q = vP / uK, w = vec2(uRot.x * q.x + uRot.y * q.y, -uRot.y * q.x + uRot.x * q.y) + uC; float fw = fwidth(w.x) + fwidth(w.y);
      vec2 a = abs(fract((w + 20.) / 40. + .5) - .5) * 40.; float in1 = step(max(abs(w.x), abs(w.y)), 150.), r = (1. - smoothstep(7. - fw, 7. + fw, min(a.x, a.y))) * in1; vec3 c = mix(mix(vec3(.10, .17, .10), vec3(.20, .19, .17), in1), vec3(.055, .06, .075), r);
      c = mix(c, vec3(.02, .13, .19) + .012 * sin(w.y * .35 + uTime * 1.5), smoothstep(-151., -153., w.y)); float d = length(vP) / ${MAPR}; float s = fract(d - uTime * .22); c += vec3(.05, .16, .14) * pow(s, 9.) * .7; c += vec3(.10, .20, .18) * (1. - smoothstep(.0, .012, abs(d - .5))) * .5; gl_FragColor = vec4(c * uPow, 1.);\n#include <colorspace_fragment>\n}` })); map.add(disc);
  const pins = new THREE.InstancedMesh(build((k) => { k.ball(1, 0, 2.6, 0, '#ffffff', { d: 1, j: 0 }); k.cyl(0.32, 2, 0, 1, 0, '#ffffff', { seg: 5, c: 0, r2: 0.5, j: 0 }); }), glowMat(), 40); pins.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(120), 3); pins.frustumCulled = false; map.add(pins);
  const me = add(build((k) => { k.tri([0, 0.004, -0.0105], [-0.0072, 0.004, 0.0075], [0.0072, 0.004, 0.0075], '#ffffff', { j: 0 }); k.cyl(0.0032, 0.014, 0, 0.007, 0, '#fff3c9', { seg: 6, c: 0, j: 0 }); }), glowMat(), map); me.frustumCulled = false;

  /* ---- ボタン：警笛と中止 ---- */
  const knob = (c, r) => build((k) => { k.cyl(r * 1.35, 0.008, 0, 0.003, 0, C.dark, { seg: 14, m: 'rubber' }); k.ring(r * 1.16, 0.003, 0, 0.007, 0, '#d8b368', { rx: Math.PI / 2, seg: 14, m: 'metal' }); }), cap = (c, r) => build((k) => k.cyl(r, 0.018, 0, 0.010, 0, c, { seg: 14, c: 0.004, r2: r * 0.86, e: 0.16, j: 0 }));
  const btn = [[1, 0.166, 0.058, 0.026, '#ffc928', 'horn'], [0, 0.166, 0.172, 0.018, '#e2382a', 'quit']].map(([d, x, z, r, c, id]) => { const o = new THREE.Group(); o.position.set(x, 0, z); desk[d].add(o); add(knob(c, r), mat, o); const m = add(cap(c, r), mat, o); return { id, o, m, r, down: false, press: 0 }; });

  /* ---- ひよこ隊長 ---- */
  const hook = new THREE.Group(); hook.position.set(0.345, 0.575, -0.93); g.add(hook); const body = new THREE.Group(); body.scale.setScalar(1.3); hook.add(body); add(M.chick.body(), mat, body); const jaw = add(M.chick.jaw(), mat, body); jaw.position.set(0, -0.1432, 0.030); const wing = [-1, 1].map((s) => { const w = add(M.chick.wing(), mat, body); w.position.set(s * 0.045, -0.163, 0); return w; });
  const sw = { ax: 0, az: 0, vx: 0, vz: 0, spin: 0, vs: 0, flap: 0, talk: 0 };
  const cracks = [[-0.52, 0.18, 11], [0.44, -0.12, 29], [-0.08, 0.34, 53]].map(([x, y, s]) => { const m = add(M.crack(s), glowMat({ transparent: true })); m.position.set(x, y, -1.035 - (0.6 - y) * 0.02); m.scale.setScalar(0); return m; });

  const v = new V3(), w = new V3(), mt = new THREE.Matrix4(), O = new THREE.Object3D(); let t = 0, alarm = 0, flash = 0, boot = 1, warn = [], quitT = 0, msgT = 0, crackN = 0, mono = [0, 0, 0], monKey = '';
  const api = {
    group: g, parts: [shell, desks, floor], floor, mon, hook, desk, eyeOf: () => g.getWorldPosition(new V3()),
    /* 吹き出し。text を空にすると消える */
    say(text, dur = 4) {
      if (!text) { bub.mesh.visible = false; msgT = 0; return; }
      bub.draw((c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(253,248,232,.96)'; c.beginPath(); c.roundRect(6, 6, W - 74, H - 12, 40); c.fill(); c.beginPath(); c.moveTo(W - 90, H * 0.36); c.lineTo(W - 6, H * 0.50); c.lineTo(W - 90, H * 0.66); c.fill(); c.strokeStyle = '#e8592f'; c.lineWidth = 7; c.beginPath(); c.roundRect(20, 20, W - 102, H - 40, 28); c.stroke(); wrap(c, text, (W - 68) / 2, H / 2, W - 170, H - 66, '#22303a'); });
      bub.mesh.visible = true; msgT = dur || 1e9; sw.flap = 1;
    },
    talk(k) { sw.talk = k; }, kickChick(k) { sw.vx += (Math.random() - 0.5) * 14 * k; sw.vz += (Math.random() - 0.35) * 16 * k; }, cheer() { sw.flap = 1.6; sw.vs += 9; },
    hurt(k = 1) { flash = 1; sw.vx += (Math.random() - 0.5) * 34 * k; sw.vz += 26 * k; sw.vs += (Math.random() - 0.5) * 30; }, setAlarm(on) { alarm = on; }, reboot() { boot = 0; }, foeName(n) { name.mesh.visible = !!n; if (n) name.draw((c, W, H) => { c.clearRect(0, 0, W, H); c.font = `44px ${FONT}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#ffd1e6'; c.fillText(n, W - 8, H / 2 + 2); }); },
    /* 危険の向き。a: 正面0・右が+（ラジアン）、k: 強さ */
    warn(a, k) { warn.push([a, k]); },
    /* 手の先で押す。戻り値は押されたボタンの名前 */
    poke(tips, dt) {
      let hit = null; for (const b of btn) { let on = 0; for (const p of tips) { if (!p) continue; b.o.worldToLocal(v.copy(p.p)); if (Math.hypot(v.x, v.z) < b.r * 1.5 && v.y < 0.026 && v.y > -0.05 && p.slow) on = 1; } if (on && !b.down && b.id === 'horn') hit = 'horn'; if (on && !b.down) sfx.click(); b.down = !!on; b.press += (on - b.press) * Math.min(1, dt * 24); b.m.position.y = -b.press * 0.008; if (b.id === 'quit') { quitT = on ? quitT + dt : Math.max(0, quitT - dt * 3); if (quitT > 1.3) { quitT = 0; hit = 'quit'; } } }
      hook.getWorldPosition(w); w.y -= 0.21; for (const p of tips) if (p && p.p.distanceTo(w) < 0.085 && !p.chick) { p.chick = 1; sw.vz -= 16; sw.vx += (Math.random() - 0.5) * 22; sw.vs += 14; sw.flap = 1.4; hit = hit || 'chick'; } else if (p && p.p.distanceTo(w) > 0.13) p.chick = 0; return hit;
    },
    update(dt, R, S, list, goal, move, turn) {
      t += dt; boot = Math.min(1, boot + dt / 2.2); U.uPower.value = clamp(boot * 3 - 0.2, 0.02, 1) * (S.mode === 'down' ? 0.12 + 0.2 * Math.random() : 1); flash = Math.max(0, flash - dt * 2.6); U.uFlash.value = flash * 0.35; U.uAlarm.value = Math.max(flash * 0.5, alarm ? 0.32 + 0.32 * Math.sin(t * 8) : 0);
      /* 針とレバー */
      const lag = Math.max(R.fists[0].lag, R.fists[1].lag), to = [Math.abs(R.speed) / 13, Math.min(1, lag / 9), Math.min(1, (S.combo || 0) / 8)]; for (let i = 0; i < 3; i++) { mono[i] += (to[i] - mono[i]) * Math.min(1, dt * 7); O.position.set(-0.145 + i * 0.115, 0, 0.055); O.rotation.set(0, 2.25 - (mono[i] + Math.sin(t * 31 + i) * 0.006) * 4.4, 0); O.scale.setScalar(1); O.updateMatrix(); bank.put('needle', mt.multiplyMatrices(desk[1].matrixWorld, O.matrix)); }
      for (const i of [0, 1]) { O.position.set(i ? 0.175 : -0.175, 0, 0.13); O.rotation.set(i ? 0 : -move * 0.5, 0, i ? -turn * 0.5 : 0); O.updateMatrix(); bank.put('lever', mt.multiplyMatrices(desk[i].matrixWorld, O.matrix)); }
      /* ランプの帯 */
      const bootK = clamp(boot * 1.6 - 0.4, 0, 1); [[S.hp / 100, AMB], [S.energy / 100, CYN], [S.city / 100, GRN]].forEach(([k, c], j) => { const n = Math.min(k, bootK) * N, low = k < 0.3 && S.mode === 'play'; for (let i = 0; i < N; i++) lamp(bars[j][i], i < n - 0.02 ? (low ? RED : c) : OFF, i < n - 0.02 ? (low ? 0.6 + 0.4 * Math.sin(t * 10) : 1) : 1); });
      const f = S.foe; for (let i = 0; i < 26; i++) lamp(foe[i], f && i < Math.ceil(f.k * 26) ? (f.stun ? WHT : MAG) : OFF, f ? 1 : 0.35);
      let sl = 0, sr = 0; const rk = new Array(8).fill(0); for (const [a, k] of warn) { const s = Math.sin(a), b = Math.cos(a) < -0.2; if (s < 0.12 || b) sl = Math.max(sl, k); if (s > -0.12 || b) sr = Math.max(sr, k); const i = ((Math.round(a / 6.283 * 8) % 8) + 8) % 8; rk[i] = Math.max(rk[i], k); } warn = [];
      /* 見えている所に敵がいないときは、いちばん近い敵のいる側のランプが、黄色くゆっくり流れる */
      let hint = -1, hd = 1e9, ha = 0; if (S.mode === 'play') for (const k of list) if (k.alive && (k.score || k.type === 'target' || k.type === 'dummy') && k.state !== 'flee' && k.state !== 'down') { R.toLocal(k.p, v); const d = Math.hypot(v.x, v.z); if (d < hd) { hd = d; ha = Math.atan2(v.x, -v.z); } } if (hd < 1e9 && Math.abs(ha) > 0.72) hint = ha > 0 ? 1 : 0;
      const run = Math.floor(t * 14) % 8, slow = Math.floor(t * 7) % 8; [sl, sr].forEach((k, j) => side[j].forEach((i, n) => (k > 0 ? lamp(i, RED, ((n + 8 - run) % 8 < 3 ? 1 : 0.32) * k) : hint === j ? lamp(i, AMB, (n + 8 - slow) % 8 < 3 ? 0.8 : 0.12) : lamp(i, OFF, 0.7)))); ringL.forEach((i, n) => lamp(i, quitT > 0.05 ? (n / 8 < quitT / 1.3 ? RED : OFF) : rk[n] > 0 ? RED : OFF, rk[n] > 0 ? 0.5 + 0.5 * Math.sin(t * 16) : 1)); leds.instanceColor.needsUpdate = true;
      /* 地図 */
      mU.uC.value.set(R.pos.x, R.pos.z); mU.uRot.value.set(Math.cos(R.yaw), Math.sin(R.yaw)); let n = 0; const pin = (x, z, c, s, big) => { if (n >= 40) return; v.set(x - R.pos.x, 0, z - R.pos.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -R.yaw); let d = v.length(); const out = d > RANGE * 0.96; if (out) v.multiplyScalar(RANGE * 0.96 / d); O.position.copy(v).multiplyScalar(MAPR / RANGE); O.rotation.set(0, t, 0); O.scale.setScalar(s * (out ? 0.62 : 1) * (big ? 1 + 0.14 * Math.sin(t * 6) : 1)); O.updateMatrix(); pins.setMatrixAt(n, O.matrix); const a = pins.instanceColor.array; a[n * 3] = c[0]; a[n * 3 + 1] = c[1]; a[n * 3 + 2] = c[2]; n++; };
      if (boot > 0.5) { if (goal) pin(goal.x, goal.z, AMB, 0.0048, 1); for (const k of list) if (k.alive && k.state !== 'dead') { const big = k.boss; pin(k.p.x, k.p.z, big ? MAG : k.type === 'bird' ? AMB : k.type === 'balloon' ? CYN : RED, big ? 0.0062 : 0.0035, big); } } pins.count = n; pins.visible = n > 0; pins.instanceMatrix.needsUpdate = pins.instanceColor.needsUpdate = true;
      /* 隊長：振り子とおしゃべり */
      const Lp = 0.24, ac = R.accel, dd = Math.min(dt, 0.03); sw.vx += (-(9.8 / Lp) * sw.ax - 1.9 * sw.vx - clamp(ac.x, -14, 14) * 0.55 / Lp) * dd; sw.vz += (-(9.8 / Lp) * sw.az - 1.9 * sw.vz - clamp(ac.z, -14, 14) * 0.55 / Lp) * dd; sw.vx -= R.turnV * 0.9 * dd * 9; sw.ax = clamp(sw.ax + sw.vx * dd, -1.15, 1.15); sw.az = clamp(sw.az + sw.vz * dd, -1.15, 1.15); sw.vs += (-22 * sw.spin - 1.6 * sw.vs) * dd; sw.spin += sw.vs * dd; hook.rotation.set(sw.az, 0, -sw.ax); body.rotation.y = -0.36 + sw.spin;
      sw.flap = Math.max(0, sw.flap - dt); const fl = sw.flap > 0 ? Math.sin(t * 38) * 0.7 * Math.min(1, sw.flap * 2) : sw.talk * 0.25; wing.forEach((o, i) => { o.rotation.z = (i ? 1 : -1) * (0.24 + Math.abs(fl)); }); jaw.rotation.x = 0.12 + sw.talk * 0.75;
      if (msgT < 1e8 && msgT > 0) { msgT -= dt; if (msgT <= 0) api.say(''); }
      const cn = S.mode === 'menu' ? 0 : S.hp < 18 ? 3 : S.hp < 38 ? 2 : S.hp < 62 ? 1 : 0; if (cn > crackN) sfx.crack(); crackN = cn; cracks.forEach((m, i) => { const k = i < cn ? 1 : 0; m.visible = k > 0; m.scale.setScalar(k ? Math.min(1, m.scale.x + dt * 9) : 0); });
      tagM.material.color.setScalar(clamp(1.02 - U.uNight.value * 0.45, 0.4, 1)); mon.mesh.visible = boot > 0.35; desk.forEach((o) => o.updateWorldMatrix(true, false));
    },
    monitor(key, draw) { if (key !== monKey) { monKey = key; mon.draw(draw); } },
  };
  return api;
}
