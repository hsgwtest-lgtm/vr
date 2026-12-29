// 起動・操作・毎フレームの流れ。部屋の原点は、エアコン壁と腰窓壁の角（床）
import * as THREE from 'three';
import { ROOM, DIMS, CAT, clamp, settle, lift, hits, gaps, notes, place, resize, pack, unpack, packRoom, unpackRoom, encode, decode, sample, fitRoom, riders, carry } from './plan.js';
import { buildRoom, slideDoor, outside, mats } from './room.js';
import { build } from './items.js';
import { Panel, Tag } from './panel.js';

const $ = (id) => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), KEY = 'heya1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, old = load();
const app = window.__app = { room: unpackRoom(old.room), slots: [0, 1, 2, 3].map((i) => (old.slots ? unpack(old.slots[i]) : i ? [] : sample())), cur: clamp(old.cur | 0, 0, 3), id: 0, tape: old.tape !== 0, sit: false, doorWant: 0, view: 'over', undo: [] };
Object.defineProperty(app, 'items', { get: () => app.slots[app.cur], set: (v) => { app.slots[app.cur] = v; } });
app.sel = () => app.items.find((q) => q.id === app.id);
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ room: packRoom(app.room), slots: app.slots.map(pack), cur: app.cur, tape: app.tape ? 1 : 0 })); } catch { /* 保存できなくても続ける */ } };

/* ================= 画面と光 ================= */
const renderer = app.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#a9c9dd'); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0.6); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; $('view').append(renderer.domElement);
const scene = app.scene = new THREE.Scene(), camera = app.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 90), rig = app.rig = new THREE.Group(); rig.add(camera); scene.add(rig);
scene.add(new THREE.HemisphereLight('#ffffff', '#c9c8bb', 2.75)); const fill = new THREE.DirectionalLight('#ffffff', 0.5); fill.position.set(-2, 3, 1.2); scene.add(fill);
const sun = new THREE.DirectionalLight('#fff3dc', 2.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 3, bottom: -3, near: 0.5, far: 14 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.01; scene.add(sun, sun.target);
let roomG, out; function setRoom() { if (roomG) { scene.remove(roomG, out); for (const g of [roomG, out]) g.traverse((o) => o.geometry?.dispose()); } roomG = buildRoom(app.room); out = outside(app.room); scene.add(roomG, out); const [w, , d] = roomG.userData.size; sun.target.position.set(w / 2, 0.8, d / 2); sun.position.set(w / 2 - 3.4, 5.6, d / 2 + 5.6); app.items.forEach((q) => settle(q, app.items, app.room, 0)); dirty = true; }
/* 影は、物が動いたときだけ描き直す */
const tiny = new THREE.WebGLRenderTarget(1, 1), cam0 = new THREE.PerspectiveCamera(); let dirty = true;
// VR中に描画先を切りかえると、そのフレームがヘッドセットに届かず空間ごと動いて見える。VRでは次の本番の描画で影も描く
function relight() { if (app.xr()) { renderer.shadowMap.needsUpdate = true; return; } const gs = Object.values(roomG.userData.groups), v = gs.map((g) => g.visible), xr = renderer.xr.enabled; gs.forEach((g) => { g.visible = true; }); renderer.xr.enabled = false; renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(tiny); renderer.render(scene, cam0); renderer.setRenderTarget(null); renderer.xr.enabled = xr; gs.forEach((g, i) => { g.visible = v[i]; }); }

/* ================= 家具 ================= */
const meshes = new Map(), blobT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.filter = 'blur(6px)'; x.fillStyle = '#000'; x.fillRect(12, 12, 40, 40); return new THREE.CanvasTexture(c); })(), blobM = new THREE.MeshBasicMaterial({ map: blobT, transparent: true, opacity: 0.34, depthWrite: false }), blobG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let noted = null; function sync() {                                           // 配置 → 形
  const seen = new Set(); for (const q of app.items) { seen.add(q.id); const k = `${q.w}|${q.d}|${q.h}`; let m = meshes.get(q.id); if (!m || m.userData.k !== k) { if (m) { scene.remove(m); m.geometry.dispose(); } m = build(q, mats.solid); m.userData = { k, id: q.id }; const b = new THREE.Mesh(blobG, blobM); b.scale.set((q.w / 100) * 1.45, 1, (q.d / 100) * 1.45); b.position.y = 0.004; b.renderOrder = 1; m.add(b); scene.add(m); meshes.set(q.id, m); } m.position.set(q.x / 100, lift(q, app.items) / 100, q.z / 100); m.rotation.y = (q.r * Math.PI) / 180; }
  for (const [id, m] of meshes) if (!seen.has(id)) { scene.remove(m); m.geometry.dispose(); meshes.delete(id); } if (!app.sel()) app.id = 0; dirty = true; const s = app.sel(), n = hands.some((h) => h.drag) && s ? notes(s, app.items, app.room).join() : null; if (n === null || n !== noted) panel.dirty = true; noted = n; app.ver = (app.ver || 0) + 1;
}
const snapShot = () => JSON.stringify({ cur: app.cur, items: pack(app.items), i: app.items.findIndex((q) => q.id === app.id) });
const push = (s) => { app.undo.push(s); if (app.undo.length > 60) app.undo.shift(); };
const change = (f) => { const s = snapShot(); f(); if (snapShot() !== s) push(s); sync(); keep(); };
app.back = () => { const s = app.undo.pop(); if (!s) return; const u = JSON.parse(s); app.cur = u.cur; app.items = unpack(u.items); app.id = app.items[u.i]?.id || 0; sync(); keep(); };
app.pick = (id) => { app.id = id; panel.dirty = true; app.ver++; if (id) panel.tab = 'edit'; };
const size = (q, k, v) => change(() => { const n = riders(q, app.items); resize(q, k, v, app.items, app.room); carry(q, n); });
app.act = (a) => {
  if (!a) return; const [k, v, w] = a.split(':'), q = app.sel(), R = app.room;
  if (k === 'tab') panel.tab = v; else if (k === 'add') change(() => { const xr = app.xr(), n = place(v, app.items, R, xr ? head.x * 100 + look.x * 60 : R.w / 2, xr ? head.z * 100 + look.z * 60 : R.d / 2); app.items.push(n); app.pick(n.id); });
  else if (k === 'size' && q) size(q, v, q[v] + +w); else if (k === 'set' && q) size(q, v, +w); else if (k === 'rot' && q) change(() => { const n = riders(q, app.items); q.r = (q.r + +v) % 360; settle(q, app.items, R); carry(q, n); });
  else if (k === 'dup' && q) change(() => { const n = place(q.k, app.items, R, q.x, q.z); Object.assign(n, { w: q.w, d: q.d, h: q.h }); settle(n, app.items, R); app.items.push(n); app.pick(n.id); }); else if (k === 'del' && q) change(() => { app.items = app.items.filter((o) => o !== q); app.id = 0; }); else if (k === 'done') app.pick(0);
  else if (k === 'undo') app.back(); else if (k === 'slot') { app.cur = +v; app.id = 0; app.items.forEach((o) => settle(o, app.items, R, 0)); sync(); keep(); } else if (k === 'door') app.doorWant = app.doorWant ? 0 : 1; else if (k === 'sit') app.sit = !app.sit; else if (k === 'tape') { app.tape = !app.tape; keep(); } else if (k === 'home') recenter(); else if (k === 'exit') session?.end();
  panel.dirty = true; app.ver++;
};
app.xr = () => renderer.xr.isPresenting;

/* ================= 選んだ家具の枠と、すき間の寸法 ================= */
const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#ffd21f' })); frame.visible = false; scene.add(frame);
const over = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#e0342b', transparent: true, opacity: 0.32, depthWrite: false })); over.visible = false; scene.add(over);
const tapeM = [new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }), new THREE.MeshBasicMaterial({ color: '#e0342b', depthTest: false, transparent: true })], tapes = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.002, 1), tapeM[0]); m.renderOrder = 18; m.visible = false; scene.add(m); return m; }), tags = [0, 1, 2, 3].map(() => new Tag(scene, 176)), nameT = new Tag(scene, 470); const eye = V(), cq = new THREE.Quaternion();
function marks() {
  const q = app.sel(); frame.visible = !!q; over.visible = false; nameT.m.visible = false; tapes.forEach((t, i) => { t.visible = tags[i].m.visible = false; }); if (!q) return; const m = meshes.get(q.id); if (!m) return;
  const h = q.h / 100, bad = hits(q, app.items).length > 0; for (const f of [frame, over]) { f.position.copy(m.position); f.position.y += h / 2; f.rotation.y = m.rotation.y; f.scale.set(q.w / 100 + 0.008, h + 0.008, q.d / 100 + 0.008); } frame.material.color.set(bad ? '#e0342b' : '#ffd21f'); over.visible = bad; if (!app.tape) return;
  const top = app.view === 'top' && !app.xr(), up = app.xr() ? null : camera.getWorldQuaternion(cq); nameT.set(`${CAT[q.k].n} ${q.w}×${q.d}×${q.h}`, false); if (!top) nameT.at(m.position.x, Math.min(m.position.y + h + 0.09, app.room.h / 100 - 0.05), m.position.z, eye, up);
  gaps(q, app.items, app.room).forEach((g, i) => { if (g.v < 1) return; const t = tapes[i], sx = g.s[0] === 'x', sg = g.s[1] === '+' ? 1 : -1, L = g.v / 100, red = g.v >= 15 && g.v < 60, c = g.a / 100 + (sg * L) / 2, y = m.position.y + 0.012; t.visible = true; t.material = tapeM[+red]; if (sx) { t.position.set(c, y, g.z / 100); t.scale.set(L, 1, 0.018); } else { t.position.set(g.x / 100, y, c); t.scale.set(0.018, 1, L); } tags[i].set(String(g.v), red); tags[i].at(t.position.x, y + (top ? 0.01 : 0.05), t.position.z, eye, up); });
}

/* ================= つかんで動かす（VRと画面で共通） ================= */
const ray = new THREE.Raycaster();
const aim = (o, d) => { ray.set(o, d); ray.far = 8; const h = ray.intersectObjects([...meshes.values()], false)[0]; return h && { id: h.object.userData.id, p: h.point, d: h.distance }; };
const onPlane = (o, d, y) => { const t = (y - o.y) / d.y; return d.y < -0.08 && t > 0 && t < 8 ? V().copy(o).addScaledVector(d, t) : null; };
const pitch = (d) => Math.asin(clamp(-d.y, -1, 1));
class Drag {
  constructor(h, o, d) { const q = app.items.find((i) => i.id === h.id); this.id = h.id; app.pick(h.id); this.s = snapShot(); this.on = 0; this.rs = riders(q, app.items); this.y = Math.min(h.p.y, o.y - 0.35); this.dist = h.d; if (app.xr()) { const r0 = Math.max(0.25, Math.hypot(h.p.x - o.x, h.p.z - o.z)), a0 = pitch(d); this.off = Math.max(a0, 0.52) - a0; this.H = r0 * Math.tan(Math.min(1.4, a0 + this.off)); } const p = app.xr() ? this.reach(o, d) : onPlane(o, d, this.y); this.flat = !!p; const a = p || h.p; this.ox = q.x - a.x * 100; this.oz = q.z - a.z * 100; this.fx = q.x; this.fz = q.z; }
  // VR：手の左右で左右に、上に向けると奥・下に向けると手前に動く。どの角度でつかんでも急に飛ばない
  reach(o, d) { const l = Math.hypot(d.x, d.z) || 1e-4, r = clamp(this.H / Math.tan(clamp(pitch(d) + this.off, 0.12, 1.5)), 0.05, 4.5); return V(o.x + (d.x / l) * r, 0, o.z + (d.z / l) * r); }
  move(o, d, pull = 0) { const q = app.items.find((i) => i.id === this.id); if (!q) return; this.dist = clamp(this.dist + pull, 0.3, 5); if (pull && this.H) this.H = clamp(this.H * (1 + pull), 0.1, 6); const p = this.H ? this.reach(o, d) : this.flat ? onPlane(o, d, this.y) : V().copy(o).addScaledVector(d, this.dist); if (!p) return; const x = q.x, z = q.z, nx = p.x * 100 + this.ox, nz = p.z * 100 + this.oz; if (!this.on && Math.hypot(nx - this.fx, nz - this.fz) < 1.5) return; this.on = 1; q.x = nx; q.z = nz; settle(q, app.items.filter((o) => !this.rs.some((n) => n.o === o)), app.room); if (q.x !== x || q.z !== z) { carry(q, this.rs); sync(); return true; } }
  spin(a) { const q = app.sel(); if (!q) return; const x = q.x, z = q.z; q.r = (q.r + a + 360) % 360; settle(q, app.items, app.room); carry(q, this.rs); this.ox += q.x - x; this.oz += q.z - z; sync(); }
  end() { if (snapShot() !== this.s) push(this.s); keep(); }
}

/* ================= VR ================= */
const head = V(), look = V(0, 0, -1), panel = app.panel = new Panel(app), hands = app.hands = [0, 1].map((i) => {
  const c = renderer.xr.getController(i), g = renderer.xr.getControllerGrip(i), h = { i, c, g, on: false, o: V(), d: V(), stick: 0, was: {} };
  const line = h.line = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0022, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, depthTest: false })), dot = h.dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshBasicMaterial({ color: '#23302f', transparent: true, depthTest: false })); line.renderOrder = 43; dot.renderOrder = 44; dot.visible = false; scene.add(dot); c.add(line);
  const body = h.body = new THREE.Group(), dk = new THREE.MeshLambertMaterial({ color: '#33393b' }), a = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.075, 4, 10).rotateX(1.2), dk), b = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 6, 18).rotateX(0.4), dk); b.position.set(0, 0.012, -0.05); body.add(a, b); g.add(body); rig.add(c, g);
  c.addEventListener('connected', (e) => { h.src = e.data; h.on = true; h.body.visible = !e.data.hand; hold(); }); c.addEventListener('disconnected', () => { release(h); h.on = false; h.src = null; dot.visible = false; hold(); });
  for (const n of ['select', 'squeeze']) { c.addEventListener(n + 'start', () => grab(h)); c.addEventListener(n + 'end', () => release(h)); } return h;
});
function hold() { const l = hands.find((h) => h.on && h.src?.handedness === 'left') || hands.find((h) => h.on); if (!l) return; const bare = !!l.src?.hand; l.g.add(panel.g); panel.g.position.set(bare ? 0.1 : 0.03, bare ? 0.1 : 0.17, bare ? -0.06 : -0.12); panel.g.rotation.set(-0.55, bare ? 0 : 0.12, 0); app.owner = l; } panel.g.visible = false;
const pulse = (h, a = 0.4, ms = 18) => h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(a, ms);
function rays(h) { h.c.updateWorldMatrix(true, false); h.o.setFromMatrixPosition(h.c.matrixWorld); h.d.set(0, 0, -1).transformDirection(h.c.matrixWorld); }
function grab(h) { if (!h.on || h.drag || h.rep) return; rays(h); const p = h !== app.owner && panel.hit(h.o, h.d); if (p) { if (p.act) { app.act(p.act); pulse(h); if (p.act.startsWith('size')) h.rep = { a: p.act, t: -0.45 }; } return; } const t = aim(h.o, h.d); if (t && !hands.some((o) => o.drag)) { h.drag = new Drag(t, h.o, h.d); pulse(h, 0.6, 30); } }
function release(h) { h.rep = null; if (h.drag) { h.drag.end(); h.drag = null; panel.dirty = dirty = true; } }
function recenter() { const [w, , d] = roomG.userData.size; if (!app.xr()) return; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.updateMatrixWorld(true); sight(); turn(-Math.atan2(-look.x, -look.z)); sight(); rig.position.x += w * 0.55 - head.x; rig.position.z += d - 0.45 - head.z; rig.updateMatrixWorld(true); }
function sight() { camera.updateWorldMatrix(true, false); camera.getWorldPosition(head); camera.getWorldDirection(look); look.y = 0; if (look.lengthSq() < 1e-6) look.set(0, 0, -1); look.normalize(); }
function turn(a) { rig.position.sub(head).applyAxisAngle(UP, a).add(head); rig.rotation.y += a; rig.updateMatrixWorld(true); }
function xrStep(dt) {
  sight(); const [w, , d] = roomG.userData.size, sy = app.sit ? -0.42 : 0; rig.position.y += clamp(sy - rig.position.y, -dt * 1.2, dt * 1.2);
  for (const h of hands) {
    if (!h.on) continue; const G = h.src?.gamepad, ax = G?.axes || [], x = ax[2] || 0, y = ax[3] || 0, left = h.src.handedness === 'left'; rays(h);
    const edge = (n) => { const v = !!G?.buttons[n]?.pressed, r = v && !h.was[n]; h.was[n] = v; return r; }, x4 = edge(4), x5 = edge(5); if (x4) { if (left) panel.g.visible = !panel.g.visible; else app.act('tape'); } if (x5) { app.back(); pulse(h); }
    const flick = Math.abs(x) > 0.65 && !h.stick ? Math.sign(x) : 0; if (Math.abs(x) > 0.65) h.stick = 1; else if (Math.abs(x) < 0.35) h.stick = 0;
    if (h.drag) { if (flick) { h.drag.spin(-90 * flick); pulse(h); } if (h.drag.move(h.o, h.d, Math.abs(y) > 0.25 ? -y * dt * 1.2 : 0)) { const q = app.sel(), s = gaps(q, app.items, app.room).map((g) => +(g.v < 1)).join(''); if (s !== h.touch && s.includes('1')) pulse(h, 0.25, 12); h.touch = s; } }
    else if (left) { if (Math.hypot(x, y) > 0.2) { const s = V(-look.z, 0, look.x), v = V().addScaledVector(look, -y).addScaledVector(s, x).multiplyScalar(dt * 1.1); rig.position.x += clamp(head.x + v.x, 0.25, w - 0.25) - clamp(head.x, 0.25, w - 0.25); rig.position.z += clamp(head.z + v.z, 0.25, d - 0.25) - clamp(head.z, 0.25, d - 0.25); } } else if (flick) turn((-flick * Math.PI) / 6);
    if (h.rep && (h.rep.t += dt) > 0.13) { h.rep.t = 0; app.act(h.rep.a); }
  }
  rig.updateMatrixWorld(true); sight(); panel.draw(); let hi = 0; for (const h of hands) { if (!h.on) continue; rays(h); const p = h !== app.owner && panel.hit(h.o, h.d); if (p) hi = panel.hi.visible; const t = !p && (h.drag ? { d: aim(h.o, h.d)?.d || h.drag.dist } : aim(h.o, h.d)), L = p ? p.p.distanceTo(h.o) : t?.d || 1.6; h.line.scale.set(1, 1, L); const own = h === app.owner; h.line.visible = !own || (!!t && (!panel.g.visible || !!h.drag)); h.dot.visible = own ? h.line.visible : !!p || !!t; if (h.dot.visible) h.dot.position.copy(h.o).addScaledVector(h.d, L); } panel.hi.visible = !!hi;
}
let session = null, recent = 0;
async function check() { const ok = window.isSecureContext && await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false); $('enter').hidden = !ok; $('novr').hidden = !!ok; }
$('enter').onclick = async () => { $('enter').disabled = true; try { session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); session.addEventListener('end', () => { session = null; hands.forEach(release); panel.g.visible = false; app.sit = false; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); hands.forEach((h) => { h.dot.visible = false; }); document.body.classList.remove('in-vr'); app.ver++; fitView(); }); session.addEventListener('visibilitychange', () => { if (session && session.visibilityState !== 'visible') hands.forEach(release); }); await renderer.xr.setSession(session); renderer.xr.getReferenceSpace()?.addEventListener('reset', () => { recent = 3; }); for (const n in roomG.userData.groups) roomG.userData.groups[n].visible = true; out.visible = true; document.body.classList.add('in-vr'); panel.g.visible = true; panel.dirty = true; recent = 8; } catch (e) { say(`VRに入れませんでした（${e.name}）。もう一度押してください`); session?.end().catch(() => {}); } finally { $('enter').disabled = false; } };

/* ================= スマホ・PCの画面 ================= */
const F = { yaw: 0.5, pitch: 0.82, zoom: 1, x: 1.7, z: 1.75, ry: 0.35, rp: -0.22 }, el = renderer.domElement, pts = new Map(); let fdrag = null, moved = 0, pinch = 0;
function flatCam() { const [w, h, d] = roomG.userData.size, G = roomG.userData.groups, asp = camera.aspect; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
  if (app.view === 'walk') { camera.fov = asp < 1 ? 82 : 66; camera.position.set(clamp(F.x, 0.15, w - 0.15), app.sit ? 1.15 : 1.55, clamp(F.z, 0.15, d - 0.15)); camera.rotation.set(F.rp, F.ry, 0, 'YXZ'); }
  else { const top = app.view === 'top'; camera.fov = top ? 14 : 22; const t = Math.tan((camera.fov * Math.PI) / 360), r = top ? Math.max((d / 2 + 0.22) / t, (w / 2 + 0.16) / t / asp) + 0.4 : Math.max(1.85 / t, 2.2 / t / asp), p = top ? Math.PI / 2 - 0.0001 : F.pitch, y = top ? 0 : F.yaw, L = r / F.zoom, c = V(w / 2, top ? 0 : h * 0.33, d / 2); camera.position.set(c.x + Math.sin(y) * Math.cos(p) * L, c.y + Math.sin(p) * L, c.z + Math.cos(y) * Math.cos(p) * L); camera.up.set(0, 1, 0); camera.lookAt(c); }
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); const c = camera.position; G.win.visible = c.z > 0; G.door.visible = c.z < d; G.ac.visible = c.x > 0; G.fan.visible = c.x < w; G.top.visible = c.y < h; if (app.view === 'top') { G.win.visible = G.door.visible = G.fan.visible = true; G.ac.visible = false; } out.visible = app.view === 'walk'; }
const cast = (e) => { const b = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera); return [ray.ray.origin.clone(), ray.ray.direction.clone()]; };
const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const farAim = (o, d) => { ray.set(o, d); ray.far = 60; const h = ray.intersectObjects([...meshes.values()], false)[0]; return h && { id: h.object.userData.id, p: h.point, d: h.distance }; };
el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { fdrag?.end(); fdrag = null; pinch = spread(); moved = 99; return; } moved = 0; const [o, d] = cast(e), t = farAim(o, d); if (t) { fdrag = new Drag(t, o, d); if (!fdrag.flat && app.view !== 'walk') { fdrag.flat = true; } } });
el.addEventListener('pointermove', (e) => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (pts.size === 2) { const s = spread(); F.zoom = clamp((F.zoom * s) / (pinch || s), 0.7, 3); pinch = s; return; } if (fdrag) { const [o, d] = cast(e), q = fdrag; if (q.flat) { const t = (q.y - o.y) / d.y, it = app.items.find((i) => i.id === q.id); if (t > 0 && t < 60 && it) { const x = (o.x + d.x * t) * 100 + q.ox, z = (o.z + d.z * t) * 100 + q.oz; if (q.on || Math.hypot(x - q.fx, z - q.fz) > 2) { q.on = 1; it.x = x; it.z = z; settle(it, app.items, app.room); carry(it, q.rs); sync(); } } } else q.move(o, d); } else if (app.view === 'walk') { F.ry += dx * 0.005; F.rp = clamp(F.rp + dy * 0.004, -1.3, 1.1); } else if (app.view === 'over') { F.yaw -= dx * 0.007; F.pitch = clamp(F.pitch + dy * 0.005, 0.18, 1.45); } });
const up = (e) => { if (!pts.delete(e.pointerId)) return; if (fdrag) { fdrag.end(); fdrag = null; return; } if (moved < 8 && e.type === 'pointerup') { if (app.view === 'walk') { const [o, d] = cast(e), p = onPlane(o, d, 0), [w, , D] = roomG.userData.size; if (p && p.x > 0 && p.x < w && p.z > 0 && p.z < D) { F.x = p.x; F.z = p.z; } } app.pick(0); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('wheel', (e) => { e.preventDefault(); F.zoom = clamp(F.zoom * Math.exp(-e.deltaY * 0.001), 0.7, 3); }, { passive: false });
function fitView() { const w = $('view').clientWidth, h = $('view').clientHeight; if (app.xr() || !w || !h) return; camera.aspect = w / h; renderer.setSize(w, h); }
let toast = 0; function say(t) { $('say').textContent = t; $('say').hidden = false; clearTimeout(toast); toast = setTimeout(() => { $('say').hidden = true; }, 4200); }

for (const [k, v] of Object.entries(CAT)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.act = 'add:' + k; b.innerHTML = `<b>${v.n}</b><small>${v.s.join('×')}</small>`; $('cat').append(b); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) app.act(b.dataset.act); const w = e.target.closest('[data-view]'); if (w) { app.view = w.dataset.view; F.zoom = 1; app.ver++; } });
for (const k of ['w', 'd', 'h']) { const i = $('n-' + k); i.addEventListener('change', () => { const v = parseFloat(i.value); if (Number.isFinite(v)) app.act(`set:${k}:${v}`); app.ver++; }); i.addEventListener('focus', () => i.select()); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); }); }
let shown = -1; function dom() {
  if (shown === app.ver) return; shown = app.ver; const q = app.sel(); $('p-add').hidden = !!q; $('p-edit').hidden = !q; document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === app.view)); document.querySelectorAll('[data-act^=slot]').forEach((b, i) => { b.setAttribute('aria-pressed', i === app.cur); b.querySelector('small').textContent = `${app.slots[i].length}点`; }); $('b-sit').hidden = app.view !== 'walk'; $('b-sit').setAttribute('aria-pressed', app.sit); $('b-tape').setAttribute('aria-pressed', app.tape); $('b-door').textContent = app.doorWant ? 'ドアを閉める' : 'ドアを開ける'; $('b-undo').disabled = !app.undo.length;
  if (q) { $('e-name').textContent = CAT[q.k].n; for (const k of ['w', 'd', 'h']) if (document.activeElement !== $('n-' + k)) $('n-' + k).value = q[k]; const n = notes(q, app.items, app.room); $('e-note').textContent = n.join('。') || 'ほかの物と重なっていません'; $('e-note').className = n.length ? 'bad' : ''; }
}
/* 部屋の寸法 */
DIMS.forEach((d, i) => { const l = document.createElement('label'); l.innerHTML = `<span>${d[0]}<em>${d[5] ? '実測' : '推定'}</em></span><input type="number" inputmode="decimal" id="r-${i}" min="${d[3]}" max="${d[4]}"><i>cm</i>`; $('dims').append(l); });
const fillDims = (R) => DIMS.forEach((d, i) => { $('r-' + i).value = d[1](R); });
$('b-room').onclick = () => { fillDims(app.room); $('dlg').showModal(); }; $('r-def').onclick = () => fillDims(ROOM);
$('dlg').addEventListener('close', () => { if ($('dlg').returnValue !== 'ok') return; const R = structuredClone(app.room); DIMS.forEach((d, i) => { const v = parseFloat($('r-' + i).value); if (Number.isFinite(v)) d[2](R, clamp(v, d[3], d[4])); }); app.room = fitRoom(R); app.undo = []; setRoom(); sync(); keep(); });
$('b-link').onclick = async () => { const u = `${location.origin}${location.pathname}#p=${encode(app.room, app.items)}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'へやためし VR', url: u }); else { await navigator.clipboard.writeText(u); say('この案のリンクをコピーしました'); } } catch (e) { if (e.name !== 'AbortError') say('リンクを渡せませんでした'); } };
function shared() { const m = /^#p=([\w-]+)$/.exec(location.hash); if (!m) return; try { const d = decode(m[1]); app.room = d.room; app.slots[3] = d.items; app.cur = 3; app.id = 0; keep(); say('受け取った配置を「共有」に開きました'); } catch { say('リンクの配置を読めませんでした'); } history.replaceState(null, '', location.pathname); }
addEventListener('hashchange', () => { shared(); setRoom(); sync(); });

/* ================= 毎フレーム ================= */
let last = 0, skip = 0; function loop(ms) {
  const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000)); last = ms; if (slideDoor(roomG, dt, app.doorWant)) dirty = true;
  if (app.xr()) { if (recent > 0 && renderer.xr.getCamera().cameras.length && --recent === 0) recenter(); xrStep(dt); eye.copy(head); } else { flatCam(); camera.getWorldPosition(eye); dom(); }
  if (!app.xr()) { const k = (Math.tan((camera.fov * Math.PI) / 360) * 60) / Math.max(200, $('view').clientHeight); for (const t of [...tags, nameT]) t.k = k; } marks(); if (dirty && (!hands.some((h) => h.drag) || ++skip % 3 === 0)) { dirty = false; relight(); } renderer.render(scene, camera);
}
await Promise.race([Promise.all([document.fonts.load('700 28px "BIZ UDGothic"', '机'), document.fonts.load('400 20px "BIZ UDGothic"', '机')]), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
shared(); setRoom(); sync(); new ResizeObserver(fitView).observe($('view')); fitView(); check(); navigator.xr?.addEventListener?.('devicechange', check); renderer.setAnimationLoop(loop); document.body.classList.add('ready');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
