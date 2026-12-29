// VRの中で使う、手元のパネルと、巻き尺ふうの数字の札
import * as THREE from 'three';
import { CAT, notes, clamp } from './plan.js';
export const FONT = '"BIZ UDGothic", "Noto Sans CJK JP", sans-serif';
const INK = '#23302f', PAPER = '#f3f4ee', LINE = '#c4c9bf', KEY = '#ffd21f', RED = '#c8322b';
const W = 560, H = 720;
export class Panel {
  constructor(app) {
    this.app = app; this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.x = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.g = new THREE.Group(); this.m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.36), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false })); this.back = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.372, 0.008), new THREE.MeshBasicMaterial({ color: KEY, transparent: true, depthTest: false })); this.back.position.z = -0.005; this.g.add(this.m, this.back);
    this.hi = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#23302f', transparent: true, opacity: 0.16, depthWrite: false })); this.hi.position.z = 0.0012; this.hi.visible = false; this.g.add(this.hi); this.back.renderOrder = 40; this.m.renderOrder = 41; this.hi.renderOrder = 42; this.hi.material.depthTest = false; this.tab = 'add'; this.b = []; this.dirty = true;
  }
  btn(x, y, w, h, t, act, o = {}) {
    const c = this.x; c.fillStyle = o.on ? KEY : o.fill || '#fff'; c.strokeStyle = o.on ? INK : LINE; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill(); c.stroke(); c.fillStyle = o.color || INK; c.font = `700 ${o.size || 28}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(t, x + w / 2, y + (o.sub ? h * 0.36 : h / 2 + 1)); if (o.sub) { c.font = `400 20px ${FONT}`; c.fillText(o.sub, x + w / 2, y + h * 0.72); } if (act) this.b.push({ x, y, w, h, act });
  }
  text(t, x, y, size = 24, color = INK, bold = 0, align = 'left') { const c = this.x; c.font = `${bold ? 700 : 400} ${size}px ${FONT}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(t, x, y, W - 48); }
  draw() {
    if (!this.dirty) return; this.dirty = false; const a = this.app, c = this.x, q = a.sel(); this.b = []; c.fillStyle = PAPER; c.fillRect(0, 0, W, H); if (this.tab === 'edit' && !q) this.tab = 'add';
    [['add', '置く'], ['edit', '直す'], ['plan', '案・表示']].forEach(([k, t], i) => this.btn(20 + i * 176, 18, 168, 60, t, k === 'edit' && !q ? null : 'tab:' + k, { on: this.tab === k, color: k === 'edit' && !q ? '#a3aaa2' : INK }));
    if (this.tab === 'add') Object.entries(CAT).forEach(([k, v], i) => this.btn(20 + (i % 3) * 176, 96 + Math.floor(i / 3) * 101, 168, 92, v.n, 'add:' + k, { sub: `${v.s[0]}×${v.s[1]}×${v.s[2]}` }));
    if (this.tab === 'edit') {
      const n = notes(q, a.items, a.room); this.text(CAT[q.k].n, 24, 116, 36, INK, 1); this.text(n[0] || '単位はcm', W - 24, 116, 22, n.length ? RED : '#5d6863', !!n.length, 'right');
      [['w', '幅'], ['d', '奥行'], ['h', '高さ']].forEach(([k, t], i) => { const y = 150 + i * 98; this.text(t, 24, y + 42, 26, INK, 1); [[-5, 100], [-1, 180], [1, 392], [5, 472]].forEach(([d, x]) => this.btn(x, y, 68, 84, (d > 0 ? '+' : '−') + Math.abs(d), `size:${k}:${d}`, { size: 26 })); this.text(String(q[k]), 320, y + 42, 50, INK, 1, 'center'); });
      this.btn(20, 456, 254, 76, '90°回す', 'rot:90'); this.btn(286, 456, 254, 76, '15°回す', 'rot:15'); this.btn(20, 544, 254, 76, '同じ物を足す', 'dup'); this.btn(286, 544, 254, 76, '片づける', 'del', { color: RED }); this.btn(20, 632, 254, 70, '元にもどす', 'undo'); this.btn(286, 632, 254, 70, '選択をはずす', 'done');
    }
    if (this.tab === 'plan') {
      this.text('配置の案（自動で保存）', 24, 112, 24, INK, 1); ['A', 'B', 'C', '共有'].forEach((t, i) => this.btn(20 + i * 132, 134, 124, 92, t, 'slot:' + i, { on: a.cur === i, sub: `${a.slots[i].length}点` }));
      this.btn(20, 244, 254, 76, '元にもどす', 'undo'); this.btn(286, 244, 254, 76, a.doorWant ? 'ドアを閉める' : 'ドアを開ける', 'door'); this.btn(20, 336, 254, 76, '座った目線', 'sit', { on: a.sit }); this.btn(286, 336, 254, 76, '寸法を出す', 'tape', { on: a.tape });
      this.btn(20, 428, 254, 76, 'まん中へもどる', 'home'); this.btn(286, 428, 254, 76, 'VRを終わる', 'exit');
      ['右手のトリガーで家具をつかんで動かす', 'つかんだまま右スティック左右：90°回す', '左スティック：歩く　右スティック：向き', 'X：パネルを出す／しまう　B：元にもどす'].forEach((t, i) => this.text(t, 24, 546 + i * 42, 23));
    }
    this.tex.needsUpdate = true;
  }
  // 光線が当たったボタンを返す
  hit(o, d) { this.hi.visible = false; if (!this.g.visible) return null; const inv = this.m.matrixWorld.clone().invert(), p = o.clone().applyMatrix4(inv), v = d.clone().transformDirection(inv); if (v.z > -0.02 || p.z < 0) return null; const t = -p.z / v.z, x = (p.x + v.x * t) / 0.28 + 0.5, y = 0.5 - (p.y + v.y * t) / 0.36; if (x < 0 || x > 1 || y < 0 || y > 1) return null; const b = this.b.find((q) => x * W >= q.x && x * W <= q.x + q.w && y * H >= q.y && y * H <= q.y + q.h); if (b) { this.hi.visible = true; this.hi.scale.set((b.w / W) * 0.28, (b.h / H) * 0.36, 1); this.hi.position.set(((b.x + b.w / 2) / W - 0.5) * 0.28, (0.5 - (b.y + b.h / 2) / H) * 0.36, 0.0012); } return { act: b?.act, p: new THREE.Vector3((x - 0.5) * 0.28, (0.5 - y) * 0.36, 0).applyMatrix4(this.m.matrixWorld) }; }
}
// 数字の札。白い巻き尺に黒い数字、せまい所は赤
export class Tag {
  constructor(scene, w = 256) { this.w = w; this.k = 0.034; this.c = document.createElement('canvas'); this.c.width = w; this.c.height = 80; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.m = new THREE.Mesh(new THREE.PlaneGeometry(w / 80, 1), new THREE.MeshBasicMaterial({ map: this.tex, depthTest: false, transparent: true })); this.m.renderOrder = 20; this.m.visible = false; scene.add(this.m); this.key = ''; }
  set(t, red) { const k = t + red; if (k === this.key) return; this.key = k; const c = this.c.getContext('2d'), w = this.w; c.clearRect(0, 0, w, 80); c.fillStyle = red ? RED : '#fff'; c.beginPath(); c.roundRect(2, 2, w - 4, 76, 10); c.fill(); c.lineWidth = 4; c.strokeStyle = red ? '#fff' : INK; c.stroke(); c.fillStyle = red ? '#fff' : INK; c.font = `700 46px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, w / 2, 42, w - 24); this.tex.needsUpdate = true; }
  at(x, y, z, eye, up) { const m = this.m; m.visible = true; m.position.set(x, y, z); const s = up ? m.position.distanceTo(eye) * this.k : clamp(m.position.distanceTo(eye) * 0.034, 0.035, 0.09); m.scale.setScalar(s); if (up) m.quaternion.copy(up); else m.lookAt(eye); }
}
