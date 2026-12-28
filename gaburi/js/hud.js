// 字幕、タイトルと結果の板、近づく向きの矢印
import * as THREE from 'three';
import { LINES } from './lines.js';
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, F = '"Gaburi UD", sans-serif', D = '"Dela Gothic One", "Gaburi UD", sans-serif';
export function buildHud(W) {
  const { scene, camera, S } = W, plate = (w, h, pw, ph) => { const c = document.createElement('canvas'); c.width = pw; c.height = ph; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); m.renderOrder = 1002; m.frustumCulled = false; m.visible = false; scene.add(m); return { m, t, x: c.getContext('2d'), w: pw, h: ph }; };
  const cap = plate(1.0, 0.25, 1024, 256), big = plate(1.7, 1.0, 1224, 720), pop = plate(0.7, 0.175, 768, 192), f = new V3(), p = new V3(), v = new V3(); let capKey = '', popT = 0, kind = '', yaw = 0, first = true;
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[0.075, 0], [-0.03, 0.05], [-0.008, 0], [-0.03, -0.05]].map((q) => new THREE.Vector2(...q)))), new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); arrow.renderOrder = 1001; arrow.visible = false; camera.add(arrow);
  /* 文字は、ふちどりで海の上でも読めるようにする */
  const text = (x, s, px, py, size, color = '#fff', font = F, line = 0.16) => { x.font = `${size}px ${font}`; x.lineJoin = 'round'; x.strokeStyle = 'rgba(2,14,18,.88)'; x.lineWidth = size * line; x.strokeText(s, px, py); x.fillStyle = color; x.fillText(s, px, py); };
  /* 「|」のところで、2行以内におさめる */
  const wrap = (x, s, max) => { const out = ['']; for (const w of s.split('|')) { const l = out[out.length - 1]; if (l && x.measureText(l + w).width > max) out.push(w); else out[out.length - 1] = l + w; } return out; };
  function board(k) {
    kind = k; first = true; big.m.visible = !!k; if (!k) return; const x = big.x; x.clearRect(0, 0, big.w, big.h); x.textAlign = 'center'; const c = big.w / 2;
    if (k === 'title') { text(x, 'ガブリ VR', c, 170, 150, '#ffffff', D, 0.10); text(x, '赤いレバーを握って下げると、潜る', c, 290, 46); if (S.saved) text(x, ['', '', '停電のところから', '海面の手前から', '最後の戦いから'][S.saved] + 'つづける', c, 365, 42, '#ffd05a'); text(x, `ウキを撃つと切りかえ：${S.hard ? 'むずかしい' : 'ふつう'}`, c, S.saved ? 440 : 380, 42, S.hard ? '#ff7a4a' : '#8ff0c4'); if (W.best()) text(x, `最高 ${W.best().toLocaleString()}点`, c, S.saved ? 515 : 460, 38, '#ffd05a'); }
    if (k === 'dead') { text(x, 'ガブリ！', c, 270, 190, '#ff4a26', D, 0.08); text(x, `深さ ${Math.max(0, Math.round(-W.cage.y))}メートルで食べられた`, c, 400, 48); text(x, W.xr() ? 'トリガーで、もう一度' : 'タップで、もう一度', c, 500, 48, '#ffd05a'); }
    if (k === 'clear') { const r = S.result, m = Math.floor(r.time / 60), s = String(Math.floor(r.time % 60)).padStart(2, '0'); text(x, '生還！', c, 160, 140, '#fff', D, 0.10); text(x, r.rank, c - 330, 440, 260, '#ffd05a', D, 0.07); x.textAlign = 'left'; [[`${S.score.toLocaleString()}点${r.best ? '（最高記録）' : ''}`, 0], [`時間　${m}分${s}秒`, 1], [`命中　${r.acc}%`, 2], [`食べられた回数　${S.deaths}`, 3]].forEach(([t, i]) => text(x, t, c - 170, 290 + i * 66, 46)); x.textAlign = 'center'; text(x, W.xr() ? 'トリガーで、船へもどる' : 'タップで、船へもどる', c, 620, 46, '#8ff0c4'); }
    big.t.needsUpdate = true;
  }
  return { board, pop(s) { popT = 1.5; const x = pop.x; x.clearRect(0, 0, pop.w, pop.h); x.textAlign = 'center'; text(x, s, pop.w / 2, 135, 120, '#ffd05a', D, 0.10); pop.t.needsUpdate = true; },
    update(dt, eye, H, B) {
      camera.getWorldDirection(f); const want = Math.atan2(-f.x, -f.z); let dy = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)); if (first) { yaw = want; first = false; dy = 0; } if (Math.abs(dy) > 0.35) yaw += (dy - Math.sign(dy) * 0.35) * Math.min(1, dt * 5); const at = (m, d, y, s = 1) => { m.position.set(eye.x - Math.sin(yaw) * d, eye.y + y, eye.z - Math.cos(yaw) * d); m.lookAt(eye); m.scale.setScalar(s); }; const asp = W.xr() ? 1 : clamp(camera.aspect * 1.05, 0.50, 1.45);
      if (S.line !== capKey) { capKey = S.line; cap.m.visible = !!capKey; if (capKey) { const x = cap.x; x.clearRect(0, 0, cap.w, cap.h); x.textAlign = 'center'; x.font = `58px ${F}`; const l = wrap(x, LINES[capKey], 980); l.forEach((s, i) => text(x, s, cap.w / 2, 128 + (i - (l.length - 1) / 2) * 76 + 20, 58)); cap.t.needsUpdate = true; } }
      cap.m.visible = !!capKey && S.mode !== 'dead' && W.xr(); at(cap.m, 1.45, -0.50); at(big.m, 1.95, S.mode === 'title' ? 0.42 : 0.02, asp); popT -= dt; pop.m.visible = popT > 0; if (popT > 0) { at(pop.m, 1.6, 0.30 + (1.5 - popT) * 0.05, asp * (1 + Math.max(0, popT - 1.35) * 2.4)); pop.m.material.opacity = Math.min(1, popT * 2.5); }
      /* 矢印：見えない所から来るとき */
      arrow.visible = false; if (S.mode === 'play' && B.visible && (H.mode === 'charge' || H.mode === 'lunge' || H.mode === 'bite')) { camera.worldToLocal(H.mode === 'bite' ? B.mouth(p) : B.nose(p)); const off = Math.acos(clamp(-p.z / p.length(), -1, 1)); if (off > (W.xr() ? 0.62 : camera.fov * Math.min(1, camera.aspect) / 125)) { const a = Math.atan2(p.y, p.x), r = W.xr() ? 0.30 : 0.55 * Math.min(1, camera.aspect); arrow.visible = true; arrow.position.set(Math.cos(a) * r, Math.sin(a) * r, -1); arrow.rotation.z = a; arrow.scale.setScalar(1 + 0.22 * Math.sin(performance.now() / 70)); } }
    } };
}
