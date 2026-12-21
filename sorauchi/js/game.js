// 進行・当たり判定・得点・表示板
import * as THREE from 'three';
import { FONT } from './fx.js';
import { sfx, setMusic } from './sound.js';

// [秒, 敵, 角度(0=正面), 高さ, 距離]
const WAVES = [
  { name: 'ウェーブ 1', note: '正面から来るぞ', music: 1, foes: [
    [0, 'drone', -18, 0.6, 8], [0.8, 'drone', 18, 0.6, 8], [5, 'drone', -40, 1.4, 9], [5.4, 'drone', 0, 2.4, 9], [5.8, 'drone', 40, 1.4, 9],
    [11, 'dart', -12, 1], [12, 'dart', 16, 1], [12.8, 'dart', 0, 2], [15, 'drone', -30, 0.4, 7], [15.3, 'drone', -10, 2, 9], [15.6, 'drone', 10, 2, 9], [15.9, 'drone', 30, 0.4, 7], [21, 'heavy', 0, 1.2, 8]] },
  { name: 'ウェーブ 2', note: '左右にも気をつけて', music: 2, foes: [
    [0, 'drone', -80, 0.8, 8], [0.4, 'drone', 80, 0.8, 8], [2, 'drone', 0, 2.5, 10], [6, 'dart', -70, 1], [7, 'dart', 70, 1], [8, 'dart', 0, 2],
    [11, 'heavy', -55, 1, 8], [11.4, 'heavy', 55, 1, 8], [15, 'drone', -20, 0.3, 8], [15.4, 'drone', 20, 0.3, 8], [16, 'drone', 0, 3.2, 9],
    [21, 'dart', -100, 1.4], [21.7, 'dart', -30, 1.4], [22.4, 'dart', 30, 1.4], [23.1, 'dart', 100, 1.4]] },
  { name: 'ウェーブ 3', note: 'うしろからも来る！', music: 2, foes: [
    [0, 'drone', 180, 0.8, 8], [1, 'drone', 140, 1.6, 8], [1.6, 'drone', -140, 1.6, 8], [3, 'heavy', 180, 1.4, 9], [6, 'heavy', 0, 1.2, 8], [7, 'dart', 170, 1], [8.4, 'dart', -170, 1],
    [11, 'drone', -90, 0.5, 8], [11.3, 'drone', -45, 1.8, 9], [11.6, 'drone', 0, 0.8, 9], [11.9, 'drone', 45, 1.8, 9], [12.2, 'drone', 90, 0.5, 8], [17, 'dart', 120, 1], [17.6, 'dart', -120, 1]] },
  { name: 'ウェーブ 4', note: 'はさみうち', music: 2, foes: [
    [0, 'heavy', 0, 1.2, 8], [0.5, 'heavy', 180, 1.2, 8], [3, 'dart', -90, 1], [3.4, 'dart', 90, 1], [6, 'drone', -60, 0.4, 7], [6.2, 'drone', -30, 2.4, 9], [6.4, 'drone', 30, 2.4, 9], [6.6, 'drone', 60, 0.4, 7],
    [10, 'dart', 150, 1.4], [10.5, 'dart', -150, 1.4], [11, 'dart', 0, 2.2], [14, 'drone', 120, 0.8, 8], [14.3, 'drone', 160, 2, 9], [14.6, 'drone', -160, 2, 9], [14.9, 'drone', -120, 0.8, 8],
    [19, 'heavy', -90, 1.4, 8], [19.4, 'heavy', 90, 1.4, 8], [22, 'dart', -40, 1], [22.4, 'dart', 40, 1], [22.8, 'dart', 180, 1.6]] },
  { name: 'ウェーブ 5', note: '総攻撃！ 全方向に注意', music: 3, foes: [
    ...[0, 45, 90, 135, 180, 225, 270, 315].map((d, i) => [i * 0.35, 'drone', d, i % 2 ? 2.2 : 0.6, 8.5]),
    [5, 'dart', -20, 1], [5.4, 'dart', 20, 1], [5.8, 'dart', 160, 1.2], [6.2, 'dart', -160, 1.2],
    [9, 'heavy', -45, 1, 8], [9.3, 'heavy', 45, 1, 8], [9.6, 'heavy', 180, 1.6, 9],
    [14, 'drone', -100, 0.4, 7], [14.2, 'drone', 100, 0.4, 7], [14.4, 'drone', 0, 3, 10], [14.6, 'dart', -140, 1.4], [15, 'dart', 140, 1.4],
    [19, 'dart', -70, 1], [19.3, 'dart', -10, 1.8], [19.6, 'dart', 50, 1], [19.9, 'dart', 110, 1.6], [20.2, 'dart', 170, 1], [20.5, 'dart', -130, 1.6],
    [24, 'heavy', 0, 1.2, 8], [24.3, 'drone', -60, 2.2, 9], [24.6, 'drone', 60, 2.2, 9], [24.9, 'drone', 180, 0.8, 8]] },
  { name: 'ボス出現', note: '腕を6つ落とすと、目が開く', music: 3, boss: true, foes: [] },
];
const LIFE = 5;

function panel(w, h, scale) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * scale, h * scale), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false }));
  const g = c.getContext('2d');
  return { mesh, draw(fn) { g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'center'; fn(g, w, h); tex.needsUpdate = true; } };
}
const text = (g, s, x, y, size, color, bold = true) => { g.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`; g.fillStyle = color; g.fillText(s, x, y); };

export function buildGame(scene, camera, fx, foes, head, guns, hurtFlash) {
  let best = 0;
  try { best = +localStorage.getItem('sorauchi-best') || 0; } catch { /* 保存できない環境では毎回0から */ }
  const S = { mode: 'title', wave: 0, t: 0, queue: [], score: 0, life: LIFE, chain: 0, top: 0, kills: 0, hits: 0, safe: 0, slow: 0, won: false, preview: true };
  const mult = () => Math.min(8, 1 + Math.floor(S.chain / 4));
  const v = new THREE.Vector3(), w = new THREE.Vector3(), d = new THREE.Vector3();

  // 撃って始める的
  const target = new THREE.Group();
  const face = panel(512, 512, 0.9 / 512);
  face.draw((g) => {
    [['#e4572e', 250], ['#f6e6cc', 200], ['#e4572e', 150]].forEach(([c, r]) => { g.fillStyle = c; g.beginPath(); g.arc(256, 256, r, 0, 7); g.fill(); });
    text(g, '撃って', 256, 212, 68, '#fff'); text(g, 'スタート', 256, 296, 62, '#fff');
  });
  target.add(face.mesh); scene.add(target);
  const board = panel(1024, 560, 2.6 / 1024); scene.add(board.mesh);
  const call = panel(1024, 320, 3.4 / 1024); scene.add(call.mesh); call.mesh.visible = false;
  const hud = panel(768, 160, 0.62 / 768); scene.add(hud.mesh); hud.mesh.visible = false;
  let callT = 0, hudKey = '', hudYaw = 0;

  function drawBoard() {
    board.draw((g, W, H) => {
      g.fillStyle = 'rgba(20,38,50,.88)'; g.beginPath(); g.roundRect(0, 0, W, H, 28); g.fill();
      if (S.mode === 'title') {
        text(g, 'そらうち VR', W / 2, 92, 96, '#ffc857');
        const rows = S.preview ? [['撃つ', 'ねらう所をタップ'], ['見回す', 'ドラッグする'], ['敵の弾', '撃って消せる']]
          : [['撃つ', '人さし指のトリガー（連射OK）'], ['弾をこめる', '銃を下に向ける'], ['敵の弾', '体を傾けてよける・撃って消す']];
        rows.forEach(([a, b], i) => { g.textAlign = 'left'; text(g, a, 48, 210 + i * 88, 48, '#ff8a5c'); text(g, b, 324, 210 + i * 88, 42, '#f6e6cc', false); });
        g.textAlign = 'center'; text(g, best ? `自己ベスト ${best.toLocaleString()}` : '下の的を撃つと始まるよ', W / 2, 486, 40, '#76f0d0');
      } else {
        text(g, S.won ? '空を守りきった！' : 'ここまで！', W / 2, 84, 76, S.won ? '#ffc857' : '#ff8a5c');
        text(g, S.score.toLocaleString(), W / 2, 208, 132, '#f6e6cc');
        text(g, S.record ? '自己ベスト更新！' : `自己ベスト ${best.toLocaleString()}`, W / 2, 312, 44, '#76f0d0');
        const fired = guns.reduce((n, k) => n + k.fired, 0);
        [['撃破', `${S.kills}`], ['命中率', `${fired ? Math.min(100, Math.round((S.hits / fired) * 100)) : 0}%`], ['最大連続', `${S.top}`]].forEach(([a, b], i) => {
          text(g, a, 200 + i * 312, 400, 36, '#a9c3cd', false); text(g, b, 200 + i * 312, 470, 66, '#f6e6cc');
        });
      }
    });
  }
  function announce(a, b) {
    call.draw((g, W) => {
      g.lineJoin = 'round'; g.strokeStyle = '#14303f';
      for (const [s, y, size, col] of [[a, 112, 128, '#ffc857'], [b, 246, 60, '#f6e6cc']]) { g.font = `bold ${size}px ${FONT}`; g.lineWidth = 22; g.strokeText(s, W / 2, y); g.fillStyle = col; g.fillText(s, W / 2, y); }
    });
    camera.getWorldDirection(d); d.y = 0; d.normalize();
    call.mesh.position.copy(head).addScaledVector(d, 6); call.mesh.position.y += 0.7;
    call.mesh.lookAt(head); callT = 2.6; call.mesh.visible = true;
  }
  function placeMenu() {
    target.position.set(0, head.y - 0.25, -3.6); target.lookAt(head); target.visible = true;
    board.mesh.position.set(0, head.y + 1.15, -5); board.mesh.lookAt(head); board.mesh.visible = true;
    const k = S.preview ? Math.min(1, camera.aspect * 1.45) : 1;
    board.mesh.scale.setScalar(k); call.mesh.scale.setScalar(k);
    drawBoard();
  }
  function title() { foes.clear(); fx.clear(); S.mode = 'title'; hud.mesh.visible = false; setMusic(0); placeMenu(); }
  function begin() {
    Object.assign(S, { score: 0, life: LIFE, chain: 0, top: 0, kills: 0, hits: 0, safe: 2, slow: 0, won: false, record: false });
    guns.forEach((g) => { g.fired = 0; });
    fx.shatter(target.position, [0xe4572e, 0xf6e6cc], 34, 5); sfx.burst(target.position);
    target.visible = board.mesh.visible = false; hud.mesh.visible = true;
    startWave(0);
  }
  function startWave(i) {
    const wv = WAVES[i];
    S.mode = 'wave'; S.wave = i; S.t = -2; S.queue = wv.foes.map((f) => [...f]); S.bossDue = !!wv.boss;
    announce(wv.name, wv.note); sfx.wave(); setMusic(wv.music);
  }
  function finish(won) {
    S.won = won; S.mode = 'result'; S.wait = 2;
    if (won) S.score += S.life * 1000;
    S.record = S.score > best;
    if (S.record) { best = S.score; try { localStorage.setItem('sorauchi-best', best); } catch { /* 保存なしで続ける */ } }
    foes.list.forEach((f) => fx.shatter(f.p, f.colors, 10));
    foes.clear(); fx.orbs.clear(); setMusic(0); (won ? sfx.win : sfx.lose)();
    hud.mesh.visible = false;
  }

  function hurt() {
    if (S.safe > 0 || S.mode !== 'wave') return;
    S.life--; S.safe = S.preview ? 3.5 : 2; S.chain = 0;
    sfx.hurt(); hurtFlash(); guns.forEach((g) => g.pulse(1, 220));
    if (S.life <= 0) finish(false);
  }
  function gain(base, p) {
    const n = base * mult();
    S.score += n;
    fx.pop(p, `+${n}`, mult() > 3 ? '#ffc857' : '#f6e6cc', p.distanceTo(head));
  }
  function hitFoe(f, shot) {
    S.hits++; S.chain++; S.top = Math.max(S.top, S.chain);
    if (!f.vuln) { sfx.tick(f.p); return; }
    f.hp--; f.flash = 1;
    d.copy(shot.v).normalize();
    if (f.hp > 0) { sfx.tick(f.p); fx.shatter(shot.p, f.colors, 4, 2.5); return; }
    S.kills++;
    gain(f.score, f.p);
    const isBoss = f.kind === 'core';
    fx.shatter(f.p, f.colors, isBoss ? 130 : f.kind === 'drone' || f.kind === 'dart' ? 18 : 30, isBoss ? 11 : 5, isBoss ? null : d);
    (isBoss ? sfx.boom : sfx.burst)(f.p, S.chain);
    foes.remove(f);
    if (isBoss) { S.slow = 1.6; S.ending = 2.4; fx.orbs.clear(); [...foes.list].forEach((x) => { fx.shatter(x.p, x.colors); foes.remove(x); }); }
    else if (f.kind === 'pod' && foes.boss && !foes.boss.pods.length) { S.slow = 0.7; foes.boss.cool = 2; announce('いまだ！', '目をねらえ'); }
    else if (!foes.list.length && !S.queue.length && !S.bossDue) S.slow = 0.55; // ウェーブ最後の1体は少しだけスロー
  }

  // 線分と点の最短距離で判定（速い弾がすり抜けないように）
  function segDist(a, b, p) {
    v.copy(b).sub(a); w.copy(p).sub(a);
    const k = Math.max(0, Math.min(1, w.dot(v) / (v.lengthSq() || 1)));
    return w.addScaledVector(v, -k).length();
  }

  function update(real) {
    S.slow = Math.max(0, S.slow - real);
    const dt = real * (S.slow > 0 ? 0.28 : 1);
    S.safe -= dt;

    // 自分の弾
    for (const s of fx.shots.list) {
      s.t += dt; s.prev.copy(s.p); s.p.addScaledVector(s.v, dt);
      const reach = 0.1 + s.p.distanceTo(head) * 0.012; // 遠くほど少しだけ当たりやすく
      if (target.visible && (S.mode === 'title' || S.wait <= 0) && segDist(s.prev, s.p, target.position) < 0.5 + 0.1) { s.dead = true; begin(); break; }
      let hit = null, bestD = Infinity;
      for (const f of foes.list) {
        const q = segDist(s.prev, s.p, f.p);
        if (q < f.r + reach && s.prev.distanceTo(f.p) < bestD) { bestD = s.prev.distanceTo(f.p); hit = f; }
      }
      if (hit) { s.dead = true; hitFoe(hit, s); continue; }
      for (const b of fx.orbs.list) {
        if (!b.dead && segDist(s.prev, s.p, b.p) < 0.16 + reach) {
          b.dead = s.dead = true; S.hits++; S.score += 20 * mult(); fx.shatter(b.p, [0xff7a45, 0xfff3df], 5, 2.5); sfx.tick(b.p); break;
        }
      }
      if (!s.dead && s.t > 0.9) { s.dead = true; if (S.mode === 'wave') S.chain = Math.floor(S.chain / 2); }
    }
    fx.shots.sweep();

    // 敵の弾：頭と胴で判定。かすめると得点
    for (const b of fx.orbs.list) {
      b.t += dt; b.prev.copy(b.p); b.p.addScaledVector(b.v, dt);
      let near = segDist(b.prev, b.p, head);
      for (const y of [0.25, 0.45]) { d.copy(head); d.y -= y; near = Math.min(near, segDist(b.prev, b.p, d)); }
      if (near < 0.17 + 0.05 * (b.big || 1)) { b.dead = true; hurt(); if (S.mode !== 'wave') break; } 
      else if (near < 0.48 && !b.near) { b.near = true; S.score += 30 * mult(); sfx.graze(b.p); }
      if (b.t > 7) b.dead = true;
    }
    fx.orbs.sweep();

    foes.update(dt, (f) => { fx.shatter(f.p, f.colors); foes.remove(f); hurt(); });

    if (S.mode === 'wave') {
      S.t += dt;
      if (S.ending) { S.ending -= real; if (S.ending <= 0) { S.ending = 0; finish(true); } }
      else {
        while (S.queue.length && S.queue[0][0] <= S.t) { const [, ...a] = S.queue.shift(); foes.spawn(...a); }
        if (S.bossDue && S.t > 0) { S.bossDue = false; foes.spawnBoss(); }
        // 早く片づけたら待たせない
        if (S.queue.length && !foes.list.length && S.t > 0) S.t = Math.max(S.t, S.queue[0][0] - 0.8);
        if (!S.queue.length && !foes.list.length && !S.bossDue) {
          if (S.life < LIFE) S.life++;   // ウェーブを越えると1つ回復
          startWave(S.wave + 1);
        }
      }
    } else if (S.mode === 'result' && S.wait > 0) { S.wait -= real; if (S.wait <= 0) placeMenu(); }

    if (callT > 0) {
      callT -= real;
      call.mesh.material.opacity = Math.min(1, callT * 3, (2.6 - callT) * 6);
      if (callT <= 0) call.mesh.visible = false;
    }
    if (target.visible) target.rotation.z = Math.sin(performance.now() / 600) * 0.05;
    updateHud(real);
    fx.update(dt);
  }

  // 足もと寄りに浮かび、体の向きへゆっくりついてくる表示
  function updateHud(dt) {
    if (!hud.mesh.visible) return;
    const key = [S.life, S.score, S.chain].join();
    if (key !== hudKey) {
      hudKey = key;
      hud.draw((g, W, H) => {
        g.fillStyle = 'rgba(20,38,50,.8)'; g.beginPath(); g.roundRect(0, 0, W, H, 24); g.fill();
        for (let i = 0; i < LIFE; i++) { g.fillStyle = i < S.life ? '#ff6a3a' : '#40606e'; g.beginPath(); g.moveTo(44 + i * 42, 48); g.lineTo(62 + i * 42, 80); g.lineTo(44 + i * 42, 112); g.lineTo(26 + i * 42, 80); g.fill(); }
        g.textAlign = 'right'; text(g, S.score.toLocaleString(), 560, 82, 72, '#f6e6cc');
        g.textAlign = 'center'; text(g, `×${mult()}`, 664, 70, 72, mult() > 3 ? '#ffc857' : '#76f0d0');
        g.fillStyle = '#40606e'; g.fillRect(600, 122, 128, 12); g.fillStyle = '#ffc857'; g.fillRect(600, 122, mult() >= 8 ? 128 : (S.chain % 4) * 32, 12);
      });
    }
    camera.getWorldDirection(d);
    const yaw = Math.atan2(-d.x, -d.z);
    const diff = Math.atan2(Math.sin(yaw - hudYaw), Math.cos(yaw - hudYaw));
    hudYaw += S.preview ? diff : diff * (1 - Math.exp(-dt * 4));
    const far = S.preview ? 1.3 : 1.25, drop = S.preview ? (camera.aspect < 1 ? 0.75 : 0.55) : 0.62;
    if (S.preview) { hud.mesh.position.set(0, -drop, -far).applyQuaternion(camera.quaternion).add(head); hud.mesh.quaternion.copy(camera.quaternion); }
    else { hud.mesh.position.set(-Math.sin(hudYaw) * far, head.y - drop, -Math.cos(hudYaw) * far); hud.mesh.position.x += head.x; hud.mesh.position.z += head.z; hud.mesh.lookAt(head); }
  }
  return { S, update, title, resetScale: () => call.mesh.scale.setScalar(1), placeMenu, begin, startWave };
}
