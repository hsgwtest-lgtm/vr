import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildFx } from './fx.js';
import { buildFoes } from './foes.js';
import { buildGun } from './guns.js';
import { buildGame } from './game.js';
import { startSound, pauseSound, setListener } from './sound.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
$('view').append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 130);
const rig = new THREE.Group();
rig.add(camera); scene.add(rig);
const head = new THREE.Vector3(0, 1.55, 0), dir = new THREE.Vector3(), v = new THREE.Vector3();

const world = buildWorld(scene);
const fx = buildFx(scene);
const foes = buildFoes(scene, fx, head);
const guns = [buildGun(0x76c7b0, fx), buildGun(0xe4572e, fx)];

// 被弾すると視界のふちが赤くなる
const hurtMat = new THREE.MeshBasicMaterial({ color: 0xd8321a, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false });
const veil = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 5, 0, 6.2832, Math.PI * 0.2, Math.PI * 0.8).rotateX(-Math.PI / 2), hurtMat);
veil.renderOrder = 99; veil.frustumCulled = false; veil.visible = false; camera.add(veil);
let hurtT = 0;
const game = buildGame(scene, camera, fx, foes, head, guns, () => { hurtT = 1; });

// 視界の外にいる敵の方向を矢印で知らせる
const arrows = Array.from({ length: 3 }, () => {
  const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0.05, 0], [-0.02, 0.035], [-0.02, -0.035]].map((p) => new THREE.Vector2(...p)))),
    new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, fog: false }));
  m.renderOrder = 98; m.visible = false; camera.add(m);
  return m;
});
function updateArrows() {
  const list = game.S.mode === 'wave' ? foes.list.filter((f) => f.kind !== 'pod').map((f) => {
    camera.worldToLocal(v.copy(f.p));
    return { off: Math.acos(-v.z / v.length()), a: Math.atan2(v.y, v.x), d: v.length(), dart: f.kind === 'dart' };
  }).filter((f) => f.off > (game.S.preview ? camera.fov * Math.min(1, camera.aspect) / 115 : 0.7)).sort((p, q) => q.dart - p.dart || p.d - q.d) : [];
  const r = game.S.preview ? 0.62 * Math.min(1, camera.aspect) : 0.36;
  arrows.forEach((m, i) => {
    const f = list[i];
    m.visible = !!f;
    if (!f) return;
    m.position.set(Math.cos(f.a) * r, Math.sin(f.a) * r, -1); m.rotation.z = f.a;
    m.material.color.setHex(f.dart ? 0xff5a2e : 0xffc857);
    m.scale.setScalar(f.dart ? 1.3 + Math.sin(performance.now() / 70) * 0.25 : 1);
  });
}

// ---- コントローラー ----
const pads = guns.map((gun, i) => {
  const aim = renderer.xr.getController(i);
  rig.add(aim);
  const pad = { source: null, wasX: false };
  aim.addEventListener('connected', (e) => {
    pad.source = e.data;
    if (e.data.targetRayMode !== 'tracked-pointer') return;
    aim.add(gun.root); gun.root.position.set(0, -0.01, 0.02); gun.root.rotation.set(0, 0, 0);
    gun.root.visible = true;
  });
  aim.addEventListener('disconnected', () => { pad.source = null; gun.down = false; if (session) gun.root.visible = false; });
  aim.addEventListener('selectstart', () => { gun.down = true; gun.wait = Math.min(gun.wait, 0.03); });
  aim.addEventListener('selectend', () => { gun.down = false; });
  gun.pulse = (s, ms) => { const a = pad.source?.gamepad?.hapticActuators?.[0]; if (a?.pulse) a.pulse(s, ms)?.catch?.(() => {}); };
  return pad;
});
function turn(angle) {
  camera.getWorldPosition(v);
  rig.position.sub(v).applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle).add(v);
  rig.rotation.y += angle; rig.updateMatrixWorld(true);
}
function sticks() {
  for (const p of pads) {
    const ax = p.source?.gamepad?.axes; if (!ax) continue;
    const x = ax[2] ?? ax[0] ?? 0;
    if (Math.abs(x) > 0.7 && !p.wasX) { turn(x > 0 ? -Math.PI / 4 : Math.PI / 4); p.wasX = true; }
    if (Math.abs(x) < 0.4) p.wasX = false;
  }
}

// ---- VRに入る ----
const button = $('enter'), note = $('note');
let session = null, recenterIn = 0, paused = false;
function noVR(m) { button.hidden = true; note.textContent = `${m} ここではタップで撃つお試し版が遊べます。`; }
async function checkVR() {
  if (!window.isSecureContext) return noVR('https:// のURLで開くとVRに入れます。');
  const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  if (!ok) return noVR('Quest 2 のブラウザで開くと、VRで遊べます。');
  button.hidden = false;
  note.textContent = 'まわりを見渡す遊びです。両手を広げてぶつからない場所で、コントローラーを両手に持ってください。';
}
button.addEventListener('click', async () => {
  startSound(); button.disabled = true;
  try {
    session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    session.addEventListener('end', () => { session = null; paused = false; pauseSound(false); document.body.classList.remove('in-vr'); preview(); });
    // Metaメニューを開いている間は止める
    session.addEventListener('visibilitychange', () => { paused = session?.visibilityState !== 'visible' && !!session; pauseSound(paused); guns.forEach((g) => { g.down = false; }); });
    game.S.preview = false; game.resetScale();
    guns.forEach((g) => { g.auto = false; g.sight.visible = true; g.down = false; g.root.visible = false; g.reload(); });
    await renderer.xr.setSession(session);
    renderer.xr.getReferenceSpace()?.addEventListener('reset', () => { recenterIn = 3; });
    document.body.classList.add('in-vr');
    foes.clear(); fx.clear();
    recenterIn = 10;
  } catch (err) {
    note.textContent = `VRに入れませんでした（${err.name}）。ヘッドセットをかぶり直して、もう一度押してください。`;
    if (session) session.end().catch(() => {}); else preview();
  } finally { button.disabled = false; }
});
function recenter() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.updateMatrixWorld(true);
  camera.getWorldPosition(head); camera.getWorldDirection(dir);
  const yaw = Math.atan2(-dir.x, -dir.z);
  rig.rotation.y = -yaw; head.y = 0;
  rig.position.copy(head).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw).negate();
  rig.updateMatrixWorld(true);
  camera.getWorldPosition(head);
  if (game.S.mode !== 'wave') game.title();
}

// ---- スマホ・PCのお試し版 ----
let yaw = 0, pitch = 0.08, drag = null, side = 0;
const el = renderer.domElement;
function resize() {
  const w = $('view').clientWidth, h = $('view').clientHeight;
  if (renderer.xr.isPresenting || !w || !h) return;
  camera.aspect = w / h; camera.fov = w < h ? 80 : 62; camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  guns.forEach((g, i) => g.root.position.set((i ? 1 : -1) * 0.3 * Math.min(1, camera.aspect * 1.1), -0.3, -0.62));
  if (game.S.mode !== 'wave' && game.S.preview) game.placeMenu();
}
function preview() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(0, 1.55, 0); camera.rotation.set(pitch, yaw, 0, 'YXZ'); head.set(0, 1.55, 0);
  game.S.preview = true;
  guns.forEach((g) => { camera.add(g.root); g.root.rotation.set(0, 0, 0); g.root.visible = true; g.auto = true; g.sight.visible = false; g.down = false; });
  game.title(); resize();
}
new ResizeObserver(resize).observe($('view'));
const ray = new THREE.Raycaster();
function tapFire(x, y) {
  ray.setFromCamera(new THREE.Vector2((x / el.clientWidth) * 2 - 1, 1 - (y / el.clientHeight) * 2), camera);
  // ねらった先にいる敵の距離に照準を合わせる
  let far = 12, off = 0.12;
  for (const f of [...foes.list, ...(game.S.mode === 'wave' ? [] : [{ p: v.set(0, head.y - 0.25, -3.6).clone() }])]) {
    v.copy(f.p).sub(ray.ray.origin); const d = v.length(), a = v.angleTo(ray.ray.direction);
    if (a < off) { off = a; far = d; }
  }
  let gun = guns[side++ % 2]; if (!gun.ammo) gun = guns[side++ % 2];
  gun.fire(ray.ray.at(far, new THREE.Vector3()));
}
el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; el.setPointerCapture(e.pointerId); startSound(); });
el.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  yaw += dx * 0.006; pitch = THREE.MathUtils.clamp(pitch + dy * 0.005, -1.2, 1.3);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
});
el.addEventListener('pointerup', (e) => { if (drag && drag.moved < 12) tapFire(e.clientX, e.clientY); drag = null; });
el.addEventListener('pointercancel', () => { drag = null; });
document.addEventListener('visibilitychange', () => { if (!session) { paused = document.hidden; pauseSound(paused); } });

// ---- 毎フレーム ----
let last = 0, time = 0;
function step(dt) {
  time += dt;
  camera.updateWorldMatrix(true, false);
  camera.getWorldPosition(head); camera.getWorldDirection(dir);
  setListener(head, dir);
  sticks();
  guns.forEach((g) => { if (g.root.visible) g.update(dt); });
  game.update(dt);
  world.update(time);
  updateArrows();
  hurtT = Math.max(0, hurtT - dt * 1.7);
  veil.visible = hurtT > 0; hurtMat.opacity = hurtT * 0.55;
}
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000)); last = ms;
  if (recenterIn > 0 && renderer.xr.isPresenting && renderer.xr.getCamera().cameras.length && --recenterIn === 0) recenter();
  if (!paused) step(dt);
  renderer.render(scene, camera);
}
preview();
renderer.setAnimationLoop(frame);
checkVR();
navigator.xr?.addEventListener?.('devicechange', checkVR);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
window.__vr = { renderer, scene, camera, rig, head, game, foes, fx, guns, step }; // 動作確認用
