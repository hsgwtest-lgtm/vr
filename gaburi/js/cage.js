// 観測ケージ：曲がる・折れる柵、計器、レバー、発炎筒の台、つり上げる綱
import * as THREE from 'three';
import { build } from './kit.js';
import { U, solid } from './sea.js';
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, W = 1.05, H = 2.35, YEL = '#d9a21b', YEL2 = '#a87812', STEEL = '#8d979b', DARK = '#23282b';
export const CAGE = { W, H, mid: 1.2 };
function frame(k, wreck) {
  const y1 = wreck ? '#6b5a35' : YEL, y2 = wreck ? '#4c4330' : YEL2, st = wreck ? '#565a50' : STEEL, B = { cut: 14, axis: 1, g: 0.55 }, F = { cut: 14, axis: 2, g: 0.35, seg: 8 };
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod([x * W, -0.04, z * W], [x * W, H, z * W], 0.045, y1, F);
  for (const s of [-1, 1]) for (const [y, r] of [[0, 0.05], [H, 0.05], [0.98, 0.028]]) { k.rod([-W, y, s * W], [W, y, s * W], r, y === 0.98 ? y2 : y1, F); k.rod([s * W, y, -W], [s * W, y, W], r, y === 0.98 ? y2 : y1, F); }
  for (let i = 1; i < 8; i++) { const p = -W + i * W / 4; for (const s of [-1, 1]) { k.rod([p, 0, s * W], [p, H, s * W], 0.0135, st, B); k.rod([s * W, 0, p], [s * W, H, p], 0.0135, st, B); } }
  for (let i = 0; i <= 14; i++) { const p = -W + i * W / 7; k.box(0.012, 0.035, W * 2, p, -0.02, 0, st, { g: 0.4 }); if (i % 2 === 0) k.box(W * 2, 0.018, 0.012, 0, -0.02, p, st, { g: 0.4 }); }      // 下が透けて見える床
  for (let i = 1; i < 6; i++) k.rod([-W + i * W / 3, H, -W], [-W + i * W / 3, H, W], 0.013, st, { g: 0.5, cut: 10, axis: 1 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.rod([x * W, H, z * W], [0, H + 1.15, 0], 0.014, '#3c4246', { g: 0.2 }); k.box(0.13, 0.13, 0.13, x * W, H, z * W, y1); k.box(0.13, 0.10, 0.13, x * W, 0, z * W, y1); }
}
export function buildCage(scene) {
  const group = new THREE.Group(), mat = solid(), geo = build((k) => { frame(k); k.ring(0.09, 0.022, 0, H + 1.22, 0, '#6d777b', { g: 0.6 });
    k.cyl(0.05, 0.08, 0.10, 0, H - 0.09, 0, DARK, { g: 0.4 }); /* 天井の作業灯の傘 */
    k.at(0, 1.0, -0.86, (q) => { q.box(0.98, 0.05, 0.36, 0, -0.03, 0, DARK, { g: 0.3 }); q.box(0.92, 0.10, 0.30, 0, -0.09, 0, '#3a4448'); for (const x of [-0.45, 0.45]) q.box(0.05, 0.10, 0.34, x, 0, 0, YEL); for (const x of [-0.44, 0.44]) for (const z of [-0.14, 0.14]) q.cyl(0.011, 0.011, 0.012, x, 0.002, z, '#aab3b5', { g: 0.8, seg: 6 }); }, 0.42);
    k.at(-0.93, 0.90, -0.30, (q) => { q.box(0.09, 0.035, 0.50, 0, 0, 0, DARK); q.box(0.09, 0.035, 0.50, 0, -0.13, 0, DARK); for (let i = 0; i < 4; i++) q.ring(0.027, 0.006, 0, 0.018, -0.18 + i * 0.12, YEL, { rx: Math.PI / 2, seg: 12 }); });
  }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; group.add(mesh); scene.add(group);
  const P = geo.attributes.position, rest = P.array.slice(), axis = geo.userData.axis;
  const wreck = new THREE.Mesh(build((k) => frame(k, true)), mat); const wr = wreck.geometry; scene.add(wreck); wreck.position.set(-4.4, -63.4, -6.2); wreck.rotation.set(0.5, 0.7, 0.42);
  /* p の近くの棒を、d の向きへへこませる。snap: 折る */
  function bend(g, p, d, k, snap) {
    const A = g.attributes.position, a = A.array, ax = g.userData.axis; for (let i = 0; i < A.count; i++) { const kind = ax[i * 4 + 3]; if (!kind) continue; const x = ax[i * 4], y = ax[i * 4 + 1], z = ax[i * 4 + 2], r = Math.hypot(x - p.x, y - p.y, z - p.z), f = Math.exp(-r * r / 0.55) * k * (kind === 2 ? 0.45 : 1), dx = d.x * f, dy = d.y * f, dz = d.z * f; let n = [x + dx, y + dy, z + dz]; if (g === geo) { const q = Math.max(Math.abs(n[0]), Math.abs(n[2])); if (Math.max(Math.abs(x), Math.abs(z)) > 0.9 && q < 0.70 && y > 0.1 && y < 2.2) { const s = 0.70 / q; n[0] *= s; n[2] *= s; } }
      let w = 1; if (snap && kind === 1 && Math.abs(y - p.y) < 0.52 && Math.hypot(x - p.x, z - p.z) < 0.62) { const up = y > p.y; w = 0; n[1] = p.y + (up ? 0.52 : -0.52); n[0] += d.x * 0.10; n[2] += d.z * 0.10; }
      for (let j = 0; j < 3; j++) { const off = a[i * 3 + j] - ax[i * 4 + j]; a[i * 3 + j] = n[j] + off * w; ax[i * 4 + j] = n[j]; } } A.needsUpdate = true;
  }
  const axis0 = axis.slice(); for (let i = 0; i < 9; i++) bend(wr, new V3(Math.sin(i * 2.1) * W, 0.5 + (i % 4) * 0.5, Math.cos(i * 2.7) * W), new V3(-Math.sin(i * 2.1), -0.2, -Math.cos(i * 2.7)), 0.55, i % 3 === 0);
  /* 綱と作業灯 */
  const rope = new THREE.Mesh(build((k) => k.cyl(0.018, 0.018, 1, 0, 0.5, 0, '#4a4f50', { seg: 6, open: true })), mat); rope.frustumCulled = false; scene.add(rope);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false })); bulb.position.set(0, H - 0.155, 0); group.add(bulb);
  /* 計器の画面 */
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 256; const g2 = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const panel = new THREE.Group(); panel.position.set(0, 1.0, -0.86); panel.rotation.x = 0.42; group.add(panel); const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.264), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.rotation.x = -Math.PI / 2; screen.position.set(-0.10, 0.001, 0); panel.add(screen);
  /* レバー */
  const lever = new THREE.Group(); lever.position.set(0.345, 0.0, 0.0); panel.add(lever); lever.add(new THREE.Mesh(build((k) => { k.rod([0, 0, 0], [0, 0.20, 0], 0.011, '#c9d0d2', { g: 0.9, seg: 8 }); k.cyl(0.024, 0.024, 0.085, 0, 0.215, 0, '#d2301c', { rz: Math.PI / 2, g: 0.6, seg: 14 }); }), mat)); panel.add(new THREE.Mesh(build((k) => { k.box(0.10, 0.03, 0.25, 0.345, 0.005, 0, YEL); k.box(0.022, 0.034, 0.21, 0.345, 0.006, 0, '#0a0b0c'); }), mat));
  const knobGlow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); knobGlow.position.y = 0.215; lever.add(knobGlow);
  const C = { group, mesh, wreck, panel, lever, lamp: 1, lampTo: 1, power: 1, y: 0.9, vy: 0, on: false, angle: -0.62, swing: new V3(), sv: new V3(), jolt: 0, want: 0, center: new V3(0, 2.1, 0), dents: 0, onLever: null };
  C.reset = () => { P.array.set(rest); axis.set(axis0); P.needsUpdate = true; C.dents = 0; C.swing.set(0, 0, 0); C.sv.set(0, 0, 0); };
  C.dent = (from, k, snap) => { const d = from.clone().setY(from.y * 0.6).normalize(), m = Math.max(Math.abs(d.x), Math.abs(d.z)), p = Math.abs(d.y) > 0.75 ? new V3(0, d.y < 0 ? 0 : H, 0) : new V3(d.x / m * W, 1.2 + (Math.random() - 0.5) * 0.5, d.z / m * W); bend(geo, p, d.multiplyScalar(-1), k, snap); C.dents++; };
  C.hit = (d, k) => { C.sv.addScaledVector(d, k); C.jolt = Math.min(1, C.jolt + k * 0.5); };
  C.knob = (o) => knobGlow.getWorldPosition(o); C.pop = () => { C.on = false; };
  C.grab = (p) => { panel.worldToLocal(p); C.angle = clamp(Math.atan2(p.z, Math.max(0.03, p.y)), -0.62, 0.62); if (!C.on && C.angle > 0.42) { C.on = true; C.onLever?.(); } };
  C.pull = () => { C.auto = 0.5; };
  let drawT = 0; const blip = { x: 0, y: 0, k: 0, h: 0 };
  C.update = (dt, t, S, beast, grabbed) => {
    C.sv.addScaledVector(C.swing, -dt * 9).multiplyScalar(Math.exp(-dt * 1.5)); C.swing.addScaledVector(C.sv, dt); C.swing.clampLength(0, 0.42); C.jolt = Math.max(0, C.jolt - dt * 1.6); const idle = Math.sin(t * 0.7) * 0.006, j = C.jolt * 0.012;
    group.position.set(C.swing.x * 0.22 + Math.sin(t * 61) * j, C.y + Math.sin(t * 53) * j, C.swing.z * 0.22 + Math.cos(t * 57) * j); group.rotation.set(C.swing.z * 0.16 + idle, 0, -C.swing.x * 0.16 + Math.sin(t * 0.53) * 0.006); C.center.set(0, C.y + CAGE.mid, 0); rope.position.set(group.position.x, C.y + H + 1.2, group.position.z); rope.scale.y = Math.max(0.5, 7.6 - rope.position.y);
    if (C.auto > 0) { C.auto -= dt; C.angle = Math.min(0.62, C.angle + dt * 3.2); if (!C.on && C.angle > 0.42) { C.on = true; C.onLever?.(); } } else if (!grabbed) C.angle += ((C.on ? 0.62 : -0.62) - C.angle) * Math.min(1, dt * 7); lever.rotation.x = C.angle; knobGlow.material.opacity = S.leverHint ? 0.35 + 0.3 * Math.sin(t * 7) : 0;
    C.power += clamp(C.lampTo - C.power, -dt * 6, dt * 2.5); const fl = C.power > 0.02 && (C.jolt > 0.25 || (C.power < 0.95 && C.lampTo > 0)) && Math.sin(t * 47) + Math.sin(t * 31) > 0.6 ? 0.25 : 1; C.lamp = C.power * fl; bulb.material.color.setRGB(1 * C.lamp + 0.03, 0.80 * C.lamp + 0.03, 0.5 * C.lamp + 0.03); U.uRoomP.value.set(0, H - 0.2, 0).applyMatrix4(group.matrixWorld); const a = S.alarm ? 0.5 + 0.5 * Math.sin(t * 9) : 0; U.uRoomC.value.set(0.95 * C.lamp + a * 0.7, 0.72 * C.lamp + a * 0.03, 0.42 * C.lamp + a * 0.02); screen.material.color.setScalar(clamp(0.12 + C.lamp, 0, 1));
    drawT -= dt; if (drawT <= 0) { drawT = 0.11; draw(t, S, beast); }
  };
  const F = '"Gaburi UD", sans-serif', num = '"Dela Gothic One", "Gaburi UD", sans-serif';
  function draw(t, S, b) {
    const x = g2; x.fillStyle = '#06110f'; x.fillRect(0, 0, 640, 256); const off = C.power < 0.3; if (off) { x.fillStyle = Math.sin(t * 8) > 0 ? '#ff5a36' : '#4a1a10'; x.font = `44px ${num}`; x.textAlign = 'center'; x.fillText('停電　レバーで再起動', 320, 144); tex.needsUpdate = true; return; }
    x.textAlign = 'left'; x.fillStyle = '#8fd6bb'; x.font = `24px ${F}`; x.fillText('深さ', 18, 40); x.font = `64px ${num}`; x.fillStyle = '#e8fff4'; x.fillText(String(Math.max(0, Math.round(-C.y))), 14, 108); const mx = x.measureText(String(Math.max(0, Math.round(-C.y)))).width; x.font = `30px ${F}`; x.fillText('m', 22 + mx, 108); x.fillStyle = '#8fd6bb'; x.font = `24px ${F}`; x.fillText('ウインチ', 18, 172); x.font = `34px ${num}`; x.fillStyle = C.on ? '#6dffb0' : '#ff6a3c'; x.fillText(C.on ? '上昇中' : '停止', 16, 218);
    x.save(); x.translate(320, 128); x.strokeStyle = '#1f5f4c'; x.lineWidth = 2; for (const r of [36, 76, 114]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(-114, 0); x.lineTo(114, 0); x.moveTo(0, -114); x.lineTo(0, 114); x.stroke(); const w = t * 2.4 % 6.283; x.strokeStyle = '#57e0a5'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.sin(w) * 114, -Math.cos(w) * 114); x.stroke(); x.fillStyle = '#e8fff4'; x.fillRect(-5, -5, 10, 10);
    if (b?.visible && S.sonar) { const d = b.pos.clone().sub(C.center), h = Math.hypot(d.x, d.z), r = Math.min(110, h * 2.1), k = r / Math.max(0.01, h); blip.x = d.x * k; blip.y = d.z * k; blip.h = d.y; blip.k = 1; for (let i = 6; i >= 0; i--) { const q = b.S[i * 3].clone().sub(C.center), a2 = Math.hypot(q.x, q.z), r2 = Math.min(112, a2 * 2.1) / Math.max(0.01, a2); x.fillStyle = i ? '#c24a26' : '#ff5a36'; x.beginPath(); x.arc(q.x * r2, q.z * r2, i ? 5 : 10, 0, 7); x.fill(); } if (Math.abs(d.y) > 6) { x.fillStyle = '#ffd05a'; x.font = `28px ${num}`; x.textAlign = 'center'; x.fillText(d.y < 0 ? '▼下' : '▲上', clamp(blip.x, -70, 70), clamp(blip.y - 18, -84, 100)); } } x.restore();
    x.textAlign = 'left'; x.fillStyle = '#8fd6bb'; x.font = `24px ${F}`; x.fillText('ケージの強さ', 462, 40); for (let i = 0; i < S.hpMax; i++) { x.fillStyle = i < S.hp ? (S.hp <= 2 ? '#ff5a36' : '#6dffb0') : '#17352c'; x.fillRect(464 + i * (156 / S.hpMax), 56, 156 / S.hpMax - 6, 46); } x.fillStyle = '#8fd6bb'; x.fillText('発炎筒', 462, 172); for (let i = 0; i < 4; i++) { x.fillStyle = i < S.flares ? '#ff7a4a' : '#17352c'; x.fillRect(464 + i * 26, 188, 18, 40); } tex.needsUpdate = true;
  }
  return C;
}
/* 船とクレーン、海の底 */
export function buildPlace(scene) {
  const mat = solid(), boat = new THREE.Mesh(build((k) => {
    const hull = new THREE.CylinderGeometry(2.6, 1.5, 2.6, 10, 1).scale(1, 1, 3.1); k.add(hull, '#b8412a', k.mat(0, 0.1, 0, {}), { g: 0.3 }); const rim = new THREE.CylinderGeometry(2.72, 2.62, 0.5, 10, 1).scale(1, 1, 3.1); k.add(rim, '#efe6d2', k.mat(0, 1.55, 0, {}), { g: 0.3 }); k.box(2.6, 2.0, 3.2, 0.2, 2.8, 3.2, '#efe6d2'); k.box(2.9, 0.18, 3.5, 0.2, 3.9, 3.2, '#b8412a'); k.box(2.64, 0.6, 2.4, 0.2, 3.1, 3.2, '#16323e', { g: 0.9 }); k.box(2.0, 0.6, 3.24, 0.2, 3.1, 3.2, '#16323e', { g: 0.9 });
    k.box(0.9, 1.1, 0.9, -1.2, 2.1, -1.0, '#d9a21b'); k.rod([-1.2, 2.4, -1.0], [-5.6, 7.7, 0], 0.16, '#d9a21b', { cap: 1, r2: 0.10, seg: 8 }); k.rod([-1.2, 4.6, -1.0], [-5.6, 7.75, 0], 0.025, '#33393c'); k.rod([-1.2, 2.4, -1.0], [-1.2, 4.6, -1.0], 0.08, '#d9a21b'); k.cyl(0.20, 0.20, 0.12, -5.6, 7.65, 0, '#33393c', { rx: Math.PI / 2 }); for (const s of [-1, 1]) for (let i = -3; i <= 3; i++) k.rod([s * (2.55 - Math.abs(i) * 0.16), 1.75, i * 1.9], [s * (2.55 - Math.abs(i) * 0.16), 2.5, i * 1.9], 0.025, '#efe6d2'); k.cyl(0.05, 0.05, 2.2, 0.2, 5, 4.2, '#efe6d2'); k.ball(0.12, 0.2, 6.1, 4.2, '#ff5a36', { e: 1 });
  }), mat); boat.position.set(5.6, 0, 0); scene.add(boat);
  const h = (x, z) => Math.sin(x * 0.21) * 0.7 + Math.cos(z * 0.17 + x * 0.1) * 0.8 + Math.sin(x * 0.9 + z * 0.7) * 0.16, g = new THREE.PlaneGeometry(130, 130, 52, 52).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); g.computeVertexNormals(); const n = p.count, tint = new Uint8Array(n * 4), aux = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const v = 0.8 + Math.random() * 0.3; tint.set([150 * v, 142 * v, 118 * v, 255], i * 4); aux.set([10, 255, 0, 0], i * 4); } g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(aux, 4, true));
  const floor = new THREE.Mesh(g, mat); floor.position.y = -64.5; scene.add(floor); let s = 3; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const bed = new THREE.Mesh(build((k) => {
    for (let i = 0; i < 46; i++) { const a = R() * 6.283, d = 5 + R() * 34, x = Math.cos(a) * d, z = Math.sin(a) * d, r = 0.4 + R() * R() * 3.4; k.add(new THREE.IcosahedronGeometry(1, 1), ['#4d5350', '#5b5a4c', '#3e4648'][i % 3], k.mat(x, h(x, z), z, { ry: R() * 6, rx: R(), s: [r, r * (0.5 + R() * 0.5), r * (0.7 + R() * 0.5)] }), { g: 0.05, j: 0.25 }); }
    /* 前に食べられた大きな生き物の骨 */
    k.at(5.2, 0.2, -7.5, (q) => { for (let i = 0; i < 11; i++) { const w = 1.5 * Math.sin((i + 2) / 14 * Math.PI) + 0.3; for (const e of [-1, 1]) q.ring(w, 0.07 - i * 0.002, 0, 0.1, i * 0.72, '#b9b39a', { arc: 1.9, ry: 0, rz: e > 0 ? -0.25 : Math.PI - 1.65, tube: 5, seg: 10 }); q.ball(0.19, 0, w + 0.05, i * 0.72, '#aaa48c', { seg: 7, rows: 5 }); } }, 0.05, 0.7, 0.18);
  }), mat); bed.position.y = -64.5; scene.add(bed);
  return { boat, floor, bed, update(y) { boat.visible = y > -34; floor.visible = bed.visible = y < -24; } };
}
