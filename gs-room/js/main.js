import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';

// floor: 元データ(Y下向き)での床の高さ / scale: 実寸に近づける倍率 / start: 立つ位置(元データのx,z) / yaw: 最初の向き(度) / sky: 背景の色
const SCENES = [
  { id: 'apartment', name: 'アパートの部屋', floor: -0.02, scale: 1, start: [-6.3, -4.6], yaw: 30,
    credit: ['SA3D_R&D_XP47', 'https://superspl.at/view?id=cdcec084', 'Stephane Agullo'] },
  { id: 'hall', name: '古い集会所の庭', floor: -0.55, scale: 2.2, start: [6.1, 3.2], yaw: 117, sky: 0xa9cbe0,
    credit: ['Knock Community Hall', 'https://superspl.at/scene/0ff2e6dc', 'scbenoit'] },
];
const MAX_OWN = 300000; // 自分のPLYは、同時に描く点をここまでに抑える

const $ = (id) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setClearColor(0x1d2a33);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(0.7);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 500);
const rig = new THREE.Group();
rig.add(camera);
scene.add(rig);
const spark = new SparkRenderer({ renderer, maxStdDev: 2, minAlpha: 2 / 255, maxPixelRadius: 256, lodSplatCount: MAX_OWN });
rig.add(spark);

const world = new THREE.Group(); // 床が y=0 に来る入れ物
scene.add(world);

let mesh = null, current = 0, fine = false, own = null, loadId = 0, zoom = 1, busy = false;

function status(t) { $('status').textContent = t; drawPanel(t); }

function place(s) {
  zoom = 1;
  renderer.setClearColor(s.sky ?? 0x1d2a33);
  world.scale.setScalar(s.scale);
  // 元データは Y も Z も反転している
  world.position.set(0, s.floor * s.scale, 0);
  rig.position.set(s.start[0] * s.scale, 0, -s.start[1] * s.scale);
  rig.rotation.set(0, THREE.MathUtils.degToRad(s.yaw), 0);
  if (!renderer.xr.isPresenting) { camera.position.set(0, 1.5, 0); camera.rotation.set(0, 0, 0); }
}

async function load(keep = false) {
  const id = ++loadId, s = own ?? SCENES[current];
  busy = true;
  status('読み込み中…');
  if (mesh) { world.remove(mesh); mesh.dispose(); mesh = null; }
  const opt = own
    ? { fileBytes: own.bytes.slice(0), fileName: own.name, lod: true }
    : { url: `splats/${s.id}-${fine ? '400k' : '200k'}.compressed.ply`,
        onProgress: (e) => { if (id === loadId && e.total) status(`読み込み中… ${Math.round(e.loaded / e.total * 100)}%`); } };
  const m = new SplatMesh(opt);
  m.quaternion.set(1, 0, 0, 0);
  try {
    await m.initialized;
    if (id !== loadId) { m.dispose(); return; }
    mesh = m;
    world.add(m);
    if (own && !keep) fitOwn(m);
    if (!keep) place(s);
    status(s.name);
  } catch (err) {
    console.error(err);
    if (id === loadId) status(own ? 'このファイルは読めませんでした' : '読み込めませんでした。通信を確かめて、もう一度場所を選んでください');
  }
  if (id === loadId) busy = false;
  ui();
}

// 自分のPLY：点の下側5%を床とみなし、真ん中に立つ
function fitOwn(m) {
  const xs = [], ys = [], zs = [];
  let i = 0;
  // 間引き用に組み直されたときは、点は lodSplats のほうに入っている
  const src = m.packedSplats?.lodSplats ?? m.packedSplats ?? m;
  const step = Math.max(1, Math.floor((src.numSplats ?? 0) / 20000));
  src.forEachSplat((_, c, __, ___, a) => { if (i++ % step === 0 && a > 0.3) { xs.push(c.x); ys.push(c.y); zs.push(c.z); } });
  if (!xs.length) return;
  const at = (v, q) => v.sort((a, b) => a - b)[Math.floor((v.length - 1) * q)];
  Object.assign(own, { floor: at(ys, 0.95), start: [at(xs, 0.5), at(zs, 0.5)] });
}

function pick(i) { own = null; current = (i + SCENES.length) % SCENES.length; load(); }
function toggleQuality() {
  if (own) { status('画質は、用意した部屋だけで切り替えられます'); return; }
  fine = !fine; load(true);
}

function ui() {
  [...$('scenes').children].forEach((b, i) => b.setAttribute('aria-pressed', String(!own && i === current)));
  $('quality').textContent = `画質：${fine ? 'きれい' : '軽い'}`;
  $('quality').disabled = !!own;
  const c = $('credit');
  c.textContent = '';
  if (!own) {
    const [title, url, by] = SCENES[current].credit;
    const link = (t, h) => Object.assign(document.createElement('a'), { textContent: t, href: h, target: '_blank', rel: 'noopener' });
    c.append('スキャン：', link(title, url), `（${by}）`, link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), '、点を間引いて使用');
  }
}
SCENES.forEach((s, i) => {
  const b = Object.assign(document.createElement('button'), { textContent: s.name });
  b.onclick = () => pick(i);
  $('scenes').append(b);
});
$('quality').onclick = toggleQuality;
$('file').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  status('読み込み中…');
  own = { name: f.name, bytes: await f.arrayBuffer(), floor: 0, scale: 1, start: [0, 0], yaw: 0 };
  e.target.value = '';
  load();
};

// ---- VRの出入り
let session = null;
if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
    $('enter').disabled = !ok;
    if (!ok) $('enter').textContent = 'VRはQuestで開いてください';
  }).catch(() => { $('enter').textContent = 'VRはQuestで開いてください'; });
} else $('enter').textContent = 'VRはQuestで開いてください';
$('enter').onclick = async () => {
  if (session) return;
  try {
    session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    session.addEventListener('end', () => { session = null; camera.position.set(0, 1.5, 0); camera.rotation.set(0, 0, 0); resize(); });
    await renderer.xr.setSession(session);
    renderer.xr.setFoveation(1);
    session.updateTargetFrameRate?.(72)?.catch?.(() => {});
  } catch (err) { console.error(err); session = null; status('VRを始められませんでした'); }
};

// ---- 左手に付く操作説明
const cv = Object.assign(document.createElement('canvas'), { width: 640, height: 448 });
const tex = new THREE.CanvasTexture(cv);
tex.colorSpace = THREE.SRGBColorSpace;
const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.168), new THREE.MeshBasicMaterial({ map: tex }));
panel.position.set(0, 0.09, -0.06);
panel.rotation.x = -0.7;
function drawPanel(title) {
  const g = cv.getContext('2d');
  g.fillStyle = '#1d2a33'; g.fillRect(0, 0, 640, 448);
  g.font = '700 38px "Noto Sans JP", sans-serif'; g.fillStyle = '#ffc94d';
  g.fillText(title, 28, 58, 584);
  g.font = '30px "Noto Sans JP", sans-serif';
  [['左スティック', '歩く'], ['右スティック左右', '向きを変える'], ['右スティック上下', '高さを変える'],
    ['A', '次の場所'], ['B', '画質を切り替える'], ['X / Y', '部屋を小さく / 大きく'], ['左スティック押し', '最初の位置に戻る']]
    .forEach(([k, v], i) => { const y = 118 + i * 50; g.fillStyle = '#a9c9d8'; g.fillText(k, 28, y); g.fillStyle = '#fff'; g.fillText(v, 300, y, 320); });
  tex.needsUpdate = true;
}

const pads = [0, 1].map((i) => {
  const grip = renderer.xr.getControllerGrip(i);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.07, 4, 10), new THREE.MeshBasicMaterial({ color: 0x8fb3c4 }));
  body.rotation.x = Math.PI / 2;
  grip.add(body);
  rig.add(grip);
  const p = { src: null, prev: [], turned: false };
  grip.addEventListener('connected', (e) => {
    p.src = e.data; p.prev = [];
    if (e.data.handedness === 'left') grip.add(panel);
  });
  grip.addEventListener('disconnected', () => { p.src = null; });
  return p;
});

const head = new THREE.Vector3(), before = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const headPos = (out) => { rig.updateMatrixWorld(true); return out.copy(camera.position).applyMatrix4(rig.matrixWorld); };

// 頭の位置を中心に向きを変える（酔いにくいよう30度ずつ）
function turn(rad) {
  headPos(before);
  rig.rotation.y += rad;
  headPos(head);
  rig.position.x += before.x - head.x;
  rig.position.z += before.z - head.z;
}
// 足元を中心に部屋の大きさを変える
function resizeRoom(k) {
  const nz = THREE.MathUtils.clamp(zoom * k, 0.05, 8), r = nz / zoom;
  zoom = nz;
  headPos(head); head.y = rig.position.y;
  world.scale.multiplyScalar(r);
  world.position.sub(head).multiplyScalar(r).add(head);
}
const dead = (x) => (Math.abs(x) < 0.15 ? 0 : x);

function control(dt) {
  for (const p of pads) {
    const gp = p.src?.gamepad;
    if (!gp) continue;
    const x = dead(gp.axes[2] ?? 0), y = dead(gp.axes[3] ?? 0);
    const down = (i) => !!gp.buttons[i]?.pressed, hit = (i) => down(i) && !p.prev[i];
    if (p.src.handedness === 'left') {
      if (x || y) {
        v.set(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(q));
        const a = Math.atan2(-v.x, -v.z);
        rig.position.add(v.set(x, 0, y).applyAxisAngle(UP, a).multiplyScalar(1.6 * dt));
      }
      if (down(4)) resizeRoom(Math.exp(-0.8 * dt));
      if (down(5)) resizeRoom(Math.exp(0.8 * dt));
      if (hit(3)) place(own ?? SCENES[current]);
    } else {
      if (Math.abs(x) > 0.6 && !p.turned) { turn(-Math.sign(x) * Math.PI / 6); p.turned = true; }
      if (Math.abs(x) < 0.3) p.turned = false;
      if (Math.abs(y) > 0.5 && Math.abs(x) < 0.4) rig.position.y -= y * dt;
      if (!busy && hit(4)) pick(own ? 0 : current + 1);
      if (!busy && hit(5)) toggleQuality();
    }
    p.prev = gp.buttons.map((b) => b.pressed);
  }
}

// ---- 画面で見るとき：ドラッグで見回す、2本指/ホイール/WASDで進む
const pts = new Map(), keys = new Set();
const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
el.addEventListener('pointermove', (e) => {
  const o = pts.get(e.pointerId);
  if (!o) return;
  const dx = e.clientX - o[0], dy = e.clientY - o[1];
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 1) {
    rig.rotation.y += dx * 0.004;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x + dy * 0.004, -1.4, 1.4);
  } else walk(-dx * 0.004, -dy * 0.004);
});
for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => pts.delete(e.pointerId));
el.addEventListener('wheel', (e) => { e.preventDefault(); walk(0, e.deltaY * 0.002); }, { passive: false });
addEventListener('keydown', (e) => keys.add(e.key.toLowerCase()));
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
function walk(x, z) { rig.position.add(v.set(x, 0, z).applyAxisAngle(UP, rig.rotation.y)); }

function resize() {
  if (renderer.xr.isPresenting) return;
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = 70;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

let last = 0;
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (renderer.xr.isPresenting) control(dt);
  else {
    const k = (a) => (keys.has(a) ? 1 : 0), s = 2 * dt;
    const x = k('d') - k('a'), z = k('s') - k('w');
    if (x || z) walk(x * s, z * s);
  }
  renderer.render(scene, camera);
});

resize(); ui(); load();
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { rig, world, camera, renderer, pick, SCENES, place, control, pads, resizeRoom, turn, isBusy: () => busy });
navigator.serviceWorker?.register('sw.js');
