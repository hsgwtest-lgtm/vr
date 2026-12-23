import * as THREE from 'three';
import { buildCity } from './city.js';
import { buildFx } from './fx.js';
import { buildRobot, EYE } from './robot.js';
import { buildKaiju } from './kaiju.js';
import { buildGame } from './game.js';
import { merge, lowpolyMaterial, box } from './geo.js';
import { startSound, pauseSound, setListener } from './sound.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
$('view').append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.04, 1600);
const rig = new THREE.Group();     // 自分の部屋。ロボの操縦席に重ねて動かす
rig.add(camera); scene.add(rig);
const city = buildCity(scene), fx = buildFx(scene), R = buildRobot(scene), K = buildKaiju(scene, fx, city);
const pads = [null, null];         // 0=左手 1=右手
const pulse = (i, s, ms) => { const a = pads[i]?.source?.gamepad?.hapticActuators?.[0]; if (a?.pulse) a.pulse(Math.min(1, s), ms)?.catch?.(() => {}); };
const game = buildGame({ scene, robot: R, city, K, fx, pulse });

// 操縦席の中に見える自分の手
const glove = () => new THREE.Mesh(merge([box(0.07, 0.035, 0.09, 0, 0, 0, 0xf3e3c8), box(0.08, 0.045, 0.03, 0, 0, 0.05, 0xe4572e), box(0.018, 0.02, 0.06, 0, 0.005, -0.07, 0xf3e3c8)]), lowpolyMaterial());
for (let i = 0; i < 2; i++) {
  const aim = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i);
  rig.add(aim, grip);
  const pad = { aim, grip, source: null, side: 1, grip_: false, model: glove() };
  pad.model.visible = false; grip.add(pad.model);
  aim.addEventListener('connected', (e) => {
    pad.source = e.data; pad.side = e.data.handedness === 'left' ? 0 : 1; pads[pad.side] = pad; pad.model.visible = !e.data.hand;
  });
  aim.addEventListener('disconnected', () => { if (pads[pad.side] === pad) pads[pad.side] = null; pad.source = null; pad.model.visible = false; R.release(pad.side); });
  aim.addEventListener('selectstart', () => { if (pad.source) R.startCharge(pad.side); });
  aim.addEventListener('selectend', () => { if (pad.source) R.release(pad.side); });
  aim.addEventListener('squeezestart', () => { pad.grip_ = true; });
  aim.addEventListener('squeezeend', () => { pad.grip_ = false; });
}

// 自分の部屋（rig）を、ロボから見てどこに置くか
const rigP = new THREE.Vector3(0, EYE - 1.6, 0); let rigYaw = 0;
const yawQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion();
function placeRig() {
  yawQ.setFromAxisAngle(UP, rigYaw);
  rig.quaternion.copy(R.root.quaternion).multiply(yawQ);
  rig.position.copy(rigP).applyQuaternion(R.root.quaternion).add(R.pos);
  rig.updateMatrixWorld(true);
  R.cockpit.floor.position.y = rigP.y - EYE;
}
const toRobot = (p, out) => out.copy(p).applyQuaternion(yawQ).add(rigP);
function recenter() {   // いまの頭を、操縦席の目の位置と正面に合わせる
  const head = camera.position, f = v.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const yaw = Math.atan2(-f.x, -f.z);
  rigYaw = -yaw;
  rigP.set(0, EYE, 0).sub(head.clone().applyAxisAngle(UP, rigYaw));
}

const input = { move: 0, turn: 0, headL: new THREE.Vector3(), hands: [0, 1].map(() => ({ present: false, posL: new THREE.Vector3(), quatL: new THREE.Quaternion(), aimL: new THREE.Vector3(), grip: false })) };
const tips = [new THREE.Vector3(), new THREE.Vector3()];
const dead = (x) => (Math.abs(x) < 0.15 ? 0 : (x - Math.sign(x) * 0.15) / 0.85);
function readXR() {
  toRobot(camera.position, input.headL);
  input.move = 0; input.turn = 0;
  for (let i = 0; i < 2; i++) {
    const p = pads[i], h = input.hands[i];
    h.present = !!p?.source && !p.source.hand;
    if (!h.present) { tips[i] = null; continue; }
    toRobot(p.grip.position, h.posL);
    h.quatL.copy(yawQ).multiply(p.grip.quaternion);
    h.aimL.set(0, 0, -1).applyQuaternion(p.aim.quaternion).applyQuaternion(yawQ);
    h.grip = p.grip_;
    const ax = p.source.gamepad?.axes || [];
    const x = dead(ax[2] ?? 0), y = dead(ax[3] ?? 0);
    if (i === 0) { input.move = -y; input.turn = x; } else if (Math.abs(input.turn) < 0.1) input.turn = x;
    if (i === 1 && Math.abs(input.move) < 0.1) input.move = -y;
    tips[i] = p.aim.getWorldPosition(new THREE.Vector3());
  }
}

// ---- 画面のお試し版（ドラッグで見回す・タップでビーム・WASDで歩く） ----
let yaw = 0, pitch = -0.3, drag = null, punch = [0, 0];
const keys = new Set();
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'KeyF') punch[1] = 1; if (e.code === 'KeyR') punch[0] = 1; });
addEventListener('keyup', (e) => keys.delete(e.code));
function readPreview(dt) {
  rigYaw = 0; rigP.set(0, EYE - 1.6, 0);
  camera.position.set(0, 1.6, 0); camera.rotation.set(pitch, yaw, 0, 'YXZ');
  toRobot(camera.position, input.headL);
  input.move = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  input.turn = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const guard = keys.has('Space');
  for (let i = 0; i < 2; i++) {
    const h = input.hands[i], s = i ? 1 : -1;
    punch[i] = Math.max(0, punch[i] - dt * 3);
    const k = Math.sin(Math.min(1, punch[i]) * Math.PI);
    h.present = true;
    h.posL.set(guard ? s * 0.12 : s * 0.26, guard ? 1.5 : 1.05 + k * 0.35, guard ? -0.35 : -0.25 - k * 0.42).add(rigP);
    h.quatL.setFromEuler(new THREE.Euler(pitch * 0.5, yaw * 0.2, 0));
    h.aimL.set(0, 0, -1).applyQuaternion(camera.quaternion);
    h.grip = false;
  }
  tips[0] = tips[1] = null;
}
const el = renderer.domElement, ray = new THREE.Raycaster();
el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; el.setPointerCapture(e.pointerId); startSound(); });
el.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  yaw += dx * 0.005; pitch = THREE.MathUtils.clamp(pitch + dy * 0.005, -1.3, 1.2);
});
el.addEventListener('pointerup', (e) => {
  if (drag && drag.moved < 12) {
    ray.setFromCamera(new THREE.Vector2((e.clientX / el.clientWidth) * 2 - 1, 1 - (e.clientY / el.clientHeight) * 2), camera);
    const b = R.cockpit.pick(ray);
    if (b >= 0) game.press(b);
    else { input.hands[1].aimL.copy(ray.ray.direction).applyQuaternion(q.copy(R.root.quaternion).invert()); R.fists[1].aim.copy(ray.ray.direction); R.startCharge(1); R.release(1); }
  }
  drag = null;
});
el.addEventListener('pointercancel', () => { drag = null; });
function resize() {
  const w = $('view').clientWidth, h = $('view').clientHeight;
  if (renderer.xr.isPresenting || !w || !h) return;
  camera.aspect = w / h; camera.fov = w < h ? 95 : 78; camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
new ResizeObserver(resize).observe($('view'));

// ---- VRに入る ----
const button = $('enter'), note = $('note');
let session = null, recenterIn = 0, paused = false;
function noVR(m) { button.hidden = true; note.textContent = `${m} ここでは、ドラッグで見回し、画面のボタンをタップして遊べます（PCはWASDで歩く・Fでなぐる・スペースでガード）。`; }
async function checkVR() {
  if (!window.isSecureContext) return noVR('https:// のURLで開くとVRに入れます。');
  const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  if (!ok) return noVR('Quest 2 のブラウザで開くと、VRで遊べます。');
  button.hidden = false;
  note.textContent = '立っても座っても遊べます。腕を大きく振るので、まわりに物がない場所で。';
}
button.addEventListener('click', async () => {
  startSound(); button.disabled = true;
  try {
    session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    session.addEventListener('end', () => { session = null; paused = false; pauseSound(false); document.body.classList.remove('in-vr'); resize(); });
    session.addEventListener('visibilitychange', () => { paused = !!session && session.visibilityState !== 'visible'; pauseSound(paused); });
    await renderer.xr.setSession(session);
    renderer.xr.getReferenceSpace()?.addEventListener('reset', () => { recenterIn = 3; });
    document.body.classList.add('in-vr');
    recenterIn = 10;
  } catch (err) {
    note.textContent = `VRに入れませんでした（${err.name}）。ヘッドセットをかぶり直して、もう一度押してください。`;
    session?.end().catch(() => {});
  } finally { button.disabled = false; }
});
document.addEventListener('visibilitychange', () => { if (!session) { paused = document.hidden; pauseSound(paused); } });

// ---- 毎フレーム ----
let last = 0;
function step(dt, keepInput = false) {
  if (!keepInput) { if (renderer.xr.isPresenting) readXR(); else readPreview(dt); }
  {
    R.update(dt, input);
    city.push(R.pos, 4.2);
    R.root.position.copy(R.pos); R.root.updateMatrixWorld(true);
    placeRig();
    const pressed = R.cockpit.update(dt, input.move, input.turn, tips, R.accel);
    if (pressed >= 0) { game.press(pressed); pulse(0, 0.3, 20); pulse(1, 0.3, 20); }
    game.update(dt);
    camera.getWorldPosition(v);
    setListener(v, camera.getWorldDirection(new THREE.Vector3()));
  }
}
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000)); last = ms;
  if (renderer.xr.isPresenting && recenterIn > 0 && renderer.xr.getCamera().cameras.length && --recenterIn === 0) recenter();
  if (!paused) step(dt);
  renderer.render(scene, camera);
}
resize();
renderer.setAnimationLoop(frame);
checkVR();
navigator.xr?.addEventListener?.('devicechange', checkVR);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
window.__vr = { renderer, scene, camera, rig, R, K, city, fx, game, input, rigP, get rigYaw() { return rigYaw; }, frame, step }; // 動作確認用
