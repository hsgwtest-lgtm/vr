// 起動・VRの入力・毎フレームの順番
import * as THREE from 'three';
import { U, buildSea, wave } from './sea.js';
import { loadModels, buildBeast } from './beast.js';
import { buildCage, buildPlace } from './cage.js';
import { buildGear } from './gear.js';
import { buildFx, buildLife } from './life.js';
import { buildHunt } from './hunt.js';
import { buildGame, load } from './game.js';
import { buildHud } from './hud.js';
import { LINES } from './lines.js';
import { build as shape } from './kit.js';
import { solid } from './sea.js';
import { startSound, pauseSound, setListener, setAir, pulseSound, sfx } from './sound.js';
const $ = (id) => document.getElementById(id), V3 = THREE.Vector3, Q4 = THREE.Quaternion, clamp = THREE.MathUtils.clamp, UP = new V3(0, 1, 0), X = new V3(1, 0, 0), Z = new V3(0, 0, 1);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); $('view').prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, 0.04, 1400), rig = new THREE.Group(); rig.add(camera); scene.add(rig); camera.position.set(0, 1.6, 0);
const S = { mode: 'boot', act: 0, hp: 7, hpMax: 7, score: 0, time: 0, deaths: 0, line: '', lineT: 0, flares: 4, sonar: false, hard: false, checkpoint: 1, cap: 3.4, rise: 0.3 }, pads = [null, null], xr = () => renderer.xr.isPresenting;
const veil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), new THREE.MeshBasicMaterial({ color: 0x020506, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); veil.renderOrder = 1000; veil.frustumCulled = false; camera.add(veil); const flash = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(0xc21808) }, full: { value: 0 } }, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vP; uniform float k, full; uniform vec3 c; void main() { float e = smoothstep(.72, -.1, -normalize(vP).z); gl_FragColor = vec4(c, k * mix(e, 1., full)); }' })); flash.renderOrder = 999; flash.frustumCulled = false; camera.add(flash);
const fade = { k: 1, to: 1, sp: 1 }; let shake = 0, foam = 0, dimTo = 1;
const W = { scene, camera, renderer, S, xr, eyeW: new V3(0, 2, 0), air: () => U.uAir.value > 0.5, best: () => load().best || 0, view: { fade(to, sec) { fade.to = to; fade.sp = 1 / Math.max(0.05, sec); } }, dim: (v) => { dimTo = v; }, shock: (k) => { shake = Math.max(shake, k); pulse(0, 1, 260); pulse(1, 1, 260); }, pulse: (i, s, ms) => pulse(i, s, ms), yaw: () => { camera.getWorldDirection(v); return Math.atan2(v.x, -v.z); }, face: (o) => { camera.getWorldDirection(o); o.y = 0; return o.normalize(); } };
const pulse = (i, s, ms) => { const a = pads[i]?.source?.gamepad?.hapticActuators?.[0]; if (a?.pulse) a.pulse(Math.min(1, s), ms)?.catch?.(() => {}); }, v = new V3(), w = new V3(), q = new Q4(), bar = (k) => $('load').style.setProperty('--k', k), tick = () => new Promise((r) => setTimeout(r));
let sea, place, buoy;
async function build() {
  bar(0.06); const fonts = Promise.race([Promise.all([document.fonts.load('40px "Gaburi UD"', 'あ漢'), document.fonts.load('40px "Dela Gothic One"', 'ガ生')]).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]); const models = await loadModels(bar); await fonts;
  sea = buildSea(scene); await tick(); W.beast = buildBeast(scene, models); W.cage = buildCage(scene); place = buildPlace(scene); bar(0.85); await tick(); W.fx = buildFx(scene); W.life = buildLife(scene, models); W.gear = buildGear(scene, W.cage); W.gear.setup(0); W.hud = buildHud(W); W.hunt = buildHunt(W); W.game = buildGame(W);
  buoy = new THREE.Mesh(shape((k) => { k.cyl(0.42, 0.30, 0.55, 0, 0.12, 0, '#ff6a2a', { seg: 14 }); k.cyl(0.43, 0.43, 0.14, 0, 0.20, 0, '#fff4e2', { seg: 14 }); k.cyl(0.03, 0.03, 0.8, 0, 0.75, 0, '#fff4e2'); k.ball(0.12, 0, 1.2, 0, '#ffd05a', { e: 0.8 }); }), solid()); buoy.frustumCulled = false; scene.add(buoy); const off = []; scene.traverse((o) => { if (!o.visible) { o.visible = true; off.push(o); } }); renderer.compile(scene, camera); for (const t of [models.skin, models.bump, models.scale]) renderer.initTexture(t); off.forEach((o) => { o.visible = false; }); W.life.reset(-57); W.game.title(); bar(1);
}

/* ---- 自分の立ち位置：いつもケージのまん中 ---- */
let rigYaw = 0, recenterIn = 0; const rigOff = new V3();
function recenter(turn) { const f = v.set(0, 0, -1).applyQuaternion(camera.quaternion); if (turn && Math.hypot(f.x, f.z) > 0.15) rigYaw = -Math.atan2(-f.x, -f.z); rigOff.copy(camera.position).setY(0).applyAxisAngle(UP, rigYaw).negate(); }
function placeRig() { rig.rotation.y = rigYaw; rig.position.set(rigOff.x, W.cage.y, rigOff.z); rig.updateMatrixWorld(true); }

/* ---- 手 ---- */
const hands = [0, 1].map(() => ({ on: false, p: new V3(), q: new Q4(), d: new V3(0, 0, -1), was: new V3(), vel: new V3(), lever: false, grip: false }));
for (let i = 0; i < 2; i++) {
  const aim = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), pad = { aim, grip, source: null, side: i }; rig.add(aim, grip);
  aim.addEventListener('connected', (e) => { pad.source = e.data; pad.side = e.data.handedness === 'left' ? 0 : 1; pads[pad.side] = pad; }); aim.addEventListener('disconnected', () => { if (pads[pad.side] === pad) { pads[pad.side] = null; letGo(pad.side); } pad.source = null; });
  aim.addEventListener('selectstart', () => { if (W.game.go()) return; if (pad.side === 1) fire(); else take(0); }); aim.addEventListener('selectend', () => { if (pad.side === 0) letGo(0); }); aim.addEventListener('squeezestart', () => { if (!W.game.go()) take(pad.side); }); aim.addEventListener('squeezeend', () => letGo(pad.side));
}
W.hands = hands;
/* つかむ：近くのレバーか、発炎筒 */
function take(i) { const h = hands[i], { cage, gear } = W; h.grip = true; if (h.p.distanceTo(cage.knob(v)) < 0.17) { h.lever = true; pulse(i, 0.5, 40); return; } let best = 0.17, f = -1; gear.flares.forEach((s, k) => { if (s.state !== 'rack') return; const l = Math.min(h.p.distanceTo(gear.rackPos(k, v)), h.p.distanceTo(v.setY(v.y + 0.09))); if (l < best) { best = l; f = k; } }); if (f >= 0 && !gear.held[i] && (S.mode === 'play' || S.mode === 'title')) { gear.take(f, i); sfx.flare(h.p); pulse(i, 0.7, 80); } }
function letGo(i) { const h = hands[i]; h.grip = h.lever = false; if (W.gear?.held[i]) { v.copy(h.vel).multiplyScalar(3.2).clampLength(0, 15); W.gear.drop(i, v); pulse(i, 0.4, 40); } }
let ammoNote = 0; function fire(dir) { if (S.mode !== 'play' && S.mode !== 'title') return; const g = W.gear; if (!g.fire(dir)) { sfx.empty(); return; } sfx.shoot(g.gun.position); pulse(1, 1, 60); kick = 1; ammoNote = 1; }
let kick = 0; const gq = new Q4(), OFF = new V3(0, 0.075, -0.075);
/* 手袋を、にぎった棒の向き（grip）から、手のひらの向きへ */
const PALM = [0, 1].map((i) => new Q4().setFromAxisAngle(Z, (i ? -1 : 1) * 1.30).multiply(new Q4().setFromAxisAngle(X, -0.10)));
function readHands(dt) {
  const g = W.gear; kick = Math.max(0, kick - dt * 5);
  if (xr()) for (let i = 0; i < 2; i++) {
    const p = pads[i], h = hands[i]; h.on = !!p?.source && !p.source.hand; if (!h.on) { g.root[i].visible = false; if (i) g.gun.visible = false; continue; } p.grip.getWorldPosition(h.p); p.aim.getWorldQuaternion(h.q); h.d.set(0, 0, -1).applyQuaternion(h.q); w.copy(h.p); w.y -= W.cage.y; v.copy(w).sub(h.was).divideScalar(Math.max(dt, 1e-3)); h.vel.lerp(v, 0.45); h.was.copy(w);
    const root = g.root[i]; root.visible = true; root.position.copy(h.p); root.quaternion.copy(h.q).multiply(PALM[i]); const fist = i === 1 || h.grip || !!p.source.gamepad?.buttons[1]?.pressed; g.hand[i][0].visible = !fist; g.hand[i][1].visible = fist; if (h.lever) { W.cage.grab(v.copy(h.p)); if (Math.abs(W.cage.angle) < 0.6) pulse(i, 0.15, 12); } if (i) { g.gun.visible = true; gq.copy(h.q).multiply(q.setFromAxisAngle(X, kick * 0.22)); g.gun.quaternion.copy(gq); g.gun.position.copy(OFF).applyQuaternion(gq).add(h.p); }
  } else { camera.getWorldQuaternion(gq); g.root[0].visible = g.root[1].visible = false; g.gun.visible = S.mode !== 'boot'; const a = Math.min(1, camera.aspect * 1.2); g.gun.quaternion.copy(gq).multiply(q.setFromAxisAngle(X, kick * 0.2)); g.gun.position.set(0.25 * a, -0.23 + kick * 0.02, -0.60).applyQuaternion(gq).add(W.eyeW); hands[0].p.set(-0.24 * a, -0.18, -0.45).applyQuaternion(gq).add(W.eyeW); hands[0].q.copy(gq); hands[0].d.set(0, 0, -1).applyQuaternion(gq); }
  const l = hands[0]; if (xr() && !l.on) { camera.getWorldDirection(l.d); l.p.copy(W.eyeW); } U.uLampP.value.set(0, xr() ? 0.044 : 0, -0.09).applyQuaternion(xr() && l.on ? g.root[0].quaternion : l.q).add(l.p); U.uLampD.value.copy(l.d);
}

/* ---- 1歩ぶん進める ---- */
let clock = 0, wasAir = true;
function step(dt) {
  clock += dt; const { cage, beast, hunt, gear, game, fx, life, hud } = W; game.update(dt); placeRig(); camera.getWorldPosition(W.eyeW); const air = W.eyeW.y > wave(W.eyeW.x, W.eyeW.z, clock); if (air !== wasAir) { wasAir = air; if (S.mode !== 'boot' && fade.k < 0.6) { foam = 1; sfx.surface(); if (air) fx.spray(v.set(0, 0, 0), 60, 3, 2.6); else fx.bubble(cage.center, 90, 2.6, 0.09); } setAir(air); } sea.update(clock, air); place.update(cage.y); U.uDim.value += (dimTo - U.uDim.value) * Math.min(1, dt * 5);
  readHands(dt); S.flares = gear.count(); cage.update(dt, clock, S, beast, hands[0].lever || hands[1].lever); cage.group.updateMatrixWorld(true); hunt.update(dt); if (cage.jolt > 0.5) { pulse(0, cage.jolt * 0.6, 30); pulse(1, cage.jolt * 0.6, 30); }
  const loaded = gear.wait; gear.update(dt * (hunt.slow < 0.9 ? Math.max(0.55, hunt.slow) : 1), clock, hands, (kind, p) => { const ok = hunt.shot(kind, p); if (ok) { shakeGun(); S.score += kind === 'eye' ? 150 : 100; } }, beast, fx, air); if (loaded > 0.05 && gear.wait <= 0.05 && S.mode !== 'boot') { sfx.reload(); }
  buoy.visible = S.mode === 'title' && air; if (buoy.visible) { buoy.position.set(-2.6, wave(-2.6, -7, clock) + 0.05, -7); buoy.rotation.set(Math.sin(clock * 0.9) * 0.14, 0, Math.cos(clock * 0.7) * 0.14); for (const f of gear.fly) if (f.on && f.p.distanceTo(v.copy(buoy.position).setY(0.55)) < 1.5) { f.on = false; fx.spray(buoy.position, 16, 2.5, 1); game.buoy(); } }
  life.update(dt, clock, cage, air); fx.update(dt); hud.update(dt, W.eyeW, hunt, beast);
  fade.k = clamp(fade.k + Math.sign(fade.to - fade.k) * Math.min(Math.abs(fade.to - fade.k), dt * fade.sp), 0, 1); shake = Math.max(0, shake - dt * 1.3); foam = Math.max(0, foam - dt * 1.5); const out = xr() ? clamp((Math.max(Math.abs(W.eyeW.x), Math.abs(W.eyeW.z)) - 1.0) * 4, 0, 0.92) : 0; veil.material.opacity = Math.max(fade.k, out); veil.visible = veil.material.opacity > 0.004; const u = flash.material.uniforms; if (foam > shake) { u.k.value = foam * 0.9; u.full.value = 1; u.c.value.setRGB(0.80, 0.93, 0.92); } else { u.k.value = Math.max(shake * 0.75, S.alarm ? 0.10 + 0.08 * Math.sin(clock * 9) : 0); u.full.value = 0; u.c.value.setRGB(0.76, 0.09, 0.03); } flash.visible = u.k.value > 0.01;
  U.uZap.value.w = Math.max(0, U.uZap.value.w - dt * 4); pulseSound(dt, hunt.near, S, cage.on && S.mode === 'play' && cage.vy > 0.05, (d) => { if (fade.k < 0.5) setTimeout(() => { v.set(0, -0.18, -0.16).applyQuaternion(camera.getWorldQuaternion(q)).add(W.eyeW); fx.bubble(v, 5, 0.12, 0.022); }, d * 1000); }); camera.getWorldDirection(v); setListener(W.eyeW, v, w.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(q)));
}
const shakeGun = () => { W.beast.nose(v); U.uZap.value.set(v.x, v.y, v.z, 1); pulse(1, 0.9, 120); };
/* コマ落ちが続いたら、次にVRへ入るときの解像度を少し下げる */
let avg = 1 / 72, slowT = 0, scale = 1; try { scale = clamp(+localStorage.getItem('gaburi-scale') || 1, 0.7, 1); } catch { /* 保存できない端末 */ } renderer.xr.setFramebufferScaleFactor(scale);
function watch(dt) { if (!xr() || S.mode !== 'play' || dt <= 0 || dt > 0.045) return; avg += (dt - avg) * 0.02; slowT = avg > 1 / 63 ? slowT + dt : 0; if (slowT > 5 && scale > 0.71) { slowT = -20; scale -= 0.1; try { localStorage.setItem('gaburi-scale', scale.toFixed(2)); } catch { /* 保存できない端末 */ } } }
let last = 0, paused = false, ready = false, failed = false, session = null;
function frame(ms) {
  const dt = clamp((ms - last) / 1000, 0, 0.05); last = ms; if (!ready) return; if (xr() && recenterIn > 0 && renderer.xr.getCamera().cameras.length && --recenterIn === 0) recenter(true);
  if (!paused) { try { step(dt); } catch (e) { if (!failed) console.error(e); failed = true; } watch(dt); } renderer.render(scene, camera); if (!xr()) screenHud();      // どこかで失敗しても、ゴーグルの映像は止めない
}

/* ---- スマホ・PCのお試し ---- */
let yaw = 0, pitch = -0.05, drag = null, key = ''; const el = renderer.domElement, ray = new THREE.Raycaster();
const look = () => { if (!xr()) { camera.position.set(0, 1.6, 0); camera.rotation.set(pitch, yaw, 0, 'YXZ'); } };
el.addEventListener('pointerdown', (e) => { startSound(); drag = { x: e.clientX, y: e.clientY, m: 0 }; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', (e) => { if (!drag || xr()) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; yaw += dx * 0.0062; pitch = clamp(pitch + dy * 0.0052, -1.45, 1.3); look(); });
el.addEventListener('pointerup', (e) => { if (drag && drag.m < 12 && ready && !xr()) { if (!W.game.go()) { const r = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera); let far = 14; for (const p of [W.beast.mouth(new V3()), W.beast.eye(new V3(), 1), W.beast.eye(new V3(), -1), buoy.position.clone().setY(0.6)]) { v.copy(p).sub(ray.ray.origin); if (v.angleTo(ray.ray.direction) < 0.16) { far = v.length(); break; } } W.gear.gun.getWorldPosition(w); fire(ray.ray.at(far, new V3()).sub(w).normalize()); } } drag = null; }); el.addEventListener('pointercancel', () => { drag = null; });
const act = { lever() { if (!W.cage.on) W.cage.pull(); }, flare() { if (S.mode !== 'play') return; const f = W.gear.flares.find((s) => s.state === 'rack'); if (!f) return; W.gear.take(f.i, 0); sfx.flare(W.eyeW); camera.getWorldDirection(v); setTimeout(() => { if (W.gear.held[0] === f) W.gear.drop(0, v.clone().multiplyScalar(13).setY(v.y * 13 + 1.5)); }, 260); } };
for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('click', () => { startSound(); if (ready) act[b.dataset.act](); }); addEventListener('keydown', (e) => { if (!ready || xr() || e.repeat) return; if (e.code === 'KeyE') act.lever(); if (e.code === 'KeyF') act.flare(); if (e.code === 'Space') { e.preventDefault(); if (!W.game.go()) fire(); } });
function screenHud() { const on = S.mode === 'title' || S.mode === 'dive' || S.mode === 'play' || S.mode === 'win', k = [S.line, S.mode, S.hp, Math.round(-W.cage.y), S.flares, W.cage.on, S.leverHint].join(); if (k === key) return; key = k; const say = $('say'); say.hidden = !S.line; if (S.line) say.replaceChildren(...LINES[S.line].split('|').map((t) => Object.assign(document.createElement('span'), { textContent: t }))); $('hud').hidden = !on; $('pads').hidden = !on; $('info').hidden = S.mode !== 'play'; $('info').textContent = `深さ ${Math.max(0, Math.round(-W.cage.y))}m　ケージ ${'■'.repeat(Math.max(0, S.hp))}${'□'.repeat(Math.max(0, S.hpMax - S.hp))}`; $('bLever').classList.toggle('hot', !!S.leverHint); $('bLever').disabled = W.cage.on; $('bFlare').disabled = S.mode !== 'play' || !S.flares; $('bFlare').textContent = `発炎筒 ${S.flares}`; document.body.classList.toggle('play', S.mode !== 'title'); }
function resize() { const a = $('view').clientWidth, b = $('view').clientHeight; if (xr() || !a || !b) return; camera.aspect = a / b; camera.fov = a < b ? 88 : 72; camera.updateProjectionMatrix(); renderer.setSize(a, b); setPx(); } new ResizeObserver(resize).observe($('view'));
function setPx() { if (!sea) return; const p = xr() ? 780 : renderer.domElement.height * camera.projectionMatrix.elements[5] / 2; sea.setPx(p); W.fx.setPx(p); }

/* ---- VRに入る ---- */
const button = $('enter'), note = $('note'), HOW = matchMedia('(pointer: coarse)').matches ? 'ここでは、ドラッグで見まわし、タップで撃つお試しができます。「レバー」で潜ります。' : 'ここでは、ドラッグで見まわし、クリックで撃つお試しができます。E＝レバー、F＝発炎筒。';
function noVR(m) { button.hidden = true; note.textContent = m + HOW; } async function checkVR() { if (!window.isSecureContext) return noVR('https:// のURLで開くと、VRに入れます。'); const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false); if (!ok) return noVR('Quest 2 のブラウザで開くと、VRで襲われます。'); button.hidden = false; note.textContent = '立って遊びます。まわりを振り向くので、物のない場所で。大きな音と、急に襲われる場面があります。'; }
button.addEventListener('click', async () => {
  startSound(); button.disabled = true;
  try {
    session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); session.addEventListener('end', () => { session = null; paused = false; pauseSound(false); document.body.classList.remove('in-vr'); setTimeout(() => { rigYaw = 0; rigOff.set(0, 0, 0); recenterIn = 0; hands.forEach((h, i) => letGo(i)); look(); W.game.title(); resize(); }); }); session.addEventListener('visibilitychange', () => { paused = !!session && session.visibilityState !== 'visible'; pauseSound(paused); });
    await renderer.xr.setSession(session); renderer.xr.getReferenceSpace()?.addEventListener('reset', () => { recenterIn = 3; }); const hz = session.supportedFrameRates; if (hz && [...hz].includes(72)) session.updateTargetFrameRate?.(72).catch(() => {}); document.body.classList.add('in-vr'); recenterIn = 8; setPx(); W.game.title(); setTimeout(() => W.game.hello(), 1800);
  } catch (err) { note.textContent = `VRに入れませんでした（${err.name}）。ヘッドセットをかぶり直して、もう一度押してください。`; session?.end().catch(() => {}); } finally { button.disabled = false; }
});
document.addEventListener('visibilitychange', () => { if (!session) { paused = document.hidden; pauseSound(paused); } }); addEventListener('pointerdown', startSound, { once: true });
renderer.setAnimationLoop(frame);
build().then(() => { ready = true; look(); resize(); document.body.classList.add('ready'); checkVR(); navigator.xr?.addEventListener?.('devicechange', checkVR); }).catch((e) => { console.error(e); note.textContent = `準備できませんでした（${e.message}）。ページを開き直してください。`; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
window.__vr = { W, S, renderer, scene, camera, rig, hands, step, recenter, fire, take, letGo, look(y, p) { yaw = y; pitch = p; look(); }, get ready() { return ready; }, stop() { renderer.setAnimationLoop(null); }, fade };      // 動作確認用
