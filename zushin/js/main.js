// 起動・VRの入力・毎フレームの順番
import * as THREE from 'three';
import { U, lit, Shadow, CAST, CABIN, bakeAO } from './shade.js';
import { Bank } from './bank.js';
import { buildCity, STATIC, ground } from './city.js';
import { buildTown } from './town.js';
import { buildAir } from './air.js';
import { buildRobot, drawHand, handQuat, EYE } from './robot.js';
import { buildKaiju } from './kaiju.js';
import { buildCockpit } from './cockpit.js';
import { FLOOR } from './cockpit-model.js';
import { buildFx } from './fx.js';
import { buildCombat } from './combat.js';
import { buildBase, HOME, STAND } from './base.js';
import { chickFx } from './chick.js';
import { buildGame, newState } from './game.js';
import { buildPad } from './pad.js';
import { LINES } from './lines.js';
import { startSound, pauseSound, setListener, setMouth, setRoom, voiceLevel, sfx } from './sound.js';

const $ = (id) => document.getElementById(id), V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, UP = new V3(0, 1, 0), HAND = 1 / 23;      // 自分の手は、ロボの手の23分の1
const tick = () => new Promise((r) => setTimeout(r)), bar = (k, t) => { $('load').style.setProperty('--k', k); if (t) $('note').textContent = t; };

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); renderer.info.autoReset = false; $('view').prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.04, 2400), rig = new THREE.Group(); rig.add(camera); scene.add(rig);      // rig = 自分のいる部屋。ロボに乗っている間は操縦席に重なって動く
const S = newState(), pads = [null, null], pulse = (i, s, ms) => { const a = pads[i]?.source?.gamepad?.hapticActuators?.[0]; if (a?.pulse) a.pulse(Math.min(1, s), ms)?.catch?.(() => {}); };
const W = { scene, camera, renderer, S, pulse, sound: startSound, eyeW: new V3(), inXR: () => renderer.xr.isPresenting, hands: [0, 1].map(() => ({ on: false, o: new V3(), d: new V3(0, 0, -1) })), lasers: [0, 1].map(() => ({ on: false, o: new V3(), d: new V3(0, 0, -1), trig: false })), touch: [0, 1].map(() => ({ on: false, tip: new V3(), palm: new V3(), grip: false })), nearChick: [false, false] };

let shS, shD, shC, bank, clock = 0, frameN = 0, cityT = 0;
async function build() {
  bar(0.05); await Promise.race([document.fonts.load('40px "Zushin Maru"', 'あア漢0').catch(() => {}), new Promise((r) => setTimeout(r, 3500))]);
  const mat = lit({ RIM: 1 }), cab = lit({ CAB: 1 }), one = new THREE.Matrix4(); bank = new Bank(scene); Object.assign(W, { mat, bank });
  bar(0.15); await tick(); const city = W.city = buildCity(scene), town = W.town = buildTown(scene, city); bar(0.35); await tick(); const air = W.air = buildAir(scene); air.gull.material = city.std;
  const R = W.R = buildRobot(scene, bank, mat, cab); for (const k in R.geo) { bakeAO(renderer, [[R.geo[k], one]], { dirs: 32 }); if (/palm|finger|cuff/.test(k)) bank.add('h_' + k, R.geo[k], k[0] === 'f' ? 10 : k === 'cuff' ? 2 : 1, mat); } R.ground = (x, z) => ground(x, z);
  bar(0.55); await tick(); const cockpit = W.cockpit = buildCockpit(R.eye, bank, cab, city, W), [shell, desks, floor] = cockpit.parts; R.cockpit = cockpit;
  bakeAO(renderer, [[shell.geometry, one], [desks.geometry, one], [floor.geometry, one.clone().makeTranslation(0, FLOOR, 0)]], { dirs: 64, res: 512, low: -0.75, min: 0.03, gain: 2.4, pow: 0.8, eps: 0.004, weight: (d) => (d.y > 0 ? 1 : 0.55) }); cockpit.group.traverse((o) => { if (o.isMesh && !o.material.transparent) o.renderOrder = -10; });
  bar(0.75); await tick(); W.fx = buildFx(scene, bank, R.root); chickFx(bank); W.K = buildKaiju(bank, mat, W.fx, city); W.K.bake(renderer); bar(0.9); await tick(); W.combat = buildCombat(W); W.base = buildBase(W);
  city.onEvent = (type, b) => { const v = new V3(b.x, 2, b.z); if (type !== 'collapse') return; W.fx.dust(v, 12, 4.6, b.w * 0.9); W.fx.debris(v.setY(b.h * 0.55), [b.col, '#8d8578', '#5d5a60'], 20, 9, 1.2); sfx.crumble(v); };
  shS = new Shadow(2048, 215, 130, 900, STATIC, 'uShS', 'uSM'); shD = new Shadow(1536, 35, 35, 240, CAST, 'uShD', 'uDM'); shC = new Shadow(512, 1.7, 1.7, 7, CABIN, 'uShC', 'uCM');
  camera.add(veil); W.view = view; W.game = buildGame(W); W.pad = buildPad(W, renderer.domElement); W.game.menu(); warm(); bar(1);
}

/* はじめて出る効果で画面が引っかからないよう、すべての素材を先に準備しておく */
function warm() { const off = []; scene.traverse((o) => { if (!o.visible) { o.visible = true; off.push(o); } }); renderer.compile(scene, camera); off.forEach((o) => { o.visible = false; }); }
/* ---- 暗転 ---- */
const veil = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0a0d12, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); veil.renderOrder = 999; veil.frustumCulled = false; const fade = { k: 1, to: 1, sp: 1 };
/* ---- 自分の部屋を、どこに置くか ---- */
const rigP = new V3(0, EYE - 1.6, 0), yawQ = new THREE.Quaternion(); let rigYaw = 0, place = 'plaza', recenterIn = 0;
const toRobot = (p, out) => out.copy(p).applyQuaternion(yawQ).add(rigP);
/* いまの頭の位置と向きを、操縦席の目（または広場の立ち位置）に合わせる */
function recenter(turn) {
  const f = new V3(0, 0, -1).applyQuaternion(camera.quaternion); if (turn && Math.hypot(f.x, f.z) > 0.15) rigYaw = -Math.atan2(-f.x, -f.z); yawQ.setFromAxisAngle(UP, rigYaw); const h = camera.position.clone(); if (h.y < 0.3) h.y = 1.6;
  rigP.set(0, place === 'cockpit' ? EYE : h.y, 0).sub(h.applyQuaternion(yawQ)); W.base.height(place === 'plaza' ? camera.position.y || 1.6 : 1.6); if (place === 'cockpit') W.cockpit.floor.position.y = clamp(rigP.y - EYE, -1.95, -0.75);
}
const view = {
  plaza() { place = 'plaza'; setRoom(false); W.R.settle(); W.cockpit.group.visible = false; bank.hide('head', false); W.pad?.look(0, 0); W.base.far(!renderer.xr.isPresenting); resize(); recenter(); placeRig(); $('hud').hidden = true; document.body.classList.remove('play'); }, cockpit() { place = 'cockpit'; setRoom(true); W.R.settle(); W.cockpit.group.visible = true; bank.hide('head', true); W.pad?.look(0, -0.16); resize(); recenter(); placeRig(); document.body.classList.add('play'); },
  fade(to, sec) { fade.to = to; fade.sp = 1 / Math.max(0.05, sec); },
};
function placeRig() { const R = W.R; if (place === 'cockpit') { rig.quaternion.copy(R.root.quaternion).multiply(yawQ); rig.position.copy(rigP).applyQuaternion(R.root.quaternion).add(R.pos); } else { rig.quaternion.copy(yawQ); rig.position.set(HOME.x + rigP.x, 0.34 + rigP.y, HOME.z + rigP.z + (renderer.xr.isPresenting ? 0 : 1.6)); } rig.updateMatrixWorld(true); }

/* ---- コントローラー ---- */
for (let i = 0; i < 2; i++) {
  const aim = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i); rig.add(aim, grip); const pad = { aim, grip, source: null, side: i, hold: false, press: false };
  aim.addEventListener('connected', (e) => { pad.source = e.data; pad.side = e.data.handedness === 'left' ? 0 : 1; pads[pad.side] = pad; });
  aim.addEventListener('disconnected', () => { if (pads[pad.side] === pad) pads[pad.side] = null; pad.source = null; pad.hold = false; W.combat?.release(pad.side); });
  aim.addEventListener('selectstart', () => { pad.press = true; if (!W.nearChick[pad.side]) W.combat?.press(pad.side); }); aim.addEventListener('selectend', () => W.combat?.release(pad.side)); aim.addEventListener('squeezestart', () => { pad.hold = true; }); aim.addEventListener('squeezeend', () => { pad.hold = false; });
}
const input = { move: 0, turn: 0, headL: new V3(0, EYE, 0), hands: [0, 1].map(() => ({ present: false, posL: new V3(), quatL: new THREE.Quaternion(), aimL: new V3(0, 0, -1), grip: false, trig: false })) }, gloves = [0, 1].map(() => ({ on: false, M: new THREE.Matrix4(), curl: [0.3, 0.3, 0.3, 0.3, 0.3], tip: { p: new V3(), was: new V3(), slow: true, chick: 0 } })), tips = [null, null];
const dead = (x) => (Math.abs(x) < 0.14 ? 0 : (x - Math.sign(x) * 0.14) / 0.86), q = new THREE.Quaternion(), v = new V3(), w = new V3(), sc = new V3().setScalar(HAND);
function readXR(dt) {
  toRobot(camera.position, input.headL); let mv = 0, tn = 0;
  for (let i = 0; i < 2; i++) {
    const p = pads[i], h = input.hands[i], g = gloves[i]; h.present = g.on = !!p?.source && !p.source.hand && p.grip.visible !== false; if (!h.present) continue; const gp = p.source.gamepad, b = gp?.buttons || [], ax = gp?.axes || []; toRobot(p.grip.position, h.posL); h.quatL.copy(yawQ).multiply(p.grip.quaternion); h.aimL.set(0, 0, -1).applyQuaternion(p.aim.quaternion).applyQuaternion(yawQ); h.grip = p.hold; h.trig = !!b[0]?.pressed;
    let x = dead(ax[2] ?? 0), y = dead(ax[3] ?? 0); if (Math.abs(x) < Math.abs(y) * 0.38) x = 0; if (Math.abs(y) < Math.abs(x) * 0.25) y = 0; if (Math.abs(x) > Math.abs(tn)) tn = x; if (Math.abs(y) > Math.abs(mv)) mv = -y;      // まっすぐ歩くとき、わずかな傾きで曲がらない
    const t0 = b[0]?.value ?? 0, s0 = b[1]?.value ?? 0, want = [b[0]?.touched || t0 > 0.02 ? 0.42 + t0 * 0.58 : 0.03, 0.34 + s0 * 0.66, 0.36 + s0 * 0.64, 0.38 + s0 * 0.62, b.slice(3).some((k) => k?.touched) ? 0.72 : 0.16]; for (let k = 0; k < 5; k++) g.curl[k] += (want[k] - g.curl[k]) * Math.min(1, dt * 22);
  }
  input.move = mv; input.turn = tn;
}
/* 自分の手袋・指先・照準の線を、世界の位置にする */
function hands(dt) {
  const xr = renderer.xr.isPresenting, menu = S.mode === 'menu' || S.mode === 'result';
  for (let i = 0; i < 2; i++) {
    const p = pads[i], g = gloves[i], h = W.hands[i], l = W.lasers[i], c = input.hands[i]; tips[i] = null; l.on = false; l.trig = false; const tc = W.touch[i];
    if (!xr) { W.nearChick[i] = false; h.on = S.mode === 'play'; h.o.copy(W.eyeW); camera.getWorldDirection(h.d); g.on = false; continue; } h.on = c.present; tc.on = c.present; W.nearChick[i] = false; if (!c.present) continue;
    p.aim.getWorldPosition(h.o); h.d.set(0, 0, -1).applyQuaternion(p.aim.getWorldQuaternion(q)); p.grip.getWorldPosition(v); handQuat(p.grip.getWorldQuaternion(q), i, q); g.M.compose(v, q, sc);
    const s = i ? 1 : -1, k = g.curl[0]; w.set(-0.84 * s, 0.12 - k * 1.7, -3.1 + k * 1.5).applyMatrix4(g.M); g.tip.slow = w.distanceTo(g.tip.was) < Math.max(0.02, dt * (S.mode === 'play' ? 1.1 : 2.2)); g.tip.was.copy(w); g.tip.p.copy(w); if (!R_busy(i)) tips[i] = g.tip; /* ひよこに近い手は、光の線を消して、さわる・つまむ手になる */
    const pet = (menu ? W.base : W.cockpit).chick; tc.tip.copy(g.tip.p); tc.palm.set(0, -0.2, -0.9).applyMatrix4(g.M); const near = Math.min(pet.pos(w).distanceTo(tc.palm), w.distanceTo(tc.tip)); W.nearChick[i] = near < (menu ? 0.24 : 0.15); tc.grip = c.grip || (c.trig && W.nearChick[i]) || (tc.grip && c.trig); l.on = menu && !W.nearChick[i] && !tc.grip; l.o.copy(h.o); l.d.copy(h.d); l.trig = l.on && p.press; p.press = false;
  }
}
const R_busy = (i) => W.R.fists[i].charging;
/* 広場では、ロボが向かい合って同じ動きをする（鏡うつし）*/
const face = { move: 0, turn: 0, headL: new V3(0, EYE, 0), hands: [0, 1].map(() => ({ present: false, posL: new V3(), quatL: new THREE.Quaternion(), aimL: new V3(0, 0, -1), grip: false, trig: false })) };
function mirror() { for (let i = 0; i < 2; i++) { const a = input.hands[1 - i], b = face.hands[i]; b.present = a.present; b.posL.copy(a.posL).sub(input.headL); b.posL.x *= -1; b.posL.add(face.headL); b.quatL.set(a.quatL.x, -a.quatL.y, -a.quatL.z, a.quatL.w); b.aimL.copy(a.aimL); b.aimL.x *= -1; b.grip = a.grip; } return face; }

/* ---- 1歩ぶん進める ---- */
let blinkT = 2, weight = [0, 0], bumpT = 0;
function step(dt) {
  clock += dt; const xr = renderer.xr.isPresenting, { R, city, town, air, fx, combat, cockpit, base, K, pad, game } = W, aboard = place === 'cockpit'; if (xr) readXR(dt); else pad.read(dt, input, camera, toRobot);
  if (aboard) { w.copy(R.pos); R.move(dt, input); v.copy(R.pos).sub(w); const go = v.length(), wall = city.push(R.pos, 4.3); bumpT -= dt; if (wall && go > dt * 5 && R.pos.distanceTo(w) < go * 0.4 && bumpT <= 0) { bumpT = 0.9; R.speed *= 0.2; sfx.thud(w); fx.dust(R.forward(w).multiplyScalar(4.5).add(R.pos).setY(3), 4, 1.6, 4); cockpit.kickChick(0.9); pulse(0, 0.6, 70); pulse(1, 0.6, 70); } } R.settle(); placeRig(); camera.getWorldPosition(W.eyeW); if (!xr) pad.tap(camera); hands(dt);
  R.arms(combat.slow > 0 ? dt * 0.2 : dt, aboard ? input : mirror()); combat.update(dt); game.update(dt, tips);
  if (xr && aboard) R.fists.forEach((f, i) => { weight[i] -= dt; if (f.lag > 4.5 && weight[i] <= 0 && f.hitT > 0.2) { weight[i] = 0.07; pulse(i, Math.min(0.24, f.lag * 0.016), 18); } });      // 腕の重さを、小さなふるえで返す
  city.update(dt, fx.smoke); town.update(dt, aboard || S.mode !== 'boot' ? R : null, K.list, W.eyeW, S.show); air.update(dt, W.eyeW); veil.material.opacity = fade.k = clamp(fade.k + Math.sign(fade.to - fade.k) * Math.min(Math.abs(fade.to - fade.k), dt * fade.sp), 0, 1); veil.visible = fade.k > 0.004;
  if (!aboard) { R.toLocal(W.eyeW, v).sub(R.eye.position).normalize(); R.gaze.lerp(v.set(clamp(v.x * 1.4, -1, 1), clamp(v.y * 1.2, -1, 1), v.z), Math.min(1, dt * 3)); blinkT -= dt; if (blinkT < -0.16) blinkT = 1.6 + Math.random() * 3.4; R.blink = blinkT < 0 ? Math.abs(blinkT + 0.08) / 0.08 : 1; }
  bank.begin(); const talk = voiceLevel(); setMouth((aboard ? cockpit : base).chick.pos(v)); if (aboard) { cockpit.talk(talk); cockpit.update(dt, R, S, K.list, game.goal, input.move, input.turn); } else base.talk(talk); R.pose(clock); K.draw(clock); combat.draw(bank, clock); base.draw(bank); fx.draw(W.eyeW, R.fists); if (xr) gloves.forEach((g, i) => { if (!g.on || (aboard && R.guardK > 0.45)) return; const pre = aboard ? 'g_' : 'h_'; drawHand(bank, pre, i, g.M, g.curl, 0, 1, 0.35 + R.fists[i].charge * 1.5); bank.put(pre + 'cuff', g.M); }); bank.end();
  camera.getWorldDirection(v); setListener(W.eyeW, v, w.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(q)));
}
/* ---- 影：町は変わったときだけ、ロボと怪獣は毎回、操縦席は1回おき ---- */
function shadows(dt) {
  const R = W.R, sun = U.uSun.value; cityT -= dt; if ((W.city.dirty && cityT <= 0) || !frameN) { W.city.dirty = false; cityT = 0.2; shS.h = 215 * sun.y + 42; shS.cam.top = shS.h; shS.cam.bottom = -shS.h; shS.aim(v.set(0, 0, -10), sun); shS.render(renderer, scene); }
  if (place === 'cockpit') R.forward(v).multiplyScalar(12).add(R.pos); else v.set(STAND.x, 0, STAND.z + 8); if (heavy < 1 || frameN % 2 === 0) { shD.aim(v, sun); shD.render(renderer, scene); } R.eye.getWorldPosition(v); U.uCabI.value.copy(R.eye.matrixWorld).invert(); if (place === 'cockpit' ? frameN % (heavy ? 5 : 2) === 0 : !frameN) { shC.aim(v, sun, w.set(0, 1, 0.001).applyQuaternion(R.root.quaternion)); shC.render(renderer, scene); } frameN++;
}
/* 重いときの自動調整：コマ落ちが続いたら影の更新を減らし、次にVRへ入るときの解像度も少し下げる */
let heavy = 0, slowT = 0, avg = 1 / 72; const SCALE = 'zushin-scale'; let scale = 1; try { scale = clamp(+localStorage.getItem(SCALE) || 1, 0.8, 1); } catch { /* 保存できない端末 */ } renderer.xr.setFramebufferScaleFactor(scale);
function watch(dt) { if (!renderer.xr.isPresenting || S.mode !== 'play' || dt <= 0 || dt > 0.045) return; avg += (dt - avg) * 0.02; slowT = avg > 1 / 63 ? slowT + dt : Math.max(0, slowT - dt * 2); if (slowT < 4) return; slowT = 0; if (heavy < 1) heavy = 1; else if (scale > 0.81) { scale -= 0.1; try { localStorage.setItem(SCALE, scale.toFixed(2)); } catch { /* 保存できない端末 */ } heavy = 2; } }
let last = 0, paused = false, session = null, ready = false, failed = false;
function frame(ms) {
  const dt = clamp((ms - last) / 1000, 0, 0.05); last = ms; if (!ready) return; if (renderer.xr.isPresenting && recenterIn > 0 && renderer.xr.getCamera().cameras.length && --recenterIn === 0) recenter(true); renderer.info.reset(); if (!paused) { try { step(dt); } catch (e) { if (!failed) console.error(e); failed = true; } shadows(dt); watch(dt); }      // どこかで失敗しても、ゴーグルの映像は止めない
  renderer.render(scene, camera); if (!renderer.xr.isPresenting) hud();
}

/* ---- ゴーグルなしのときの表示 ---- */
let hudKey = ''; function hud() { const on = place === 'cockpit' && S.mode !== 'boot', k = on ? [S.bubT > 0 ? S.bub : S.line, Math.round(S.hp / 2), Math.round(S.energy / 2), Math.round(S.city), S.score, S.left, W.R.fists[1].held ? 1 : 0].join() : ''; if (k === hudKey) return; hudKey = k; $('hud').hidden = !on; if (!on) return; $('say').replaceChildren(...(S.bubT > 0 ? S.bub : LINES[S.line] || S.stage.name).split('|').map((t) => Object.assign(document.createElement('span'), { textContent: t }))); for (const [id, n] of [['b1', S.hp], ['b2', S.energy], ['b3', S.city]]) { $(id).style.setProperty('--k', n / 100); $(id).classList.toggle('low', n < 30); } $('pt').textContent = S.score.toLocaleString(); $('grab').textContent = W.R.fists[1].held ? 'なげる' : 'つかむ'; }
function resize() { const wd = $('view').clientWidth, h = $('view').clientHeight; if (renderer.xr.isPresenting || !wd || !h) return; camera.aspect = wd / h; camera.fov = place === 'plaza' ? clamp(2 * Math.atan(0.56 / camera.aspect) * 57.3, 88, 100) : clamp(2 * Math.atan(Math.tan(0.62) / Math.min(1.25, camera.aspect)) * 57.3, 62, 92); camera.updateProjectionMatrix(); renderer.setSize(wd, h); } new ResizeObserver(resize).observe($('view'));

/* ---- VRに入る ---- */
const button = $('enter'), note = $('note');
const TOUCH = matchMedia('(pointer: coarse)').matches, HOW = TOUCH ? 'ここでは、画面のボタンでためせます。台の「出撃」をタップ！' : 'ここでは、キーボードでためせます。WASD＝歩く・まがる、F＝なぐる、クリック＝ビーム、スペース＝ガード、E＝つかむ、Q＝ロケットパンチ。Enterで出撃！';
function noVR(m) { button.hidden = true; note.textContent = `${m}${HOW}`; }
async function checkVR() { if (!window.isSecureContext) return noVR('https:// のURLで開くと、VRに入れます。'); const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false); if (!ok) return noVR('Quest 2 のブラウザで開くと、VRで乗りこめます。'); button.hidden = false; note.textContent = '立っても座っても遊べます。腕を大きく振るので、まわりに物がない場所で。'; }
button.addEventListener('click', async () => {
  startSound(); button.disabled = true;
  try {
    session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); session.addEventListener('end', () => { session = null; paused = false; pauseSound(false); document.body.classList.remove('in-vr'); setTimeout(() => { recenterIn = 0; rigYaw = 0; yawQ.identity(); camera.position.set(0, 1.6, 0); W.game.menu(true); resize(); }); }); session.addEventListener('visibilitychange', () => { paused = !!session && session.visibilityState !== 'visible'; pauseSound(paused); });
    await renderer.xr.setSession(session); renderer.xr.getReferenceSpace()?.addEventListener('reset', () => { recenterIn = 3; }); const hz = session.supportedFrameRates; if (hz && [...hz].includes(72)) session.updateTargetFrameRate?.(72).catch(() => {}); document.body.classList.add('in-vr'); recenterIn = 8; if (S.hello) { S.hello = false; } W.game.menu();
  } catch (err) { note.textContent = `VRに入れませんでした（${err.name}）。ヘッドセットをかぶり直して、もう一度押してください。`; session?.end().catch(() => {}); } finally { button.disabled = false; }
});
document.addEventListener('visibilitychange', () => { if (!session) { paused = document.hidden; pauseSound(paused); } }); addEventListener('pointerdown', startSound, { once: true }); $('quit').addEventListener('click', () => W.game.quit());

renderer.setAnimationLoop(frame);
build().then(() => { ready = true; resize(); document.body.classList.add('ready'); checkVR(); navigator.xr?.addEventListener?.('devicechange', checkVR); }).catch((e) => { console.error(e); note.textContent = `準備できませんでした（${e.message}）。ページを開き直してください。`; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
window.__vr = { W, S, renderer, scene, camera, rig, input, rigP, pads, gloves, step, shadows, recenter, get ready() { return ready; }, get place() { return place; }, get rigYaw() { return rigYaw; }, set paused(p) { paused = p; } };      // 動作確認用

