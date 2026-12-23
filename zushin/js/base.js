// 出撃広場：足もとからロボを見上げる場所。出撃台のボタンは、手で押しても、光を当てて引き金でもよい
import * as THREE from 'three';
import { build, C } from './kit.js';
import { bakeAO, glowMat, cast } from './shade.js';
import { buildChick } from './chick.js';
import { rig, putRig } from './kaiju-rig.js';
import { screen, wrap, drawMenu, drawResult } from './ui.js';
import { sfx, speak, speaking } from './sound.js';
import { LINES } from './lines.js';

export const HOME = { x: 0, z: 12.2 }, STAND = { x: 0, z: -9.6 };      // 自分の立つ所と、ロボの立つ所
const V3 = THREE.Vector3, FW = 0.94, FH = 0.598, FACE = { y: 1.07, z: 0, rx: -0.46 }, LIP = { y: 0.745, z: 0.205, rx: -0.98 }, HOOK = [-0.40, 1.66, 0.36];      // ひよこをつるす所。ひじを軽くまげたまま、左手が届く

const frame = () => build((k) => {
  k.at(0, FACE.y, FACE.z, (q) => { q.box(1.06, 0.70, 0.045, 0, 0.01, -0.030, C.navy, { c: 0.016 }); q.box(1.09, 0.035, 0.07, 0, 0.352, -0.018, C.coral, { c: 0.01 }); for (const s of [-1, 1]) { q.box(0.034, 0.68, 0.062, s * 0.524, 0, -0.016, C.coral, { c: 0.01 }); for (const y of [-0.28, 0.32]) q.cyl(0.0085, 0.008, s * 0.524, y, 0.018, C.gold, { ax: 'z', seg: 6, c: 0, m: 'metal' }); } q.box(0.26, 0.055, 0.03, 0, 0.345, 0.022, C.gold, { c: 0.01, m: 'metal' }); q.box(0.10, 0.045, 0.036, 0, 0.375, 0.022, C.gold2, { c: 0.01, m: 'metal' }); }, FACE.rx);
  k.at(0, LIP.y, LIP.z, (q) => { q.box(1.06, 0.185, 0.075, 0, 0, -0.045, C.navy, { c: 0.018 }); q.box(1.02, 0.150, 0.02, 0, 0, -0.006, '#2c4858', { c: 0.007 }); for (const s of [-1, 1]) q.box(0.12, 0.155, 0.004, s * 0.462, 0, 0.0045, C.gold, { c: 0, j: 0 }); for (const s of [-1, 1]) for (const i of [-1, 0, 1]) q.box(0.026, 0.18, 0.0045, s * 0.462 + i * 0.048, 0, 0.005, C.black, { c: 0, rz: 0.7, j: 0 }); }, LIP.rx);
  for (const s of [-1, 1]) { k.strut([s * 0.36, 0.95, -0.02], [s * 0.36, -0.55, -0.12], 0.07, 0.07, C.grey, { c: 0.012, m: 'metal' }); k.strut([s * 0.36, 0.78, 0.12], [s * 0.36, 0.42, -0.07], 0.045, 0.045, C.coral, { c: 0.008 }); } k.box(0.78, 0.05, 0.05, 0, 0.32, -0.075, C.grey, { c: 0.01, m: 'metal' });
  /* 見本をのせる皿と、隊長をつるす棒 */
  k.strut([0.52, 0.98, -0.02], [0.72, 0.90, 0.02], 0.035, 0.035, C.grey, { c: 0.006, m: 'metal' }); k.cyl(0.165, 0.03, 0.80, 0.90, 0.02, C.navy, { seg: 20, c: 0.008 }); k.ring(0.158, 0.008, 0.80, 0.917, 0.02, C.gold, { rx: Math.PI / 2, seg: 24, m: 'metal' }); k.cyl(0.013, 0.86, -0.62, 1.30, -0.05, C.grey, { seg: 8, c: 0, m: 'metal' }); k.strut([-0.54, 0.94, -0.03], [-0.63, 0.90, -0.05], 0.03, 0.03, C.grey, { c: 0.005, m: 'metal' }); k.strut([-0.62, 1.70, -0.05], [HOOK[0], HOOK[1] + 0.030, HOOK[2] + 0.02], 0.018, 0.018, C.grey, { c: 0.003, m: 'metal' }); k.strut([-0.62, 1.52, -0.05], [-0.56, 1.72, 0.08], 0.012, 0.012, C.grey, { c: 0.002, m: 'metal' }); k.ring(0.012, 0.0032, HOOK[0], HOOK[1] + 0.012, HOOK[2], C.gold, { seg: 12, m: 'metal' });
});
const knob = (r) => build((k) => { k.cyl(r * 1.24, 0.012, 0, 0.004, 0, C.black, { seg: 22, c: 0.003, m: 'rubber' }); k.ring(r * 1.13, 0.0045, 0, 0.011, 0, C.gold, { rx: Math.PI / 2, seg: 24, m: 'metal' }); }), cap = (r, hex) => build((k) => { k.cyl(r, 0.034, 0, 0.017, 0, hex, { seg: 22, c: 0.008, r2: r * 0.9, e: 0.22, j: 0 }); });

export function buildBase(W) {
  const { scene, bank, mat, renderer, S, pulse } = W, g = new THREE.Group(); g.position.set(HOME.x, 0.34, HOME.z - 0.80); scene.add(g); const add = (geo, m = mat, p = g) => { const o = new THREE.Mesh(geo, m); p.add(o); return o; };
  const fr = add(frame()), face = screen(1100, 700, FW, FH); face.mesh.position.set(0, FACE.y, 0).add(new V3(0, 0, 0.001)); face.mesh.rotation.x = FACE.rx; g.add(face.mesh); face.mesh.material.color.setScalar(0.96); const lip = new THREE.Group(); lip.position.set(0, LIP.y, LIP.z); lip.rotation.x = LIP.rx + Math.PI / 2; g.add(lip);
  const btn = [['#3d86a8', 0.045], [C.coral, 0.060], ['#3d86a8', 0.045]].map(([hex, r], i) => { const o = new THREE.Group(); o.position.set((i - 1) * 0.3008, 0.004, 0); lip.add(o); add(knob(r), mat, o); bank.add('btn' + i, cap(r, hex), 1, mat); const m = new THREE.Object3D(); o.add(m); return { o, m, r, press: 0, on: false, down: false, hover: 0 }; });
  /* 隊長のせりふは、声と小さな吹き出しで */
  const bub = screen(800, 260, 0.42, 0.1365, { transparent: true }); bub.mesh.position.set(-0.47, 1.80, 0.30); bub.mesh.renderOrder = 12; bub.mesh.visible = false; g.add(bub.mesh); let bubT = 0, bubA = 0, tail = 0.66;
  const say = (id, rush) => { if (!rush && speaking()) return false; speak(id); S.lastSay = id; bub.draw((c, w0, h0) => { c.clearRect(0, 0, w0, h0); c.fillStyle = 'rgba(253,248,232,.97)'; c.strokeStyle = '#e8592f'; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath(); c.roundRect(10, 10, w0 - 20, h0 - 64, 34); c.fill(); c.stroke(); c.beginPath(); c.moveTo(w0 * (tail - 0.07), h0 - 60); c.lineTo(w0 * tail, h0 - 8); c.lineTo(w0 * (tail + 0.05), h0 - 60); c.fill(); c.beginPath(); c.moveTo(w0 * (tail - 0.07), h0 - 54); c.lineTo(w0 * tail, h0 - 8); c.lineTo(w0 * (tail + 0.05), h0 - 54); c.stroke(); wrap(c, LINES[id], w0 / 2, (h0 - 54) / 2 + 6, w0 - 76, h0 - 100, '#22303a', 62); }); bubT = 1.7 + LINES[id].length * 0.085; bubA = 0; return true; };
  const pet = buildChick(W, g, mat, HOOK, 1.7, say);
  fr.updateMatrixWorld(true); const I = new THREE.Matrix4(); bakeAO(renderer, [[fr.geometry, I]], { dirs: 40, min: 0.3, eps: 0.004 }); cast(g);
  bank.add('ray', build((k) => k.box(0.0042, 0.0042, 1, 0, 0, -0.5, '#ffffff', { c: 0, j: 0 })), 2, glowMat()); bank.add('rayDot', build((k) => k.ball(0.011, 0, 0, 0, '#ffffff', { d: 1, j: 0 })), 2, glowMat());

  let minis = [], mini = '', labels = [], t = 0, lift = 0, up = 0, hoverWas = [-1, -1]; const v = new V3(), w = new V3(), inv = new THREE.Matrix4(), O = new THREE.Object3D(), rays = [null, null];
  /* 光が台のどこに当たっているか。戻り値は {col, p} */
  function look(o, d) { inv.copy(face.mesh.matrixWorld).invert(); v.copy(o).applyMatrix4(inv); w.copy(d).transformDirection(inv); if (w.z > -0.02) return null; const k = -v.z / w.z; if (k < 0 || k > 6) return null; const x = v.x + w.x * k, y = v.y + w.y * k; if (Math.abs(x) > 0.55 || y > 0.37 || y < -0.62) return null; return { col: y < -0.16 ? (x < -0.155 ? 0 : x > 0.155 ? 2 : 1) : -1, p: o.clone().addScaledVector(d, k) }; }
  const api = {
    g, btn, face, look,
    show(kind) {
      const L = kind === 'menu' ? ['<まえ', S.locked ? '' : '出撃', '>つぎ'] : S.next ? ['もう一度', 'つぎの出撃', 'ステージ選び'] : ['', 'もう一度', 'ステージ選び']; labels = L; face.draw((kind === 'menu' ? drawMenu : drawResult)(S, L)); g.visible = true;
      const f = kind === 'menu' && S.locked ? '' : S.stage.foe; if (f !== mini) { mini = f; minis = (f === 'all' ? ['crab', 'dosun', 'bird'] : f ? [f] : []).map((type) => ({ type, n: rig(type) })); }
    },
    hide() { g.visible = false; bubT = 0; pet.reset(); }, get labels() { return labels; },
    /* ゴーグルなしの画面では、少しはなして全体が見えるようにする */
    far(on) { up = on ? 0.13 : 0; bub.mesh.position.x = on ? -0.265 : -0.47; tail = on ? 0.22 : 0.66; g.position.z = HOME.z + (on ? 0.27 : -0.80); g.updateMatrixWorld(true); }, height(y) { lift = THREE.MathUtils.clamp((y - 1.55) * 0.85, -0.42, 0.28) + 0.06 + up; g.position.y = 0.34 + lift; g.updateMatrixWorld(true); }, talk(k) { pet.talk(k); }, cheer() { pet.cheer(); }, chick: pet, say,
    /* hands: {on,o,d,trig} 引き金は押した瞬間だけ true ／ tips: 指先 */
    update(dt, hands, tips, eye) {
      t += dt; if (!g.visible) return -1; let hit = -1; btn.forEach((b) => { b.on = false; b.want = 0; });
      hands.forEach((h, i) => { rays[i] = null; if (!h.on) { hoverWas[i] = -1; return; } const r = look(h.o, h.d); rays[i] = { o: h.o, d: h.d, l: r ? r.p.distanceTo(h.o) : 0.55, dot: r?.p, hot: r && r.col >= 0 && labels[r.col] }; const c = r && r.col >= 0 && labels[r.col] ? r.col : -1; if (c >= 0) { btn[c].want = 1; if (h.trig) { hit = c; btn[c].press = 1; } } if (c !== hoverWas[i]) { hoverWas[i] = c; if (c >= 0) pulse(i, 0.2, 12); } });
      btn.forEach((b, i) => { for (const [j, p] of tips.entries()) { if (!p) continue; b.o.worldToLocal(v.copy(p.p)); if (Math.hypot(v.x, v.z) < b.r * 1.35 && v.y < 0.036 && v.y > -0.09 && labels[i]) { b.on = true; if (!b.down) { hit = i; pulse(j, 0.9, 45); } } } b.down = b.on; b.press += ((b.on ? 1 : 0) - b.press) * Math.min(1, dt * (b.on ? 30 : 9)); b.hover += (b.want - b.hover) * Math.min(1, dt * 14); });
      if (hit >= 0) sfx.click(); pet.update(dt, W.touch, eye); bubT -= dt; bubA += dt; bub.mesh.visible = bubT > 0; if (bubT > 0) { bub.mesh.getWorldPosition(v); bub.mesh.rotation.y = Math.atan2(eye.x - v.x, eye.z - v.z); bub.mesh.scale.setScalar(Math.max(0.01, Math.min(1, 0.5 + bubA * 5, bubT * 8))); } return hit;
    },
    draw(b) {
      if (!g.visible) return; pet.draw(b); btn.forEach((q, i) => { q.m.position.y = -q.press * 0.018; q.m.updateWorldMatrix(true, false); b.put('btn' + i, q.m.matrixWorld, 0, labels[i] ? 1 : 0.35, labels[i] ? (i === 1 ? 1 + 0.9 * Math.max(0, Math.sin(t * 3.2)) : 0.8) + q.hover * 2.4 : 0); });
      rays.forEach((r) => { if (!r) return; O.position.copy(r.o); O.scale.set(1, 1, r.l); O.up.set(0, 1, 0); O.lookAt(v.copy(r.o).sub(r.d)); O.updateMatrix(); const c = r.hot ? [1, 0.75, 0.2] : [0.75, 0.72, 0.62]; b.put('ray', O.matrix, ...c); if (r.dot) { O.position.copy(r.dot); O.scale.setScalar(r.hot ? 1.5 : 1); O.updateMatrix(); b.put('rayDot', O.matrix, ...c); } });
      minis.forEach(({ type, n }, i) => { const many = minis.length > 1, H = { crab: 5.2, bird: 6.2, dosun: 17.5, nushi: 27, target: 13 }[type], s = (many ? 0.17 : 0.27) / H, a = t * 0.55 + (many ? i * 2.09 : 0); n.g.position.set(g.position.x + 0.80 + (many ? Math.cos(a) * 0.085 : 0), g.position.y + 0.925 + (type === 'bird' ? 0.10 + Math.sin(t * 2) * 0.008 : 0) + (type === 'nushi' ? -0.012 : 0), g.position.z + 0.02 + (many ? Math.sin(a) * 0.085 : 0)); n.g.scale.setScalar(s); n.g.rotation.y = many ? -a + 1.57 : Math.sin(t * 0.6) * 0.75 - 0.25; if (n.wings) n.wings.forEach(([p, q], j) => { const m = j ? 1 : -1; p.rotation.z = m * Math.sin(t * 7) * 0.4; q.rotation.z = m * Math.sin(t * 7 - 0.9) * 0.45; }); if (n.claws) n.claws.forEach((c, j) => { c.rotation.x = -0.4 + Math.sin(t * 3 + j * 2) * 0.35; }); if (n.jaw && type !== 'bird') n.jaw.rotation.x = 0.12 + Math.max(0, Math.sin(t * 1.4)) * 0.4; if (type === 'crab') n.hat = 0; putRig(b, n); });
    },
  };
  g.visible = false; return api;
}
