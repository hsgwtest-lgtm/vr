// スマホ・PC版：画面のタップやドラッグを、1つの「手」として働かせる
import * as THREE from 'three';
import { BELT, SOLIDS, EYES, CURTAIN, HALL, STAND, BOARD, CABINET, CART } from './layout.js';
import { canStand } from './hands.js';

const V = () => new THREE.Vector3(), clamp = THREE.MathUtils.clamp;
export class Flat {
  constructor(app) {
    this.a = app; this.yaw = 0; this.pitch = -0.16; this.x = -1.25; this.z = 1.15; this.keys = {}; this.go = null; this.zoom = 1; this.base = 62; this.pts = new Map(); this.h = app.hands.list[1]; this.ray = new THREE.Raycaster(); this.v = V(); const el = this.el = app.renderer.domElement;
    el.addEventListener('pointerdown', (e) => this.down(e)); el.addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => this.up(e)); el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (this.h.hold) this.h.fq = (this.h.fq || 0) + Math.sign(e.deltaY) * 0.26; else this.walk(-Math.sign(e.deltaY) * 0.3, 0); }, { passive: false }); addEventListener('keydown', (e) => { if (!e.target.closest?.('input,textarea')) this.keys[e.code] = 1; }); addEventListener('keyup', (e) => { this.keys[e.code] = 0; }); addEventListener('blur', () => { this.keys = {}; });
  }
  get on() { return !this.a.xr(); }
  aim(e) { const r = this.el.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.a.camera); const h = this.h; h.org.copy(this.ray.ray.origin); h.dir.copy(this.ray.ray.direction); h.quat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), h.dir); }
  /* 光や幕にさわる：指した先に手を伸ばす */
  touchAt() {
    const o = this.h.org, d = this.h.dir; let best = null, s = 9; for (const n in EYES) { const [x, y] = EYES[n]; for (let k = 0; k <= 8; k++) { const q = this.v.set(x, BELT.top + y, BELT.z - 0.14 + k * 0.035), t = q.sub(o).dot(d); if (t < 0.2 || t > 5) continue; const c = V().copy(o).addScaledVector(d, t), off = Math.hypot(c.x - x, c.y - BELT.top - y); if (off < 0.035 + t * 0.008 && off < s && Math.abs(c.z - BELT.z) < 0.2) { s = off; best = V().set(x, BELT.top + y, c.z); } } } if (best) return best;
    if (d.z < -0.05) { const t = (CURTAIN.z - o.z) / d.z, c = V().copy(o).addScaledVector(d, t); if (t > 0 && t < 5 && c.x > CURTAIN.x0 && c.x < CURTAIN.x1 && c.y > CURTAIN.y0 - 0.03 && c.y < 1.92) return c.addScaledVector(d, 0.1); } return null;
  }
  /* 指した先の、物の上の面 */
  surface() {
    const r = this.ray.ray, p = V(); let best = null, s = 6; const b = new THREE.Box3(); for (const [x, y, z, w, h, d, ry] of SOLIDS) { if (ry) continue; b.min.set(x - w / 2, y - h / 2, z - d / 2); b.max.set(x + w / 2, y + h / 2, z + d / 2); if (r.intersectBox(b, p)) { const t = p.distanceTo(r.origin); if (t < s) { s = t; best = V().copy(p); best.top = p.y > b.max.y - 0.004; best.max = b.max.y; } } }
    if (r.direction.y < -0.02) { const t = -r.origin.y / r.direction.y; if (t < s) { best = V().copy(r.origin).addScaledVector(r.direction, t); best.top = true; best.ground = true; best.max = 0; } } return best;
  }
  down(e) {
    if (!this.on) return; this.pts.set(e.pointerId, [e.clientX, e.clientY]); if (this.pts.size === 2 && this.mode !== 'hand' && this.mode !== 'touch') { this.mode = 'pinch'; this.h.down = false; this.h.touch = null; this.z0 = this.zoom; this.d0 = this.span(); return; } if (this.id != null) return; this.id = e.pointerId; try { this.el.setPointerCapture(e.pointerId); } catch (_) { /* 合成イベント */ } this.a.wake(); this.aim(e); this.px = e.clientX; this.py = e.clientY; this.moved = 0; const h = this.h; h.flat = true; h.on = true; h.touch = null; h.show = false; this.mode = 'look';
    this.a.hands.screens(h); const t = this.a.hands.find(h), b = this.a.hands.rayBtn(h); if (h.uiHit) { this.mode = 'tap'; h.down = h.uiHit.k >= 0; this.short = 1; return; } if (b || t) { this.mode = 'hand'; h.down = true; h.fq = 0; if (!b && t.kind === 'block') { h.hover = t; this.a.tell(this.a.boardV.ask(h)); } return; } const c = this.touchAt(); if (c) { this.mode = 'touch'; h.touch = c; }
  }
  /* 2本指で、寄る・引く */
  span() { const [a, b] = [...this.pts.values()]; return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); }
  move(e) { if (this.pts.has(e.pointerId)) this.pts.set(e.pointerId, [e.clientX, e.clientY]); if (this.mode === 'pinch') { if (this.pts.size > 1) this.zoom = clamp(this.z0 * this.d0 / this.span(), 0.35, 1.15); return; } if (e.pointerId !== this.id) return; const dx = e.clientX - this.px, dy = e.clientY - this.py; this.px = e.clientX; this.py = e.clientY; this.moved += Math.abs(dx) + Math.abs(dy); this.aim(e); if (this.mode === 'look' || (this.mode === 'tap' && this.moved > 14)) { this.mode = 'look'; this.h.down = false; const k = 0.0042 * (this.a.camera.fov / 62); this.yaw += dx * k; this.pitch = clamp(this.pitch + dy * k, -1.25, 1.1); this.go = this.go && { ...this.go, yaw: null }; } else if (this.mode === 'touch') { const c = this.touchAt(); if (c) this.h.touch = c; } }
  up(e) { this.pts.delete(e.pointerId); if (this.mode === 'pinch') { if (!this.pts.size) { this.mode = null; this.id = null; this.h.gone = 1; } return; } if (e.pointerId !== this.id) return; this.id = null; const h = this.h; if (this.mode === 'look' && this.moved < 9 && e.type === 'pointerup' && !this.a.tell(this.a.boardV.ask(h))) { const s = this.surface(); if (s && s.ground && canStand(s.x, s.z)) this.go = { x: s.x, z: s.z }; } if (this.mode === 'tap' && this.moved < 9 && h.uiHit?.o === this.a.pageUI && h.uiHit.k < 0) this.a.tell(this.a.boardV.ask(h)); h.down = false; h.touch = null; h.gone = 1; this.mode = null; }
  /* 指定の場所へ。look があれば、そちらを向く */
  to(x, z, yaw, look) { this.zoom = 1; this.go = { x, z, yaw, pitch: -0.16 }; if (look) { const dx = look.x - x, dz = look.z - z; this.go.yaw = Math.atan2(-dx, -dz); this.go.pitch = clamp(Math.atan2(look.y - 1.5, Math.hypot(dx, dz)) + 0.06, -0.75, 0.2); } }
  /* 縦持ちのスマホで、画面の上のボタンに隠れる割合 */
  cover() { const b = document.getElementById('tools'), v = this.el.getBoundingClientRect(), r = b.getBoundingClientRect(); return v.height && getComputedStyle(b).position === 'fixed' && r.width > v.width * 0.6 ? clamp((r.bottom + 6 - v.top) / v.height, 0, 0.45) : 0; }
  /* 幅2hw・高さ2hhの物が、ちょうど収まる所まで下がる。ボタンに隠れる分だけ、下に見せる */
  fit(x, y, z, hw, hh, yaw) { const t = Math.tan(this.base * Math.PI / 360), i = this.cover(), d = clamp(Math.max(hh / (t * (1 - i)), hw / (t * this.a.camera.aspect)), 0.9, 3.6); this.zoom = 1; this.go = { x: x + Math.sin(yaw) * d, z: z + Math.cos(yaw) * d, yaw, pitch: Math.atan2(y - 1.52, d) + Math.atan(i * t) }; }
  /* 学習の1歩で見る所へ */
  show(u) { const s = STAND[u.at || 'line']; if (u.at === 'board') this.fit(BOARD.x, 1.37, BOARD.z - 0.07, 1.24, 0.74, BOARD.ry); else if (u.at === 'cabinet') this.fit(CABINET.x, 1.1, CABINET.z, 0.7, 1.0, CABINET.ry); else if (u.at === 'cart') this.to(-2.6, 0.72, 0, V().set(CART.x + 0.32, 0.86, -0.86)); else this.to(s[0] + Math.sin(s[2]) * 0.55, s[1] + Math.cos(s[2]) * 0.55, s[2], this.a.fx.look[u.look]); }
  walk(f, s) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw), x = this.x - n * f + c * s, z = this.z - c * f - n * s; if (canStand(x, z)) { this.x = x; this.z = z; } else if (canStand(x, this.z)) this.x = x; else if (canStand(this.x, z)) this.z = z; this.go = null; }
  update(dt) {
    const K = this.keys, f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), s = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0); if (f || s) this.walk(f * dt * 1.8, s * dt * 1.8); if (K.ArrowLeft) this.yaw += dt * 1.5; if (K.ArrowRight) this.yaw -= dt * 1.5;
    if (this.go) { const g = this.go, e = 1 - Math.exp(-dt * 5); this.x += (g.x - this.x) * e; this.z += (g.z - this.z) * e; if (g.yaw != null) { const d = Math.atan2(Math.sin(g.yaw - this.yaw), Math.cos(g.yaw - this.yaw)); this.yaw += d * e; this.pitch += (g.pitch - this.pitch) * e; } if (Math.hypot(g.x - this.x, g.z - this.z) < 0.01) this.go = null; }
    const c = this.a.camera, fv = Math.atan(Math.tan(this.base * Math.PI / 360) * this.zoom) * 360 / Math.PI; if (Math.abs(fv - c.fov) > 0.01) { c.fov += (fv - c.fov) * (this.mode === 'pinch' ? 1 : 1 - Math.exp(-dt * 9)); c.updateProjectionMatrix(); } c.position.set(this.x, 1.52, this.z); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); const h = this.h; if (!h.flat) return; if (this.short && this.id == null) this.short = 0; if (h.gone && !h.hold) { h.gone = 0; h.on = false; h.flat = true; h.show = false; return; }
    if (h.on) {
      if (h.hold && (h.hold.kind === 'part' || h.hold.kind === 'block')) { if (h.hold.kind === 'block') { const B = this.a.boardV.g, n = V().set(0, 0, 1).applyQuaternion(B.quaternion), o = B.localToWorld(V().set(0, 1.4, 0.12)), t = o.sub(h.org).dot(n) / h.dir.dot(n); h.at = V().copy(h.org).addScaledVector(h.dir, clamp(t, 0.4, 4)); } else {
        /* 持ち上げた奥行きのまま動かす。台や箱を指したら、その上へ */
        if (this.held !== h.hold) { this.held = h.hold; this.p0 = V().copy(h.hold.w.p); } const n = V().set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), t = clamp(this.p0.clone().sub(h.org).dot(n) / Math.min(-0.05, h.dir.dot(n)), 0.35, 4), q = this.surface(), s = q ? q.distanceTo(h.org) : 99;
        if (q && (q.top ? s < t + (q.ground ? 0.4 : 1.7) : s < t)) h.at = q.top ? q.setY(q.max + 0.115) : q.addScaledVector(h.dir, -0.12); else h.at = V().copy(h.org).addScaledVector(h.dir, t); h.at.y = Math.max(0.08, h.at.y); h.at.x = clamp(h.at.x, HALL.x0 + 0.3, HALL.x1 - 0.3); } } else { h.at = null; this.held = null; }
      const p = h.touch || (h.hold && h.at) || null; h.show = !!p; if (p) { h.palm.copy(p).addScaledVector(h.dir, h.touch ? -0.09 : -0.12); h.tip.copy(p); h.el.copy(h.palm).addScaledVector(h.dir, -0.35); } else { h.palm.copy(h.org).addScaledVector(h.dir, 0.3); h.tip.copy(h.palm); h.el.copy(h.org); }
    }
  }
}
