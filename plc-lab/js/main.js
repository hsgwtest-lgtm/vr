// 起動、VRの開始、毎フレームの流れ
import * as THREE from 'three';
import { lab, floorMat, glassMat, glowMat, decalMat, Shadow, bake, uniforms } from './shade.js';
import { Kit, Atlas, Screen, FONT } from './kit.js';
import { hall, backline } from './hall.js';
import { lineStatic, LineMove } from './line.js';
import { deskStatic, Desk } from './desk.js';
import { boardStatic, BoardView, BW, BH } from './boardview.js';
import { Robots, pedestal, BACK } from './robot.js';
import { Guide, Menu, Note } from './guide.js';
import { Leds } from './parts.js';
import { Fx } from './fx.js';
import { Hands, canStand } from './hands.js';
import { Flat } from './flat.js';
import { Game } from './game.js';
import { HALL, STAND, WARN, CELL, CURTAIN } from './layout.js';
import { startSound, pauseSound, setListener, sfx, hum, speak, setVoice, hush, load as loadVoice, S } from './sound.js';

const $ = (id) => document.getElementById(id), KEY = 'plclabvr1', V = () => new THREE.Vector3(), UP = V().set(0, 1, 0);
const save = { stamp: {}, voice: 1, ...(() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })() }, keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 保存できなくても続ける */ } };
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor('#b7c4bb'); renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); renderer.shadowMap.enabled = false; $('view').append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.04, 60), rig = new THREE.Group(); rig.add(camera); scene.add(rig); scene.add(new THREE.HemisphereLight(0xffffff, 0x4d8a76, 2.4));
const bar = (v, t) => { $('bar').style.width = `${Math.round(v * 100)}%`; if (t) $('boot-t').textContent = t; };
const app = window.__app = { renderer, scene, rig, camera, head: V().set(STAND.start[0], 1.55, STAND.start[1]), look: V().set(0, 0, -1), up: V().copy(UP), opt: { sit: false }, time: 0, dt: 0.014, xr: () => renderer.xr.isPresenting, yaw: () => Math.atan2(-app.look.x, -app.look.z) };

/* ================= 組み立て ================= */
async function build() {
  bar(0.08, '部品をそろえています'); await Promise.race([document.fonts.load('32px "Kosugi Maru"', '学'), new Promise((r) => setTimeout(r, 4000))]).catch(() => {}); await new Promise((r) => setTimeout(r));
  Kit.atlas = new Atlas(2048); uniforms.uMap.value = Kit.atlas.tex; const mat = app.mat = lab(), inst = app.inst = lab({ inst: 1 }), glass = glassMat(), shadow = app.shadow = new Shadow(renderer);
  const k = new Kit(), s = new Kit(), g = new Kit(), w = new Kit(); hall(k, g, s); bar(0.2); await new Promise((r) => setTimeout(r)); backline(k); for (const [x, z, n] of BACK) pedestal(k, x, z, n); lineStatic(k, g, w); deskStatic(k); boardStatic(k); bar(0.36, '工場を組み立てています'); await new Promise((r) => setTimeout(r));
  app.robots = new Robots(scene, mat, shadow); const line = app.line = new LineMove(scene, mat, inst, glass, shadow); line.sockets(k);
  const cut = (x, z) => (x < -2.4 ? 0 : x < 2.4 ? 1 : 2) + (z < -3.2 ? 0 : z < 1.2 ? 3 : 6), geos = k.split(cut), shell = s.split((x, z) => (x < 0 ? 0 : 1) + (z < 0 ? 0 : 2)); app.tris = [geos, shell].flat().reduce((n, q) => n + q.attributes.position.count / 3, 0);
  const st = app.statics = new THREE.Group(); scene.add(st); for (const q of [...geos, ...shell]) { const m = new THREE.Mesh(q, mat); q.computeBoundingSphere(); st.add(m); } const lamp = new THREE.Mesh(g.geo(), glowMat()); st.add(lamp); const gm = w.mesh(glass); gm.renderOrder = 6; st.add(gm); const dc = k.mesh(decalMat(), k.side.decal); dc.renderOrder = 1; st.add(dc);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(HALL.x1 - HALL.x0, HALL.z1 - HALL.z0).rotateX(-Math.PI / 2), floorMat()); fl.position.set((HALL.x0 + HALL.x1) / 2, 0, (HALL.z0 + HALL.z1) / 2); fl.updateMatrixWorld(); st.add(fl); st.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); st.updateMatrixWorld(true); st.matrixWorldAutoUpdate = false;
  const leds = app.leds = new Leds(scene, 100), dots = app.dots = new Leds(scene, 16, true), game = app.game = new Game(save); game.opt = app.opt; app.desk = new Desk(scene, inst, mat, shadow, leds, dots); app.boardV = new BoardView(scene, mat, shadow); app.guide = new Guide(scene, mat, shadow, leds); app.menu = new Menu(scene); app.note = new Note(scene); app.fx = new Fx(scene, app.desk); app.hands = new Hands(app); app.flat = new Flat(app);
  /* 立つ所を示す足あと */
  const f = new Kit(); for (const q of [-1, 1]) { f.cyl(0.045, 0.004, q * 0.075, 0.006, -0.06, '#ffd23d', { c: 0, seg: 16 }); f.box(0.076, 0.004, 0.1, q * 0.075, 0.006, 0.0, '#ffd23d', { c: 0 }); f.cyl(0.036, 0.004, q * 0.075, 0.006, 0.085, '#ffd23d', { c: 0, seg: 14 }); } app.foot = f.mesh(mat); app.foot.visible = false; scene.add(app.foot);
  /* 移動のとき、一瞬だけ暗くする（酔いにくくするため） */
  const veil = app.veil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0c1512, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); veil.renderOrder = 999; veil.visible = false; veil.frustumCulled = false; camera.add(veil);
  Kit.atlas.tex.needsUpdate = true; for (const r of Screen.all) r.paint = r.paint.bind(r); bar(0.45, '照明を当てています'); await new Promise((r) => setTimeout(r));
  try { app.baked = await bake(renderer, [...geos, ...shell], geos, fl, (v) => bar(0.45 + v * 0.45)); } catch (e) { app.baked = false; console.warn('焼きつけを省きました', e); } if (!app.baked) { const t = new THREE.DataTexture(new Uint8Array([225, 225, 0, 255]), 1, 1); t.needsUpdate = true; fl.material.uniforms.uBake.value = t; }
  game.enter(); bar(1);
}

/* ================= 立ち位置 ================= */
let fadeT = -1, fadeF = null; app.fade = (f) => { if (fadeF) return; fadeF = f; fadeT = 0; };
function fading(dt) { if (fadeT < 0) return; fadeT += dt / 0.12; if (fadeT >= 1 && fadeF) { fadeF(); fadeF = null; } app.veil.visible = true; app.veil.material.opacity = Math.max(0, fadeT < 1 ? fadeT : 2 - fadeT); if (fadeT >= 2) { fadeT = -1; app.veil.visible = false; } }
app.moveTo = (x, z, yaw) => { if (!app.xr()) { app.flat.to(x, z, yaw ?? app.flat.yaw); return; } const t = app.stand; if (t && yaw == null && Math.hypot(t[0] - x, t[1] - z) < 0.55) { x = t[0]; z = t[1]; yaw = t[2]; } if (yaw != null) app.turn(yaw - app.yaw(), true); camera.getWorldPosition(app.head); rig.position.x += x - app.head.x; rig.position.z += z - app.head.z; rig.updateMatrixWorld(true); camera.getWorldPosition(app.head); };
app.turn = (a) => { camera.getWorldPosition(app.head); rig.position.sub(app.head).applyAxisAngle(UP, a).add(app.head); rig.rotation.y += a; rig.updateMatrixWorld(true); camera.getWorldDirection(app.look); };
app.height = () => { rig.position.y = app.opt.sit ? 0.38 : 0; };
function recenter() { rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.updateMatrixWorld(true); camera.getWorldDirection(app.look); app.height(); rig.updateMatrixWorld(true); app.stand = null; app.moveTo(...STAND.start); }
app.goTo = (n) => { const [x, z, y] = STAND[n]; app.fade(() => { app.stand = null; app.moveTo(x, z, y); sfx.step(); }); };

/* ================= 操作の受け口 ================= */
app.wake = () => startSound();
app.toggleMenu = (v) => { const m = app.menu; m.m.visible = v ?? !m.m.visible; m.page = 'top'; if (m.m.visible) { const f = V().set(app.look.x, 0, app.look.z).normalize(); m.m.position.copy(app.head).addScaledVector(f, 0.52); m.m.position.y = app.head.y - 0.16; m.m.lookAt(app.head); m.m.updateMatrixWorld(true); m.scr.dirty = true; } sfx.tap(); };
app.resetAll = (rec) => { app.game.resetAll(rec); app.toggleMenu(false); hush(); for (const n in app.line.plugs) { const q = app.line.plugs[n]; q.held = null; } app.hands.reset(); };
app.menuAct = (id) => {
  const m = app.menu, g = app.game; if (id === 'go' || id === 'reset' || id === 'top') m.page = id; else if (id === 'glass') g.glass = !g.glass; else if (id === 'rate') g.sim.rate = { 1: 0.2, 0.2: 0, 0: 1 }[g.sim.rate] ?? 1; else if (id === 'voice') { save.voice = save.voice === 0 ? 1 : 0; setVoice(save.voice !== 0); keep(); g.mark(); } else if (id === 'sit') { app.opt.sit = !app.opt.sit; app.height(); rig.updateMatrixWorld(true); app.toggleMenu(true); } else if (id === 'exit') { app.toggleMenu(false); renderer.xr.getSession()?.end(); } else if (id === 'do:all') app.resetAll(false); else if (id === 'do:rec') app.resetAll(true); else if (id.startsWith('p:')) { app.toggleMenu(false); app.goTo(id.slice(2)); }
  m.scr.dirty = true;
};
app.guideAct = (id) => { const g = app.game; if (id === 'open') { if (app.xr()) { app.call(); g.open(); } else list(); } else if (id === 'close') g.close(); else if (id === 'quit') { hush(); app.call(); g.quit(); } else if (id === 'skip') g.skip(); else if (id === 'voice') app.menuAct('voice'); else if (id === 'glass') { g.glass = !g.glass; g.mark(); } else if (id === 'all') { app.toggleMenu(true); app.menu.page = 'reset'; app.menu.scr.dirty = true; if (!app.xr()) ask(); } else if (id[0] === 'L') g.start(+id.slice(1)); };
/* 案内ロボットを、お客さんのななめ前へ呼ぶ */
app.call = () => { const y = app.yaw(), h = app.head; for (const [a, r] of [[0.55, 1.25], [-0.55, 1.25], [0.95, 1.25], [-0.95, 1.25], [0, 1.5], [1.4, 1.3], [-1.4, 1.3], [0.55, 1.7], [-0.55, 1.7], [2.2, 1.3], [-2.2, 1.3]]) { const x = h.x - Math.sin(y + a) * r, z = h.z - Math.cos(y + a) * r; if (canStand(x, z, 0.3) && z > -0.9 && !(x > WARN.x0 - 0.3 && z < WARN.z1)) { app.guide.near = [x, z]; return; } } app.guide.near = [h.x - 0.9, Math.max(0.6, h.z)]; };
app.pageUI = { press: -1, hits: [{ id: -1 }, { id: 1 }], hit: (u, v) => { const w = Math.round(BW * 860), h = Math.round(BH * 860), x = u * w, y = (1 - v) * h; return y > 90 ? -1 : x > w - 340 && x < w - 175 ? 0 : x > w - 172 ? 1 : -1; } }; app.pageAct = (d) => app.game.board.turn(d);

/* 進行役からの知らせ → 音・声・演出 */
function news() {
  const g = app.game, G = app.guide; for (const e of g.out.splice(0)) {
    if (e.type === 'step') { speak(e.say, e.do); const u = g.ui, s = STAND[u.at || 'line']; app.stand = s; if (!app.xr()) app.flat.show(u); } else if (e.type === 'ok') { sfx.ok(); hush(); app.fx.burst(V().copy(G.p).setY(1.5), 26); } else if (e.type === 'hint') { sfx.hint(); speak(e.text); } else if (e.type === 'end') { sfx.win(); speak('できました！', e.text); app.fx.burst(V().copy(G.p).setY(1.7), 120); app.stand = null; } else if (e.type === 'count') sfx.count(); else if (e.type === 'save') keep(); else if (e.type === 'reset') { sfx.reset(); app.stand = null; } else if (e.type === 'quit') app.stand = null; else if (e.type === 'open') { sfx.tap(); speak('学びたい所をえらんでください。'); }
  }
  const at = { feed: [-2.78, 0.95, -1.15], slide: [-0.8, 0.8, -0.95] }; for (const e of g.sim.plant.ev.splice(0)) { if (e.type === 'feed') { sfx.air(at.feed); sfx.thud(at.feed, 0.8); } else if (e.type === 'slide') { sfx.air(at.slide); sfx.thud(at.slide, 2.2); } else if (e.type === 'grip') sfx.air([1.7, 1, -1.4]); else if (e.type === 'hit') sfx.thud(e.p, Math.min(4, e.v)); else if (e.type === 'trip') { sfx.trip([-4.6, 1.6, -2.3]); sfx.trip([0.4, 1, -0.4]); app.hands.list.forEach((h) => h.on && h.pulse(1, 90)); } else if (e.type === 'relay') sfx.relay([-0.1, 1.1, -0.1]); else if (e.type === 'place') sfx.thud([2.5, 0.7, -1], 1.2); else if (e.type === 'snap') sfx.snap(e.p); else if (e.type === 'put') sfx.thud(e.w.p, 0.7); }
}

/* ================= 毎フレーム ================= */
let last = 0, recent = 0, paused = false, session = null, floorT = 0;
app.step = (dt) => {
  const g = app.game, P = g.sim.plant; app.dt = dt; app.time += dt; if (!app.xr()) app.flat.update(dt); camera.updateWorldMatrix(true, false); camera.getWorldPosition(app.head); camera.getWorldDirection(app.look); app.up.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
  { const b = app.hands.list.some((h) => h.on && h.bare); if (b !== g.bare) { g.bare = b; g.mark(); } } Object.assign(P.body, { on: true, x: app.head.x, z: app.head.z, y: app.head.y }); app.fx.sync(g, dt, app.head, g.ui.mode === 'lesson' && g.ui.state !== 'ok' ? g.ui.look : ''); app.hands.update(dt); g.update(dt);
  const B = app.boardV; if (B.fire) { B.fire = 0; sfx.lever(B.lever.getWorldPosition(V())); if (g.board.mode === 'build') { if (g.board.write()) sfx.write(B.g.getWorldPosition(V()).setY(1.4)); else sfx.no(); } }
  /* コネクタ・紙の、手を離れたあとの動き */
  for (const n in app.line.plugs) { const q = app.line.plugs[n]; if (q.held) continue; const o = P.cut[n], y = o ? q.home.y - 0.13 : q.home.y, z = o ? q.home.z + 0.05 : q.home.z, e = 1 - Math.exp(-dt * 12); q.m.position.lerp(V().set(q.home.x + (o ? 0.03 : 0), y, z), e); q.m.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(o ? 0.9 : 0, 0, 0)), e); }
  const L = app.line; if (L.paperT > 0) { L.paperT -= dt; L.paper.position.y = Math.max(0.004, L.paper.position.y - dt * 0.75); L.paper.rotation.z += dt * 2; }
  L.showTable = g.lesson?.L.table && g.lesson.k < 4; L.sync(P, app.time); app.robots.sync(P.rb, dt * Math.min(1, g.sim.rate)); app.desk.sync(g, app.time, app.fx.glow); B.sync(g, dt); app.guide.sync(g, dt, app.head); app.menu.sync(g); if (app.xr()) app.note.sync(app, dt); news();
  g.touchTag?.(); touchTags(); pointers(); const s = app.stand; app.foot.visible = !!s && Math.hypot(s[0] - app.head.x, s[1] - app.head.z) > 0.6 && app.xr(); if (app.foot.visible) { app.foot.position.set(s[0], 0, s[1]); app.foot.rotation.y = s[2]; const r = 0.26 + 0.03 * Math.sin(app.time * 4); ring(s[0], s[1], r, 1, 0.78, 0.15); }
  app.fx.end(); fading(dt); S.at = [app.guide.p.x, 1.5, app.guide.p.z]; setListener(app.head, app.look, app.up); hum(P.v * g.sim.rate, P.rb.speed || 0, P.lamp && P.lamp[4] && g.sim.rate, 0.5 + 0.5 * Math.sin(app.time * 1.3)); Screen.tick(app.xr() ? 1 : 3); if (!app.xr()) dom();
};
const ring = (x, z, r, a, b, c) => { for (let i = 0; i < 28; i++) { const p = (i / 28) * 6.2832, q = ((i + 1) / 28) * 6.2832; app.fx.rays.line(x + Math.cos(p) * r, 0.02, z + Math.sin(p) * r, x + Math.cos(q) * r, 0.02, z + Math.sin(q) * r, a, b, c, 2.4); } };
/* 信号の札に、指でさわる（指さしてトリガーでもよい） */
function touchTags() { const g = app.game, F = app.fx; if (!g.glass) return; for (const h of app.hands.list) { if (!h.on || h.hold) continue; for (const n in F.at) { const a = F.at[n]; let d = a.t.distanceTo(h.tip) < a.h * 1.1; if (!d && h.down && !h.tagD) { const c = V().copy(a.t).sub(h.org), z = c.dot(h.dir); d = z > 0.1 && z < 4 && c.addScaledVector(h.dir, -z).length() < a.h * 0.9; } if (d && !(g.touch === n && F.touchT > app.time)) { g.touch = n; g.touchT = F.touchT = F.time + 1; sfx.tap(); h.pulse(0.4, 20); } } h.tagD = h.down; } }
/* 指さしの線・移動の線・差しこみ口の光 */
function pointers() {
  const R = app.fx.rays, G = app.fx.glow; for (const h of app.hands.list) { if (!h.on || h.flat) continue; if (h.uiHit && !h.near) { const p = h.uiHit.p; R.line(h.tip.x, h.tip.y, h.tip.z, p.x, p.y, p.z, 0.5, 0.75, 0.9, 0.5); app.fx.tags.put('dot', p.x, p.y, p.z, 0.02); } else if (h.hover && !h.hover.near && !h.hold) { const p = h.hover.p; R.line(h.tip.x, h.tip.y, h.tip.z, p.x, p.y, p.z, 0.45, 0.4, 0.2, 0.45); G.put(p.x, p.y, p.z, 0.12, 0.3, 0.24, 0.08); } else if (h.hover && !h.hold && h.hover.kind !== 'part') G.put(h.hover.p.x, h.hover.p.y, h.hover.p.z, 0.09, 0.4, 0.3, 0.1); }
  for (const h of app.hands.list) if (h.hold?.kind === 'block' && h.sock >= 0) { const q = app.boardV.g.localToWorld(app.boardV.at(h.sock, V())); G.put(q.x + 0.03, q.y, q.z, 0.16, 0.7, 0.5, 0.08); }
  const A = app.hands.arc; if (A) { const l = app.hands.land, c = l ? [0.5, 1, 0.7] : [1, 0.25, 0.15]; for (let i = 1; i < A.length; i++) R.line(A[i - 1].x, A[i - 1].y, A[i - 1].z, A[i].x, A[i].y, A[i].z, c[0], c[1], c[2], 1.1); if (l) { const s = app.stand, n = s && Math.hypot(s[0] - l.x, s[1] - l.z) < 0.55; ring(n ? s[0] : l.x, n ? s[1] : l.z, 0.24, 0.5, 1, 0.7); } }
}
/* こま落ちが続いたら軽くする：1＝影の更新を半分に　2＝さらに、描く細かさを下げる。次に入るときも覚えておく */
const pace = { t: 0, n: 0, slow: 0 };
function govern(ms) { pace.t += ms; if (++pace.n < 144) return; const avg = pace.t / pace.n, want = 1000 / (session?.frameRate || 72); pace.t = pace.n = 0; pace.slow = avg > want * 1.13 && avg < 60 ? pace.slow + 1 : 0; if (pace.slow > 1 && (save.lv || 0) < 2) { save.lv = (save.lv || 0) + 1; pace.slow = 0; keep(); } }
function thin() { if ((save.lv || 0) < 2) return; const f = renderer.xr.getFrame?.(), ref = renderer.xr.getReferenceSpace(), p = f && ref && f.getViewerPose(ref); if (p) for (const v of p.views) v.requestViewportScale?.(0.82); }
let odd = 0;
function frame(ms) {
  const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000)); if (app.xr() && !paused && recent <= 0) { govern(ms - last); thin(); } last = ms; if (recent > 0 && app.xr() && renderer.xr.getCamera().cameras.length && --recent === 0) recenter(); if (!paused) app.step(dt); scene.updateMatrixWorld(); if (!app.xr() || !save.lv || (odd ^= 1)) app.shadow.render(scene); renderer.render(scene, camera);
}
app.frame = frame;

/* ================= VRに入る ================= */
const button = $('enter'), note = $('note');
const noVR = (m) => { button.hidden = true; note.textContent = m; };
async function check() { if (!window.isSecureContext) return noVR('https:// のURLで開くとVRに入れます'); const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false); if (!ok) return noVR('Quest 2 のブラウザで開くと、VRで工場に入れます。画面では、ドラッグで見まわし、床をタップして歩き、ワークは指で持ち上げます'); button.hidden = false; note.textContent = '立っても座ってもOK。腕を伸ばせる広さをとってください'; }
button.addEventListener('click', async () => {
  startSound(); if (save.voice !== 0) loadVoice(); button.disabled = true;
  try {
    session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); app.game.flat = false; app.hands.list.forEach((h) => { h.flat = false; h.on = false; h.touch = null; h.down = false; });
    session.addEventListener('end', () => { session = null; paused = false; app.hands.reset(); app.hands.list.forEach((h) => { h.on = false; h.gl.forEach((q) => { q.root.visible = false; }); }); rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); app.game.flat = true; app.game.mark(); app.toggleMenu(false); app.note.m.visible = false; document.body.classList.remove('in-vr'); resize(); });
    session.addEventListener('visibilitychange', () => { paused = !!session && session.visibilityState !== 'visible'; pauseSound(paused); if (paused) app.hands.reset(); });
    const R = session.supportedFrameRates; if (R && session.updateTargetFrameRate && Array.from(R).includes(72)) session.updateTargetFrameRate(72).catch(() => {});
    await renderer.xr.setSession(session); renderer.xr.getReferenceSpace()?.addEventListener('reset', () => { recent = 3; }); document.body.classList.add('in-vr'); recent = 10; app.game.mark(); if (!app.greeted) { app.greeted = 1; setTimeout(() => { if (app.xr() && !app.game.lesson) speak('ようこそ、PLC実験室へ。ラインは、もう動いています。ワークを手に取ったり、赤いレーザーに手を入れたりしてみてください。', '学習を始めるときは、私の画面をねらって、トリガーを引きます。'); }, 2600); }
  } catch (e) { note.textContent = `VRに入れませんでした（${e.name}）。ヘッドセットをかぶり直して、もう一度押してください`; if (session) session.end().catch(() => {}); } finally { button.disabled = false; }
});

/* ================= スマホ・PCの画面 ================= */
function resize() { const w = $('view').clientWidth, h = $('view').clientHeight; if (app.xr() || !w || !h) return; camera.aspect = w / h; app.flat.base = w < h ? 74 : 58; camera.fov = app.flat.base; camera.updateProjectionMatrix(); renderer.setSize(w, h); const u = app.game.ui; if (u.mode === 'lesson' && u.at === 'board' && Math.abs(camera.aspect - (app.aspect || 0)) > 0.04) app.flat.show(u); app.aspect = camera.aspect; if (app.ready && !window.__hold) { scene.updateMatrixWorld(); app.shadow.render(scene); renderer.render(scene, camera); } }
let domK = '';
function dom() {
  const g = app.game, u = g.ui, b = g.board, es = g.sim.plant.es, st = app.desk.st || {}, k = [g.ver, u.mode, u.hint, u.state, u.cnt, st.head, st.fix, st.step, g.glass, es, b.ver, b.written, b.blocks.map((q) => q.at)].join('|'); if (k === domK) return; domK = k; const les = u.mode === 'lesson' || u.mode === 'end'; $('card').hidden = !les; document.body.classList.toggle('lesson', les); $('b-es').setAttribute('aria-pressed', !!es); $('b-es').textContent = es ? 'もどす' : '非常停止'; $('b-look').hidden = u.mode === 'end'; chips(u.mode === 'lesson' && u.at === 'board' && b.mode === 'build' && b.blocks.length ? b : null); $('state').hidden = !st.head || (les && /^学習/.test(st.head)); $('state').className = st.k || ''; $('state').textContent = st.k === 'bad' ? `${st.head}　→　${st.step ? 'リセットを押す' : st.fix}` : st.head || ''; { const nx = st.k === 'bad' ? (es ? 4 : st.step ? 2 : -1) : st.k === 'idle' && app.desk.num ? 0 : -1; [...$('pad').children].forEach((q, i) => q.classList.toggle('next', i === nx)); } $('b-glass').setAttribute('aria-pressed', g.glass);
  if (les) { $('c-t').textContent = `${u.L.id} ${u.L.title}`; $('c-n').textContent = u.mode === 'end' ? '' : `${u.k + 1}／${u.n}`; $('c-say').textContent = u.say; $('c-do').textContent = u.mode === 'end' ? 'できました！' : (u.state === 'ok' ? '✓ できました' : u.do + (u.cnt ? `（${u.cnt}）` : '')); $('c-do').className = u.state === 'ok' || u.mode === 'end' ? 'ok' : ''; $('c-hint').textContent = u.hint || ''; { const nx = u.mode === 'end' && LESSON().find((q) => q.id === u.L.id + 1); $('c-skip').hidden = u.mode === 'end' && !nx; $('c-skip').textContent = nx ? '次の課へ' : 'とばす'; } $('c-quit').textContent = u.mode === 'end' ? '一覧へ' : 'やめる'; }
}
/* 画面版：ブロックと、操作盤のボタン */
const SVG = { NO: 'M4 11H16M16 3V19M24 3V19M24 11H36', NC: 'M4 11H16M16 3V19M24 3V19M24 11H36M12 19L28 3', P: 'M4 11H14M14 3V19M26 3V19M26 11H36M20 18V4M17 8L20 4L23 8', O: 'M4 11H12M16 3Q9 11 16 19M24 3Q31 11 24 19M28 11H36' };
function chips(b) {
  const box = $('c-blocks'); box.hidden = !b; if (!b) { app.chipV = 0; return; } if (app.chipV !== b.ver) { app.chipV = b.ver; box.textContent = ''; b.blocks.forEach((B, i) => { const q = document.createElement('button'); q.type = 'button'; q.innerHTML = `<svg viewBox="0 0 40 22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="${SVG[B.c ? B.t : 'O']}"/></svg><span></span>`; q.querySelector('span').textContent = B.d + (B.k ? ` ${+B.k.slice(1) / 10}秒` : ''); q.setAttribute('aria-label', `${B.c ? { NO: 'a接点', NC: 'b接点', P: '立上り' }[B.t] : 'コイル'} ${B.d}`); q.onclick = () => { app.wake(); const n = app.game.board; if (n.blocks[i].at >= 0) n.pull(i); else { const s = n.sockets.findIndex((k) => k.c === B.c && k.has < 0); if (s < 0 || !n.plug(i, s)) { sfx.no(); return; } } sfx.plug(app.boardV.g.position); }; box.append(q); }); const w = document.createElement('button'); w.type = 'button'; w.id = 'c-write'; w.textContent = '書き込む'; w.onclick = () => { app.wake(); app.boardV.pull = 1; }; box.append(w); }
  [...box.children].forEach((q, i) => { if (i < b.blocks.length) q.setAttribute('aria-pressed', b.blocks[i].at >= 0); else q.disabled = !b.full || b.written; });
}
document.querySelectorAll('[data-pb]').forEach((q) => { const i = +q.dataset.pb, set = (v) => { app.hands.vb[i] = v; }; q.addEventListener('pointerdown', () => { app.wake(); set(1); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) q.addEventListener(n, () => set(0)); q.addEventListener('click', (e) => { if (e.detail) return; set(1); setTimeout(() => set(0), 220); }); q.addEventListener('contextmenu', (e) => e.preventDefault()); });
$('b-es').onclick = () => { app.wake(); const P = app.game.sim.plant; P.es = P.es ? 0 : 1; sfx.relay(app.desk.es[0].at.getWorldPosition(V())); }; $('b-look').onclick = () => app.flat.show(app.game.ui);
const ask = () => { app.toggleMenu(false); $('ask').showModal(); };
$('b-learn').onclick = () => { startSound(); list(); }; $('b-glass').onclick = () => { app.game.glass = !app.game.glass; }; $('b-reset').onclick = ask; $('c-skip').onclick = () => { const u = app.game.ui; if (u.mode === 'end') app.game.start(u.L.id + 1); else app.game.skip(); }; $('c-quit').onclick = () => { hush(); const e = app.game.ui.mode === 'end'; app.game.quit('home'); if (e) list(); };
$('ask').addEventListener('close', () => { const v = $('ask').returnValue; if (v === 'all') app.resetAll(false); if (v === 'rec') app.resetAll(true); }); document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { const [x, z, y] = STAND[b.dataset.go]; app.flat.to(x + Math.sin(y) * 0.6, z + Math.cos(y) * 0.6, y); }; });
function list() { const box = $('lessons'); box.textContent = ''; for (const L of LESSON()) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i></i><span><strong></strong><small></small></span><em></em>'; b.querySelector('i').textContent = L.id; b.querySelector('i').className = { 基礎: 'a', 実践: 'b', 応用: 'c' }[L.stage]; b.querySelector('strong').textContent = L.title; b.querySelector('small').textContent = L.sub; b.querySelector('em').textContent = save.stamp[L.id] ? '済' : ''; b.onclick = () => { $('learn').close(); app.game.start(L.id); }; box.append(b); } $('learn').showModal(); }
import { LESSONS } from './lessons.js'; const LESSON = () => LESSONS;

(async () => {
  try { await build(); } catch (e) { $('boot-t').textContent = `起動できませんでした：${e.message}`; console.error(e); return; }
  app.game.flat = true; setVoice(save.voice !== 0); if ($('view').clientWidth < $('view').clientHeight) Object.assign(app.flat, { x: -3.3, z: 0.95, yaw: -0.95, pitch: -0.14 }); new ResizeObserver(resize).observe($('view')); resize(); $('boot').hidden = true; document.body.classList.add('ready'); if (!window.__hold) renderer.setAnimationLoop(frame); check(); navigator.xr?.addEventListener?.('devicechange', check); document.addEventListener('visibilitychange', () => { if (!session) { paused = document.hidden; pauseSound(paused); } }); if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js'); app.ready = true;
})();
