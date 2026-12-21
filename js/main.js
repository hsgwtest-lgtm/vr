import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildToys } from './toys.js';
import { buildHands } from './hands.js';
import { startSound, setListener, sfx } from './sound.js';

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
$('view').append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
const rig = new THREE.Group();          // プレイヤーの立ち位置
rig.add(camera);
scene.add(rig);

const world = buildWorld(scene);
const toys = buildToys(scene);

// テレポートのときだけ一瞬暗くする（酔いにくくするため）
const veil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6),
  new THREE.MeshBasicMaterial({ color: 0x1d1420, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
veil.renderOrder = 999; veil.visible = false; veil.frustumCulled = false;
camera.add(veil);
let fadeT = -1, fadeAction = null;
const fade = (action) => { if (fadeAction) return; fadeAction = action; fadeT = 0; };
function updateFade(dt) {
  if (fadeT < 0) return;
  fadeT += dt / 0.11;
  if (fadeT >= 1 && fadeAction) { fadeAction(); fadeAction = null; }
  veil.material.opacity = Math.max(0, fadeT < 1 ? fadeT : 2 - fadeT);
  veil.visible = true;
  if (fadeT >= 2) { fadeT = -1; veil.visible = false; }
}

const hands = buildHands(renderer, scene, rig, camera, toys, fade);

// 案内板
const canvas = document.createElement('canvas');
canvas.width = 1024; canvas.height = 720;
const g = canvas.getContext('2d');
const boardTex = new THREE.CanvasTexture(canvas);
boardTex.colorSpace = THREE.SRGBColorSpace;
boardTex.anisotropy = 4;
function drawBoard({ down, clears }) {
  const font = '"Hiragino Maru Gothic ProN","Noto Sans CJK JP","Noto Sans JP",sans-serif';
  g.fillStyle = '#fff3df'; g.fillRect(0, 0, 1024, 720);
  g.fillStyle = '#27446e'; g.fillRect(0, 0, 1024, 150);
  g.textBaseline = 'middle';
  g.fillStyle = '#fff3df'; g.font = `bold 68px ${font}`;
  g.fillText('缶をぜんぶ倒そう', 56, 78);
  const rows = [['つかむ', '人さし指のトリガーを引く'], ['投げる', '腕を振って、指をはなす'], ['移動', 'スティックを前に倒してはなす'], ['向き', 'スティックを左右に倒す']];
  rows.forEach(([a, b], i) => {
    const y = 218 + i * 92;
    g.fillStyle = '#c4433b'; g.font = `bold 48px ${font}`; g.fillText(a, 56, y);
    g.fillStyle = '#2b2430'; g.font = `44px ${font}`; g.fillText(b, 256, y);
  });
  for (let i = 0; i < 10; i++) {
    g.fillStyle = i < down ? '#c4433b' : '#e3d3bd';
    g.fillRect(56 + i * 58, 602, 42, 62);
  }
  g.fillStyle = '#2b2430'; g.font = `bold 44px ${font}`;
  g.fillText(`クリア ${clears}回`, 690, 634);
  boardTex.needsUpdate = true;
}
const board = new THREE.Group();
const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.055), new THREE.MeshBasicMaterial({ map: boardTex, fog: false }));
const back = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.135, 0.05), new THREE.MeshLambertMaterial({ color: 0x7a4b3a }));
back.position.z = -0.03;
const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), back.material);
pole.position.set(0, -1.0, -0.06);
board.add(face, back, pole);
board.position.set(-1.75, 1.5, -2.5);
board.rotation.y = 0.61;
scene.add(board);
drawBoard(toys.state);
toys.state.onChange = drawBoard;

// ---- VRに入る ----
const button = $('enter'), note = $('note');
let session = null, needRecenter = 0;

async function checkVR() {
  if (!window.isSecureContext) return noVR('https:// のURLで開くとVRに入れます。');
  if (!navigator.xr) return noVR('Quest 2 のブラウザで同じURLを開くと、VRに入れます。');
  const ok = await navigator.xr.isSessionSupported('immersive-vr').catch(() => false);
  if (!ok) return noVR('Quest 2 のブラウザで同じURLを開くと、VRに入れます。');
  button.hidden = false;
  note.textContent = '立っても、座ってもOK。まわりに腕を振れる広さをとってください。';
}
function noVR(msg) {
  button.hidden = true;
  note.textContent = `${msg} ここでは、ドラッグで見回し、タップで投げられます。`;
}
button.addEventListener('click', async () => {
  startSound();
  button.disabled = true;
  try {
    session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] });
    session.addEventListener('end', () => {
      session = null;
      document.body.classList.remove('in-vr');
      hands.reset();
      previewPose();
    });
    await renderer.xr.setSession(session);
    renderer.xr.getReferenceSpace()?.addEventListener('reset', () => { needRecenter = 3; });
    document.body.classList.add('in-vr');
    needRecenter = 10;                 // 姿勢が安定してから正面を合わせる
  } catch (err) {
    note.textContent = `VRに入れませんでした（${err.name}）。ヘッドセットをかぶり直して、もう一度押してください。`;
    session?.end().catch(() => {});
  } finally { button.disabled = false; }
});

// いまの頭の位置・向きを「テーブルの正面」に合わせる
const head = new THREE.Vector3(), dir = new THREE.Vector3();
function recenter() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  rig.updateMatrixWorld(true);
  camera.getWorldPosition(head);
  camera.getWorldDirection(dir);
  const yaw = Math.atan2(-dir.x, -dir.z);
  rig.rotation.y = -yaw;
  head.y = 0;
  rig.position.copy(head).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw).negate();
  rig.updateMatrixWorld(true);
  camera.getWorldPosition(head);
  toys.setTableHeight(THREE.MathUtils.clamp(head.y - 0.72, 0.42, 0.9));
}

// ---- スマホ・PCでのお試し表示 ----
let yaw = 0, pitch = -0.12, drag = null, nextItem = 0;
function previewPose() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  camera.position.set(0, 1.55, 0.55);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  resize();
}
function resize() {
  if (renderer.xr.isPresenting) return;
  const w = $('view').clientWidth, h = $('view').clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.fov = camera.aspect < 1 ? 82 : 65;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
new ResizeObserver(resize).observe($('view'));
const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; el.setPointerCapture(e.pointerId); startSound(); });
el.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX; drag.y = e.clientY;
  yaw += dx * 0.005;
  pitch = THREE.MathUtils.clamp(pitch + dy * 0.005, -1.3, 1.3);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
});
el.addEventListener('pointercancel', () => { drag = null; });
el.addEventListener('pointerup', (e) => {
  if (drag && drag.moved < 10) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX / el.clientWidth) * 2 - 1, 1 - (e.clientY / el.clientHeight) * 2), camera);
    const toy = toys.items[nextItem++ % toys.items.length], d = ray.ray.direction;
    toy.away = 0;
    toy.body.position.copy(ray.ray.origin).vadd(d.clone().multiplyScalar(0.5), toy.body.position);
    toys.release(toy, d.clone().multiplyScalar(9).add(new THREE.Vector3(0, 1.1, 0)), new THREE.Vector3(-5, 0, 0));
  }
  drag = null;
});

// ---- 毎フレーム ----
let last = 0, time = 0, nextSong = 6;
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000));
  last = ms; time += dt;
  if (renderer.xr.isPresenting) {
    if (needRecenter > 0 && renderer.xr.getCamera().cameras.length && --needRecenter === 0) recenter();
    hands.update(dt, ms / 1000);
  }
  updateFade(dt);
  toys.update(dt, time);
  world.update(time);
  camera.getWorldPosition(head); camera.getWorldDirection(dir);
  setListener(head, dir);
  if (time > nextSong) { sfx.whale(world.whale.position); nextSong = time + 16; }
  renderer.render(scene, camera);
}
previewPose();
renderer.setAnimationLoop(frame);
checkVR();
navigator.xr?.addEventListener?.('devicechange', checkVR);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');

// 動作確認用
window.__vr = { renderer, scene, camera, rig, toys, hands, world, frame };
