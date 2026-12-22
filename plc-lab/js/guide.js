// 案内ロボット（学習モードの先生）と、信号メガネ、手首のメニュー
import * as THREE from 'three';
import { Kit, C, FONT, Screen, rr } from './kit.js';
import { LESSONS } from './lessons.js';

// 立つ所。line・cart・table はベルトの向こう側なので、左はしを回って行く
export const SPOTS = { home: [-1.95, -2.1], line: [-1.9, -2.05], cart: [-2.45, -2.05], table: [-1.45, -2.05], panel: [-0.92, -0.02], cell: [0.2, 0.62], board: [-3.72, -0.8], cabinet: [-4.75, -0.75] };
const back = (z) => z < -1.3, ROUND = [[-3.78, -0.5], [-3.62, -1.95]];
const W = 1024, H = 720, ink = C.ink;
/* 日本語の折り返し：番号や英字を切らず、行のはじめに句読点、終わりに「 を置かない。長い行は、できるだけ「、」「。」で切る */
export function wrap(c, t, max) {
  const out = [], fit = (s) => c.measureText(s).width <= max; for (const row of t.split('\n')) {
    let l = ''; for (const w of row.match(/[A-Za-z0-9.÷]+|./gu) || []) {
      if (fit(l + w) || '、。」）ー！？っゃゅょッャュョ'.includes(w)) { l += w; continue; }
      let k = Math.max(l.lastIndexOf('、'), l.lastIndexOf('。'), l.lastIndexOf('。」') + 1) + 1; if (k < l.length * 0.55) k = '「（'.includes(l[l.length - 1]) ? l.length - 1 : l.length; out.push(l.slice(0, k).trim()); l = (l.slice(k) + w).trimStart();
    } if (l.trim()) out.push(l.trim());
  } return out;
}
const T = (c, t, x, y, s, f, a = 'left', max) => { c.fillStyle = f; c.textBaseline = 'middle'; c.textAlign = a; c.font = `${s}px ${FONT}`; const m = c.measureText(t).width; if (max && m > max) c.font = `${s * max / m}px ${FONT}`; c.fillText(t, x, y); };

export class Guide {
  constructor(scene, mat, shadow, leds) {
    const g = this.g = new THREE.Group(); scene.add(g); this.p = new THREE.Vector3(SPOTS.home[0], 0, SPOTS.home[1]); this.to = this.p.clone(); this.way = []; this.yaw = 0.3; this.spot = 'home'; g.scale.setScalar(1.12); const k = new Kit(), P = { m: 'paint' };
    k.box(0.44, 0.2, 0.5, 0, 0.16, 0, C.white, { ...P, c: 0.05 }); k.box(0.46, 0.07, 0.52, 0, 0.1, 0, C.graph, { c: 0.03 }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.05, 0.05, x * 0.17, 0.05, z * 0.17, C.black, { ax: 'x', m: 'rubber' }); k.box(0.445, 0.012, 0.505, 0, 0.2, 0, C.green, { ...P, c: 0.002 });
    k.cyl(0.05, 0.72, 0, 0.6, -0.08, C.steel, { m: 'metal' }); k.push(0, 1.2, 0, -0.2); k.box(0.72, 0.53, 0.05, 0, 0, -0.03, C.white, { ...P, c: 0.02 }); k.box(0.68, 0.49, 0.004, 0, 0, -0.004, C.dark, { c: 0 }); k.pop();
    k.push(0, 1.52, -0.06, -0.12); k.box(0.34, 0.15, 0.13, 0, 0.04, 0, C.white, { ...P, c: 0.04 }); k.box(0.28, 0.1, 0.01, 0, 0.04, 0.064, C.black, { ...P, c: 0.004 }); k.cyl(0.006, 0.09, 0, 0.155, 0, C.steel, { m: 'metal' }); k.cyl(0.016, 0.03, 0, 0.21, 0, C.orange, { seg: 12 }); k.pop();
    k.cyl(0.11, 0.016, 0.33, 0.86, 0.1, C.white, { ...P, seg: 24 }); k.pipe([[0.03, 0.72, -0.06], [0.16, 0.76, 0.0], [0.3, 0.84, 0.08]], 0.014, C.steel, { m: 'metal' }); const m = k.mesh(mat); g.add(m); shadow.add(m);
    this.eyes = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.016, 0.02, 3, 10), new THREE.MeshBasicMaterial({ color: '#7dffd0', toneMapped: false }), 2); this.eyes.position.set(0, 1.5616, 0.0055); this.eyes.rotation.x = -0.12; g.add(this.eyes); this.o = new THREE.Object3D();
    this.scr = new Screen(0.664, 0.467, W, H, (c) => this.draw(c)); this.scr.m.position.set(0, 1.2, 0); this.scr.m.rotation.x = -0.2; this.scr.m.translateZ(0.0005); g.add(this.scr.m); this.hits = []; this.g0 = null; this.press = -1; this.t = 0; this.blink = 2;
    /* 信号メガネ */
    const q = new Kit(); for (const x of [-1, 1]) { q.ext([[-0.034, 0.012], [-0.028, 0.024], [0.028, 0.024], [0.034, 0.012], [0.026, -0.022], [-0.02, -0.022]], 0.008, x * 0.036, 0, 0, C.orange, { ...P, c: 0.002, holes: [[[-0.026, 0.01], [-0.022, 0.017], [0.022, 0.017], [0.026, 0.01], [0.02, -0.015], [-0.015, -0.015]]] }); q.box(0.052, 0.034, 0.002, x * 0.036, 0.001, 0, '#38d8ff', { c: 0, m: 'chrome' }); q.box(0.005, 0.01, 0.12, x * 0.071, 0.012, -0.06, C.orange, P); } q.box(0.016, 0.006, 0.006, 0, 0.012, 0, C.orange, P); this.spec = q.mesh(mat); scene.add(this.spec); shadow.add(this.spec); this.sHeld = null; this.sp = new THREE.Vector3(0.33, 0.892, 0.14); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion();
  }
  sync(game, dt, eye) {
    this.game = game; this.t += dt; const u = game.ui, k = `${game.ver}|${u.mode}|${u.hint || ''}|${u.state || ''}|${u.cnt || ''}|${this.press}|${Object.keys(game.save.stamp).join()}|${game.save.voice}`; this.scr.want(k);
    const s = u.mode === 'lesson' ? SPOTS[u.at || 'line'] : u.mode === 'home' ? SPOTS.home : u.mode === 'list' ? this.near : null; if (s && (s[0] !== this.sx || s[1] !== this.sz)) { this.sx = s[0]; this.sz = s[1]; this.way = back(s[1]) === back(this.p.z) ? [s] : [...(back(s[1]) ? ROUND : ROUND.slice().reverse()), s]; }
    if (this.way.length) { this.to.set(this.way[0][0], 0, this.way[0][1]); if (this.way.length > 1 && this.to.distanceTo(this.p) < 0.35) this.way.shift(); }
    const d = this.v.copy(this.to).sub(this.p), l = d.length(), sp = Math.min(l, dt * Math.min(2.1, 0.25 + (l + (this.way.length > 1 ? 2 : 0)) * 1.6)); if (l > 0.004) this.p.addScaledVector(d.normalize(), sp); this.moving = l > 0.05; this.still = this.moving ? 0 : (this.still || 0) + dt;
    const y = Math.atan2(eye.x - this.p.x, eye.z - this.p.z); let a = y - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += a * (1 - Math.exp(-dt * 3.2)); this.g.position.copy(this.p); this.g.rotation.y = this.yaw;
    this.blink -= dt; if (this.blink < -0.12) this.blink = 2 + Math.random() * 3; const h = this.blink < 0 ? 0.12 : 1, happy = u.state === 'ok' || u.mode === 'end'; [-1, 1].forEach((x, i) => { this.o.position.set(x * 0.062, 0, 0); this.o.rotation.set(0, 0, happy ? x * 0.9 : 0); this.o.scale.set(1, happy ? 0.75 : h, 0.35); this.o.updateMatrix(); this.eyes.setMatrixAt(i, this.o.matrix); }); this.eyes.instanceMatrix.needsUpdate = true;
    if (!this.sHeld) { this.spec.visible = !game.glass; this.g.updateMatrixWorld(); this.spec.position.copy(this.sp).applyMatrix4(this.g.matrixWorld); this.spec.quaternion.copy(this.g.quaternion); } else this.spec.visible = true;
  }
  draw(c) {
    const g = this.game, u = g.ui, H1 = this.hits = [], but = (id, x, y, w, h, t, o = {}) => { const on = this.press === H1.length; H1.push({ x, y, w, h, id }); c.fillStyle = on ? '#ffe27a' : o.bg || '#ffffff'; rr(c, x, y, w, h, o.r ?? 14); c.fill(); if (o.line) { c.strokeStyle = o.line; c.lineWidth = 4; c.stroke(); } if (t) T(c, t, x + w / 2, y + h / 2 + 2, o.s || 34, on ? ink : o.fg || ink, 'center', w - 20); return on; };
    c.fillStyle = '#eef3ec'; c.fillRect(0, 0, W, H);
    if (u.mode === 'home') {
      but('open', 0, 0, W, H, '', { bg: C.deep, r: 0 }); const go = (y, h, t, s) => { c.fillStyle = '#ffd23d'; rr(c, 122, y, 780, h, 30); c.fill(); T(c, t, W / 2, y + h / 2 + 4, s, ink, 'center', 700); };
      if (g.flat) { T(c, '学習モード', W / 2, 200, 130, '#fff', 'center'); T(c, `PLCとラダーを、体で学ぶ${LESSONS.length}課`, W / 2, 330, 52, '#ffe9a8', 'center'); go(440, 160, 'タップで開く', 60); return; }
      T(c, '操作のしかた', 44, 56, 48, '#ffe9a8'); const R = g.bare ? [['指をつまむ', 'つかむ・選ぶ'], ['床でつまむ', '離すと、そこへ移動'], ['指さき', 'ふれて押す'], ['左の手首', 'さわると、メニュー']] : [['トリガー', 'つかむ・押す・選ぶ'], ['スティック 前', '床をねらい、戻すと移動'], ['スティック 横', '向きを変える'], ['A・X・手首', 'メニュー']];
      R.forEach(([a, b], i) => { const y = 104 + i * 98; c.fillStyle = '#f7f6f0'; rr(c, 40, y, 350, 82, 14); c.fill(); T(c, a, 215, y + 44, 44, ink, 'center', 320); T(c, b, 424, y + 44, 48, '#fff', 'left', 570); }); go(528, 156, '学習モードを開く', 68); return;
    }
    if (u.mode === 'list') {
      c.fillStyle = C.deep; c.fillRect(0, 0, W, 108); T(c, '学習モード', 34, 56, 54, '#fff'); T(c, '番号の順に、むずかしくなります', 326, 58, 30, '#ffe9a8', 'left', 350); const st = Object.keys(g.save.stamp).length; T(c, `${st}／${LESSONS.length}`, W - 190, 58, 44, '#fff', 'right'); but('close', W - 160, 20, 140, 70, 'とじる', { bg: '#cfe0d6', s: 32 });
      const nx = LESSONS.find((L) => !g.save.stamp[L.id]), R = Math.ceil(LESSONS.length / 2), ch = 74; LESSONS.forEach((L, i) => { const x = 24 + Math.floor(i / R) * 494, y = 116 + (i % R) * ch, on = but('L' + L.id, x, y, 482, ch - 7, '', { line: L === nx ? '#d99a00' : '#b9c9bf', bg: L === nx ? '#ffe27a' : '#ffffff', r: 12 }); c.fillStyle = { 基礎: '#1e8a55', 実践: '#1d5fbf', 応用: '#c4441a' }[L.stage]; rr(c, x + 8, y + 8, 60, ch - 23, 10); c.fill(); T(c, String(L.id), x + 38, y + ch / 2 - 2, 36, '#fff', 'center'); T(c, L.title, x + 80, y + 23, 32, ink, 'left', 320); T(c, L.sub, x + 80, y + 51, 23, '#3f534b', 'left', 320); if (L === nx) T(c, 'つぎはここ', x + 470, y + ch / 2 - 2, 25, '#6b4a00', 'right', 130); if (g.save.stamp[L.id]) { c.save(); c.translate(x + 442, y + ch / 2 - 3); c.rotate(-0.15); c.strokeStyle = '#d32a1e'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.stroke(); T(c, '済', 0, 2, 30, '#d32a1e', 'center'); c.restore(); } });
      but('voice', 24, 642, 300, 62, g.save.voice === 0 ? '音声：切' : '音声：入', { bg: '#dbe7df' }); but('glass', 348, 642, 328, 62, g.glass ? '信号メガネ：入' : '信号メガネ：切', { bg: '#dbe7df' }); but('all', 700, 642, 300, 62, '全リセット', { bg: '#2f7be0', fg: '#fff' }); return;
    }
    const L = u.L; c.fillStyle = C.deep; c.fillRect(0, 0, W, 88); T(c, `${L.id}　${L.title}`, 28, 46, 42, '#fff', 'left', 450);
    if (u.mode === 'end') {
      T(c, 'できました！', 512, 170, 76, C.deep, 'center'); c.save(); c.translate(870, 180); c.rotate(-0.2); c.strokeStyle = '#d32a1e'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 64, 0, 7); c.stroke(); T(c, '済', 0, 4, 72, '#d32a1e', 'center'); c.restore(); c.font = `42px ${FONT}`; wrap(c, u.say, W - 90).forEach((t, i) => T(c, t, 45, 292 + i * 60, 42, ink)); const nx = LESSONS.find((q) => q.id === L.id + 1); if (nx) but('L' + nx.id, 45, 590, 540, 96, `次へ：${nx.title}`, { bg: '#1e8a55', fg: '#fff', s: 40 }); but('quit', nx ? 610 : 312, 590, nx ? 370 : 400, 96, '一覧へもどる', { line: '#1e8a55', s: 38 }); return;
    }
    for (let i = 0; i < u.n; i++) { c.fillStyle = i < u.k || (i === u.k && u.state === 'ok') ? '#7dffb4' : i === u.k ? '#ffd23d' : 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(510 + i * 27, 44, 9, 0, 7); c.fill(); } but('skip', W - 292, 14, 130, 60, 'とばす', { bg: '#cfe0d6', s: 30 }); but('quit', W - 148, 14, 130, 60, 'やめる', { bg: '#cfe0d6', s: 30 });
    const ok = u.state === 'ok', hint = ok ? '' : u.hint; let f = 48, A, B = [], y1, hh = 0, hs = 38; for (; f > 34; f -= 2) { c.font = `${f}px ${FONT}`; A = wrap(c, u.say, W - 80); const lh = f * 1.34; y1 = Math.max(hint ? 0 : 330, 118 + A.length * lh + 14); if (hint) { for (hs = 38; hs > 33; hs--) { c.font = `${hs}px ${FONT}`; B = wrap(c, hint, W - 150); if (!B.some((t) => t.length < 4)) break; } hh = B.length * 50 + 20; } if (y1 + hh < 514 && (f <= 42 || !A.some((t) => t.length < 4))) break; } const lh = f * 1.34; A.forEach((t, i) => T(c, t, 40, 118 + (i + 0.5) * lh, f, ink));
    if (hint) { y1 = Math.max(y1, 500 - hh); c.fillStyle = '#ffe3c2'; rr(c, 30, y1, W - 60, hh, 14); c.fill(); T(c, '！', 66, y1 + hh / 2, 44, '#c4441a', 'center'); B.forEach((t, i) => T(c, t, 102, y1 + 36 + i * 50, hs, '#7a2c0c')); }
    c.fillStyle = ok ? '#1e8a55' : '#ffd23d'; rr(c, 24, 524, W - 48, 172, 20); c.fill(); c.font = `48px ${FONT}`; if (ok) { T(c, '✓ できました', W / 2, 612, 72, '#fff', 'center'); return; } const cnt = u.cnt, wd = W - 170 - (cnt ? 200 : 0); let s = 54, D; for (; s > 36; s -= 2) { c.font = `${s}px ${FONT}`; D = wrap(c, u.do, wd); if (D.length < 2 || (s <= 48 && D.length < 3 && D[1].length > 3)) break; } c.strokeStyle = ink; c.lineWidth = 6; c.strokeRect(54, 610 - 28, 56, 56); D.forEach((t, i) => T(c, t, 136, 612 + (i - (D.length - 1) / 2) * (s + 14), s, ink)); if (cnt) T(c, cnt.replace('/', ' / '), W - 56, 612, 62, ink, 'right');
  }
  /* 画面の上の点（0〜1）→ 触れたボタン */
  hit(u, v) { const x = u * W, y = (1 - v) * H; return this.hits.findIndex((h) => x > h.x - 6 && x < h.x + h.w + 6 && y > h.y - 6 && y < h.y + h.h + 6); }
}

/* 手首のメニュー：左手の甲の上に開く小さな板 */
export class Menu {
  constructor(scene) { this.scr = new Screen(0.3, 0.375, 640, 800, (c) => this.draw(c), { side: THREE.DoubleSide }); this.m = this.scr.m; this.m.visible = false; this.m.renderOrder = 20; scene.add(this.m); this.hits = []; this.press = -1; this.page = 'top'; }
  rows() { const g = this.game, o = g.opt; return this.page === 'top' ? [['go', '場所へ移動'], ['glass', g.glass ? '信号メガネ　入' : '信号メガネ　切'], ['rate', { 1: '時間　ふつう', 0.2: '時間　ゆっくり', 0: '時間　停止' }[g.sim.rate] || '時間'], ['voice', g.save.voice === 0 ? '音声　切' : '音声　入'], ['sit', o.sit ? '高さ　座って' : '高さ　立って'], ['reset', '全リセット'], ['exit', 'VRを終わる']] : this.page === 'go' ? [['p:line', 'ラインの前'], ['p:panel', '操作盤'], ['p:cell', 'ロボットの前'], ['p:board', 'ラダー盤'], ['p:cabinet', '制御盤'], ['p:back', '工場を見わたす'], ['top', 'もどる']] : [['do:all', '工場をはじめに戻す'], ['do:rec', '学習の記録も消す'], ['top', 'やめる']]; }
  sync(game) { this.game = game; if (this.m.visible) this.scr.want([this.page, this.press, game.glass, game.sim.rate, game.save.voice, game.opt.sit].join('|')); }
  draw(c) { const R = this.rows(), hh = 88; this.hits = []; c.fillStyle = '#eef3ec'; c.fillRect(0, 0, 640, 800); c.fillStyle = C.deep; c.fillRect(0, 0, 640, 96); T(c, { top: 'メニュー', go: 'どこへ行きますか', reset: '全リセット' }[this.page], 30, 50, 46, '#fff'); let y = 112; if (this.page === 'reset') { c.font = `34px ${FONT}`; wrap(c, 'ワーク・設備・PLC・故障・学習の途中を、すべてはじめの状態に戻します。', 570).forEach((t, i) => T(c, t, 34, 140 + i * 48, 34, ink)); y = 330; } R.forEach(([id, t], i) => { const on = this.press === i; this.hits.push({ x: 24, y, w: 592, h: hh, id }); c.fillStyle = on ? '#ffe27a' : id === 'reset' || id.startsWith('do') ? '#2f7be0' : '#fff'; rr(c, 24, y, 592, hh, 16); c.fill(); c.strokeStyle = '#b9c9bf'; c.lineWidth = 3; c.stroke(); T(c, t, 54, y + hh / 2 + 2, 42, !on && (id === 'reset' || id.startsWith('do')) ? '#fff' : ink); if (id === 'go' || id === 'reset') T(c, '›', 580, y + hh / 2, 56, on || id === 'go' ? ink : '#fff', 'center'); y += hh + 9; }); }
  hit(u, v) { const x = u * 640, y = (1 - v) * 800; return this.hits.findIndex((h) => x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h); }
}

/* 視界の上に浮かぶ「やること」の札。案内ロボットや操作盤が見えていないときだけ出る */
const NW = 1240, NH = 250;
export class Note {
  constructor(scene) { this.scr = new Screen(0.62, 0.125, NW, NH, (c) => this.draw(c), { alpha: true }); const m = this.m = this.scr.m; m.visible = false; m.renderOrder = 30; m.material.depthTest = false; m.material.opacity = 0; scene.add(m); this.yaw = 0; this.o = 0; this.turn = false; this.v = new THREE.Vector3(); }
  /* いま伝えること：[種類, 本文, 補足, それが書いてある画面] */
  say(app) {
    const g = app.game, u = g.ui, st = app.desk.st || {}, G = [app.guide.scr.m, 3.6]; if (u.mode === 'lesson') { const S = u.at === 'board' && g.board.mode === 'build' ? [G, [app.boardV.scr.m, 4.2]] : [G]; return u.state === 'ok' ? ['ok', '✓ できました', '', ...S] : ['do', u.do + (u.cnt ? `　${u.cnt.replace('/', ' / ')}` : ''), u.hint || '', ...S]; } if (u.mode !== 'home') return null;
    const H = [app.desk.hmi.m, 2.4]; if (st.k === 'bad') return ['bad', st.head, st.step ? '操作盤で、黄色の「リセット」を押す' : st.fix, H, [app.desk.andon.m, 7]]; if (st.k === 'idle' && app.desk.num) return ['do', '操作盤で、緑の「起動」を押す', '', H]; return null;
  }
  sync(app, dt) {
    const w = app.menu.m.visible ? null : this.say(app); let show = !!w; if (w) { for (const [m, far] of w.slice(3)) { const d = m.getWorldPosition(this.v).sub(app.head), l = d.length(); if (l < far && d.dot(app.look) / l > 0.8) show = false; } this.w = w; this.scr.want(w.slice(0, 3).join('|')); }
    this.on = show ? (this.on || 0) + dt : 0; const to = this.on > 0.7 ? 1 : 0; this.o += (to - this.o) * (1 - Math.exp(-dt * 9)); const m = this.m; m.visible = this.o > 0.03; m.material.opacity = this.o; if (!m.visible) { this.yaw = app.yaw(); return; }
    let a = app.yaw() - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > 0.42) this.turn = true; if (this.turn) { this.yaw += a * (1 - Math.exp(-dt * 5)); if (Math.abs(a) < 0.04) this.turn = false; } const h = app.head; m.position.set(h.x - Math.sin(this.yaw) * 1.1, h.y + 0.27, h.z - Math.cos(this.yaw) * 1.1); m.lookAt(h);
  }
  draw(c) {
    const [k, t, s] = this.w; c.clearRect(0, 0, NW, NH); const hh = s ? NH - 8 : 160, y0 = NH - hh - 4; c.fillStyle = { do: '#ffd23d', ok: '#1e8a55', bad: '#b3231a' }[k]; rr(c, 4, y0, NW - 8, hh, 26); c.fill(); const f = k === 'do' ? ink : '#fff'; let x = 44; if (k === 'do') { c.strokeStyle = ink; c.lineWidth = 6; c.strokeRect(44, y0 + 52, 54, 54); x = 128; }
    T(c, t, x, y0 + 82, 68, f, 'left', NW - x - 40); if (s) { c.fillStyle = '#fbfaf3'; rr(c, 14, y0 + 148, NW - 28, hh - 158, 18); c.fill(); T(c, s, 44, y0 + 148 + (hh - 158) / 2 + 2, 50, k === 'bad' ? ink : '#8a2f0b', 'left', NW - 88); }
  }
}
