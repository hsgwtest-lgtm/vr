// ゴーグルなしのお試し操作：スマホは画面のスティックとボタン、PCはキーボードとマウス
import * as THREE from 'three';
import { handQuat } from './robot.js';

const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, $ = (id) => document.getElementById(id);
export function buildPad(W, el) {
  const { S } = W, keys = new Set(), st = { yaw: 0, pitch: 0.12, move: 0, turn: 0, guard: false }, hands = [0, 1].map(() => ({ t: 9, kind: '', grip: false })), GI = [0, 1].map((i) => handQuat(new THREE.Quaternion(), i, new THREE.Quaternion()).invert()); let nextPunch = 1, drag = null, joy = null, tapAt = null;
  const act = (kind, i = nextPunch) => { const h = hands[i]; if (h.t < 0.24) return; h.t = 0; h.kind = kind; if (kind === 'punch') nextPunch = 1 - nextPunch; };
  const cmd = {
    punch(d) { if (d) act('punch'); }, guard(d) { st.guard = d; }, beam(d) { d ? W.combat.press(1) : W.combat.release(1); },
    grab(d) { if (!d) return; const h = hands[1], f = W.R.fists[1]; if (f.held) { W.combat.press(1); h.grip = false; } else if (h.grip) h.grip = false; else { act('grab', 1); h.grip = true; } },
    rocket(d) { if (!d) return; const f = W.R.fists[0]; if (f.away || f.held) return; const g = f.grip; f.grip = true; W.combat.press(0); f.grip = g; },
  };
  for (const b of document.querySelectorAll('[data-cmd]')) { const c = b.dataset.cmd, off = (e) => { e.preventDefault(); if (b.classList.contains('on')) { b.classList.remove('on'); cmd[c](false); } }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); cmd[c](true); }); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
  const KEY = { KeyF: 'punch', KeyJ: 'punch', Space: 'guard', KeyE: 'grab', KeyQ: 'rocket', KeyR: 'beam' };
  addEventListener('keydown', (e) => { if (e.repeat || W.inXR()) return; if (S.mode === 'menu' || S.mode === 'result') { const i = { ArrowLeft: 0, Enter: 1, Space: 1, ArrowRight: 2 }[e.code]; if (i !== undefined && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); W.game.press(i); } return; } keys.add(e.code); if (KEY[e.code]) { e.preventDefault(); cmd[KEY[e.code]](true); } if (e.code === 'Escape') W.game.quit(); if (e.code === 'KeyH') W.game.horn(); }); addEventListener('keyup', (e) => { keys.delete(e.code); if (KEY[e.code]) cmd[KEY[e.code]](false); }); addEventListener('blur', () => { keys.clear(); st.guard = false; });
  /* 左下のスティック。左の下のほうなら、どこから触ってもよい */
  const stick = $('stick'), knob = $('knob'), place = (x, y) => { knob.style.transform = `translate(${x}px, ${y}px)`; };
  stick.addEventListener('pointerdown', (e) => { e.preventDefault(); const r = stick.getBoundingClientRect(); joy = { id: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width * 0.36 }; stick.setPointerCapture(e.pointerId); moveJoy(e); }); const moveJoy = (e) => { if (!joy || e.pointerId !== joy.id) return; let x = (e.clientX - joy.x) / joy.r, y = (e.clientY - joy.y) / joy.r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } place(x * joy.r, y * joy.r); if (Math.abs(x) < Math.abs(y) * 0.35) x = 0; st.turn = Math.abs(x) < 0.18 ? 0 : x; st.move = Math.abs(y) < 0.18 ? 0 : -y; }, endJoy = () => { joy = null; st.move = st.turn = 0; place(0, 0); }; stick.addEventListener('pointermove', moveJoy); stick.addEventListener('pointerup', endJoy); stick.addEventListener('pointercancel', endJoy);
  /* ひよこ：タップでつつく、その場でこするとなでる、外へ引くとひもが伸びる */
  const rc = new THREE.Raycaster(), rv = new THREE.Vector2(), pc = new V3(), pq = new V3(), pl = new V3(), plane = new THREE.Plane(); let toy = null;
  const cast = (e) => { const r = el.getBoundingClientRect(); rc.setFromCamera(rv.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), W.camera); return rc.ray; }, plazaNow = () => S.mode === 'menu' || S.mode === 'result', chickAt = (e) => { if (!plazaNow()) return false; const b = W.base.chick, ray = cast(e); b.pos(pc); return ray.closestPointToPoint(pc, pq).distanceTo(pc) < b.radius * 1.7; }, onPlane = (e, o) => cast(e).intersectPlane(plane, o);
  function toyStart(e) { if (!chickAt(e)) return false; toy = { id: e.pointerId, sum: 0, pull: false }; plane.setFromNormalAndCoplanarPoint(pq.copy(W.eyeW).sub(pc).normalize(), pc); onPlane(e, pl); toy.at = pc.clone(); return true; }
  function toyMove(e) { const p = onPlane(e, pq); if (!p) return; const d = p.distanceTo(pl); pl.copy(p); toy.sum += d; const c = W.touch[1]; if (!toy.pull && p.distanceTo(toy.at) > W.base.chick.radius * 1.75) { toy.pull = true; c.palm.copy(W.base.chick.pos(pc)); c.tip.copy(c.palm); c.on = c.grip = true; toy.to = p.clone(); W.base.chick.take(1); } if (toy.pull) toy.to.copy(p); else if (d < 0.2) W.base.chick.stroke(d); }
  function toyEnd() { const c = W.touch[1]; if (toy.pull) { c.grip = false; toy.end = true; } else if (toy.sum < 0.03) { W.camera.getWorldDirection(pq); W.base.chick.poke(pq, 1.0); } if (!toy.pull) { c.on = false; toy = null; } }
  /* 見まわす・タップ */
  el.addEventListener('pointerdown', (e) => { if (W.inXR() || drag || toy) return; W.sound(); if (toyStart(e)) { el.setPointerCapture(e.pointerId); return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0, mouse: e.pointerType === 'mouse' }; el.setPointerCapture(e.pointerId); if (drag.mouse && S.mode === 'play' && e.button === 0) { drag.beam = true; cmd.beam(true); } });
  el.addEventListener('pointermove', (e) => { if (toy && e.pointerId === toy.id) return toyMove(e); if (e.pointerType === 'mouse' && !drag && !W.inXR()) el.style.cursor = chickAt(e) ? 'grab' : ''; if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.d += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; const k = S.mode === 'play' ? 0.0052 : 0.0040; st.yaw += dx * k; st.pitch = clamp(st.pitch + dy * k, -1.35, 1.25); if (S.mode === 'menu' || S.mode === 'result') st.yaw = clamp(st.yaw, -1.6, 1.6); });
  const up = (e) => { if (toy && e.pointerId === toy.id && !toy.end) return toyEnd(); if (!drag || e.pointerId !== drag.id) return; if (drag.beam) cmd.beam(false); if (drag.d < 14) tapAt = { x: e.clientX, y: e.clientY }; drag = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { if (toy && !toy.end) toyEnd(); if (drag?.beam) cmd.beam(false); drag = null; });

  const dir = new V3(), p = new V3(), sh = new V3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  return {
    st, hands, act, cmd, look(yaw, pitch) { st.yaw = yaw; st.pitch = pitch; },
    /* 台のボタンをタップ */
    tap(camera) { if (!tapAt) return; const t = tapAt; tapAt = null; const r = el.getBoundingClientRect(); ray.setFromCamera(v2.set((t.x - r.left) / r.width * 2 - 1, 1 - (t.y - r.top) / r.height * 2), camera); if (S.mode === 'menu' || S.mode === 'result') { const q = W.base.look(ray.ray.origin, ray.ray.direction); if (q && q.col >= 0 && W.base.labels[q.col]) { W.base.btn[q.col].press = 1; W.game.press(q.col); } } },
    /* 手の動きを作る：なぐるときは、見ている方向へまっすぐ出す */
    read(dt, input, camera, toRobot) {
      /* 引っぱっている指へ、なめらかに近づける */
      if (toy?.pull) { const c = W.touch[1]; if (toy.end) { c.on = false; toy = null; } else { c.palm.lerp(toy.to, 1 - Math.exp(-dt * 24)); c.tip.copy(c.palm); if (!W.base.chick.held) { c.on = c.grip = false; toy.end = true; } } } else W.touch[1].on = false; W.touch[0].on = false;
      input.move = clamp(st.move + (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), -1, 1); input.turn = clamp(st.turn + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), -1, 1);
      if (S.mode === 'play' && !drag && Math.abs(input.turn) > 0.1) st.yaw *= Math.exp(-dt * 2.5);      // まがりはじめたら、顔も正面へもどす
      camera.position.set(0, 1.6, 0); camera.rotation.set(st.pitch, st.yaw, 0, 'YXZ'); toRobot(camera.position, input.headL);
      hands.forEach((h, i) => {
        const s = i ? 1 : -1, o = input.hands[i]; h.t += dt; o.present = true; E.set(st.pitch, st.yaw, 0, 'YXZ'); dir.set(0, 0, -1).applyEuler(E); const slow = h.kind === 'grab' ? 1.8 : 1, t = h.t / slow, k = t < 0.10 ? t / 0.10 : t < 0.20 ? 1 : Math.max(0, 1 - (t - 0.20) / 0.22);
        if (st.guard) p.set(s * 0.13, -0.10, -0.32); else { p.set(s * 0.25, -0.40, -0.26); if (W.R.fists[i].charging || W.R.fists[i].fired > 0) p.set(s * 0.20, -0.20, -0.46); sh.set(s * 0.175, -0.235, 0.04).addScaledVector(dir, 0.70); sh.x -= s * 0.10; p.lerp(sh, k * k * (3 - 2 * k)); }
        o.posL.copy(input.headL).add(p); Q.setFromEuler(E.set(st.guard ? 0 : st.pitch * 0.8, st.yaw * 0.7, 0, 'YXZ')); o.quatL.copy(Q).multiply(GI[i]); o.aimL.copy(dir); o.grip = (h.grip && (W.R.fists[i].held || h.t > 0.2)) || (h.kind !== 'grab' && t < 0.3); if (h.grip && !W.R.fists[i].held && h.t > 1.2) h.grip = false;
      });
    },
  };
}
