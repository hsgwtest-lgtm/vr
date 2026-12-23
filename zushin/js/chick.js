// ひよこ隊長。ひもでつるした体を、振り子とばねで動かす
//   つつく … ゆれて、びっくりする ／ なでる … 目を細めてよろこぶ ／ つまんで引っぱる … ひもが伸び、はなすとビヨーンともどる
import * as THREE from 'three';
import { build } from './kit.js';
import { chick as M } from './cockpit-model.js';
import { glowMat } from './shade.js';
import { sfx } from './sound.js';

const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, Y = new V3(0, 1, 0), CORD = 0.105, NECK = 0.108, BELLY = 0.068, R = Math.random;
const SPRING = 19 * 19, BOUNCE = 3.4, G = 9.8, SKIN = 0.012, FAR = 0.40;      // ひものばね、はずみの収まり方、さわったとみなす余白、ひもがいちばん伸びる長さ（m）

export function chickFx(bank) {
  bank.add('heart', build((k) => { const o = { j: 0, d: 1 }; for (const s of [-1, 1]) k.ball([0.46, 0.44, 0.24], s * 0.33, 0.24, 0, '#ffffff', o); k.at(0, -0.22, 0, (q) => q.cyl(0.70, 0.98, 0, 0, 0, '#ffffff', { seg: 4, r2: 0.03, c: 0, j: 0 }), Math.PI, 0, 0, [0.92, 1, 0.36]); }), 16, glowMat());
  bank.add('note', build((k) => { const o = { c: 0, j: 0 }; k.ball([0.36, 0.27, 0.2], -0.18, -0.6, 0, '#ffffff', { d: 1, j: 0 }); k.box(0.11, 1.25, 0.11, 0.13, 0, 0, '#ffffff', o); k.box(0.5, 0.2, 0.11, 0.33, 0.5, 0, '#ffffff', { ...o, rz: -0.55 }); }), 16, glowMat());
}

/* pos: ひもの付け根、s: 大きさ、say(せりふの名前, 急ぎか) */
export function buildChick(W, parent, mat, pos, s, say) {
  const add = (g, p) => { const m = new THREE.Mesh(g, mat); p.add(m); return m; }, hook = new THREE.Group(), body = new THREE.Group(), skin = new THREE.Group(); hook.position.set(...pos); parent.add(hook); hook.add(body); body.add(skin); skin.scale.setScalar(s); skin.position.y = NECK * s;
  const cord = add(M.cord(), hook); cord.scale.set(s, CORD * s, s); add(M.body(), skin); const jaw = add(M.jaw(), skin); jaw.position.set(0, -0.1432, 0.030); const wing = [-1, 1].map((q) => { const m = add(M.wing(), skin); m.position.set(q * 0.045, -0.163, 0); return m; }), eyes = { open: add(M.eyes.open(), skin), happy: add(M.eyes.happy(), skin), squint: add(M.eyes.squint(), skin) };
  const L = (CORD + BELLY) * s, RB = 0.047 * s, RH = 0.034 * s, UPH = 0.040 * s, b = new V3(0, -L, 0), v = new V3(), up = new V3(0, 1, 0), head = new V3();
  const H = [0, 1].map(() => ({ on: false, p: [new V3(), new V3()], v: [new V3(), new V3()], grip: false, gripT: 9, near: 9, slide: 0, buzz: 0 })), bits = [];
  const n = new V3(), w = new V3(), u = new V3(), acc = new V3(), look = new V3(0, 0, 1), eye = new V3(0, 0, 1), q = new THREE.Quaternion(), O = new THREE.Object3D(), DOWN = new V3(0, -1, 0);
  let t = 0, held = -1, off = new V3(), pet = 0, happy = 0, shock = 0, dizzy = 0, flap = 0, talk = 0, yaw = 0, spin = 0, vs = 0, blink = 2, quiet = 9, touchT = 9, hitT = 9, sayT = 0, pokes = 0, creak = 0, bitT = 0, last = '', gentle = 0, pull = 0;

  /* 同じせりふを続けて言わない */
  const speak = (ids, rush) => { if (sayT > 0 && !rush) return false; const list = ids.length > 1 ? ids.filter((i) => i !== last) : ids, id = list[Math.floor(R() * list.length)]; if (!say(id, rush)) return false; last = id; sayT = 2.6; return true; };
  const world = () => hook.localToWorld(w.copy(b)), puff = (kind, c) => { if (bits.length > 13) return; world(); bits.push({ kind, p: w.clone().add(u.set((R() - 0.5) * RB * 2.4, RB * (0.9 + R() * 0.6), (R() - 0.5) * RB)), t: 0, c, r: (R() - 0.5) * 0.7, k: 0.8 + R() * 0.5 }); };
  function poke(i, power) { hitT = 0; shock = 0.55; flap = Math.max(flap, 0.7 + power * 0.25); happy = 0; pet *= 0.3; pokes += 1; vs += (R() - 0.5) * 22 * power; sfx.peep(world(), power); if (i >= 0) W.pulse(i, Math.min(1, 0.45 + power * 0.3), 45); speak(pokes > 3 ? ['poke', 'k_dizzy'] : ['k_eh', 'k_what', 'poke'], false); }
  function rub(i, d) {
    pet += d; const h = H[i]; if (h) h.buzz += d; if (h && h.buzz > 0.045) { h.buzz = 0; W.pulse(i, 0.13, 9); } if (pet < 0.16) return; if (happy <= 0) sfx.coo(world()); happy = 1.5; flap = Math.max(flap, 0.12); bitT -= d; if (bitT <= 0) { bitT = 0.085; if (R() < 0.6) puff('heart', [1, 0.36, 0.48]); else puff('note', [1, 0.78, 0.25]); } if (pet > 0.32) speak(pet > 2.4 ? ['k_happy', 'k_ready', 'k_more'] : ['k_tickle', 'k_more', 'k_happy'], false);
  }
  function grab(i, p) { held = i; off.copy(b).sub(p); if (off.length() > RB * 1.2) off.setLength(RB * 1.2); pull = 0; creak = 0; happy = 0; sfx.peep(world(), 1); W.pulse(i, 0.6, 50); }
  function drop(slip) {
    const i = held; held = -1; if (i >= 0) { v.copy(H[i].v[1]).multiplyScalar(slip ? 0 : 0.5); if (v.length() > 3) v.setLength(3); } if (pull < 0.05) return; const k = clamp(pull / 0.3, 0.2, 1); sfx.boing(world(), k); if (i >= 0) W.pulse(i, 0.4 + k * 0.6, 60 + k * 60); vs += (R() < 0.5 ? -1 : 1) * k * 26; flap = 1.1; if (k > 0.42) { dizzy = 1.7; speak(['k_boing', 'k_dizzy'], true); } pull = 0;
  }
  /* 手の球と、体・頭の球がぶつかったら、体を押し出す */
  function contact(h, i, p, pv, r, dt) {
    for (let k = 0; k < 2; k++) {
      const c = k ? head : b, rc = k ? RH : RB; n.copy(c).sub(p); const l = n.length(), gap = l - r - rc; if (gap > SKIN) continue; n.divideScalar(l || 1); w.copy(pv).sub(v); const vn = w.dot(n), slide = w.addScaledVector(n, -vn).length(); touchT = 0; if (slide > 0.05 && slide < 2 && vn < 0.8) h.slide += slide * dt;
      if (gap >= 0) continue; const soft = pv.length() < 1.0; b.addScaledVector(n, -gap * (soft ? 0.5 : 0.9)); if (vn > 0) v.addScaledVector(n, vn * (soft ? 0.75 : 1.3)); if (vn > 1.25 && hitT > 0.35) { u.crossVectors(n, Y); vs += w.dot(u) * 9; poke(i, clamp(vn / 3, 0.4, 1.4)); } return true;
    } return false;
  }
  const api = {
    hook, body, get held() { return held >= 0; }, get happy() { return happy > 0; }, pos: (o) => hook.localToWorld(o.copy(b)), radius: RB,
    talk(k) { talk = k; }, kick(k) { v.x += (R() - 0.5) * 3 * k; v.z += (R() - 0.35) * 3.4 * k; }, cheer(k = 1) { flap = 1.4; vs += 7 * k; }, hurt(k) { v.x += (R() - 0.5) * 7 * k; v.z += 5 * k; vs += (R() - 0.5) * 26; shock = 0.5; },
    /* 画面で、引っぱり始めたとき ／ なでたとき */
    take(i) { grab(i, b); off.set(0, 0, 0); },     stroke(d) { touchT = 0; rub(-1, d); }, poke(dir, power) { v.addScaledVector(dir, power * 1.4); poke(-1, power); }, reset() { held = -1; b.set(0, -L, 0); v.set(0, 0, 0); pet = happy = shock = dizzy = spin = vs = pull = 0; bits.length = 0; },
    /* touch: {on, tip, palm, grip} 世界の位置 ／ eyeW: 相手の目 ／ push: のっている物の加速度 */
    update(dt, touch, eyeW, push) {
      t += dt; hitT += dt; touchT += dt; sayT -= dt; happy -= dt; shock -= dt; dizzy -= dt; flap = Math.max(0, flap - dt); if (hitT > 4) pokes = 0; if (touchT > 1.6) pet = Math.max(0, pet - dt * 0.9); const sub = Math.max(1, Math.min(14, Math.ceil(dt * 260))), h = dt / sub; let near = null, nd = 0.42;
      touch.forEach((q0, i) => {
        const o = H[i]; if (!q0?.on) { o.on = false; o.grip = false; if (held === i) drop(false); return; } [q0.tip, q0.palm].forEach((p, k) => { hook.worldToLocal(w.copy(p)); if (!o.on || w.distanceTo(o.p[k]) > 0.6) o.v[k].set(0, 0, 0); else o.v[k].lerp(u.copy(w).sub(o.p[k]).divideScalar(Math.max(dt, 1e-3)), 0.55); o.p[k].copy(w); }); o.on = true; const d = Math.min(o.p[1].distanceTo(b), o.p[0].distanceTo(b)); o.near = d; if (d < nd) { nd = d; near = o; }
        o.gripT = q0.grip ? (o.grip ? o.gripT + dt : 0) : 9; if (o.gripT < 0.3 && held < 0 && Math.min(o.p[1].distanceTo(b), o.p[1].distanceTo(head)) < RB + 0.085) grab(i, o.p[1]); if (held === i && !q0.grip) drop(false); o.grip = q0.grip;
      });
      acc.set(0, -G, 0); if (push) acc.add(push);
      for (let k = 0; k < sub; k++) {
        if (held >= 0) { u.copy(H[held].p[1]).add(off); const far = u.length(); if (far > L + FAR + 0.14) { drop(true); continue; } if (far > L + FAR) u.setLength(L + FAR); w.copy(b); b.lerp(u, 1 - Math.exp(-h * 38)); v.copy(b).sub(w).divideScalar(h); pull = Math.max(0, b.length() - L); } else {
          const d = b.length() || 1e-4; u.copy(b).divideScalar(d); const e = d - L; w.copy(acc).addScaledVector(u, -SPRING * (e > 0 ? e : e * 0.05) - (e > -0.004 ? G * Math.max(0, -u.y) : 0) - (e > 0 ? BOUNCE * v.dot(u) : 0)); if (happy > 0 && near && touchT < 0.4) w.addScaledVector(n.copy(near.p[1]).sub(b), 7); v.addScaledVector(w, h).multiplyScalar(Math.exp(-h * (touchT < 0.25 && gentle > 0 ? 5 : 0.85))); if (v.length() > 6) v.setLength(6); b.addScaledVector(v, h); if (b.length() < L * 0.5) { b.setLength(L * 0.5); u.copy(b).normalize(); const vn2 = v.dot(u); if (vn2 < 0) v.addScaledVector(u, -vn2 * 1.45); }      // 上まで飛んだら、はね返る
         
          up.copy(b).normalize().negate(); head.copy(b).addScaledVector(up, UPH); let any = false; H.forEach((o, i) => { if (!o.on || o.near > 0.32) return; any = contact(o, i, o.p[0], o.v[0], 0.013, h) || any; any = contact(o, i, o.p[1], o.v[1], 0.040, h) || any; }); gentle = any ? 0.3 : Math.max(0, gentle - h);
        }
      }
      if (quiet > 1 && touchT < 0.05 && hitT > 0.4 && held < 0) { sfx.pat(world()); H.forEach((o, i) => { if (o.on && o.near < 0.2) W.pulse(i, 0.22, 14); }); } quiet = touchT < 0.05 ? 0 : quiet + dt; H.forEach((o, i) => { if (o.slide > 0) { if (held < 0) rub(i, o.slide); o.slide = 0; } });
      if (held >= 0) { flap = Math.max(flap, 0.3); shock = Math.max(shock, 0.2); creak -= dt; if (pull > 0.10 && creak <= 0) { creak = 0.16; sfx.creak(world(), pull / FAR); } W.pulse(held, 0.10 + pull / FAR * 0.55, 16); speak(pull > 0.14 ? ['k_long', 'k_let'] : ['k_let', 'k_what'], false); }
      /* 向き：ふだんは相手の顔、手が近ければ手のほうを見る */
      hook.worldToLocal(eye.copy(eyeW)).sub(b); if (near && nd < 0.36 && held < 0) eye.lerp(w.copy(near.p[1]).sub(b), 0.45); look.lerp(eye, Math.min(1, dt * 6)); let to = Math.atan2(look.x, look.z) - yaw; to = Math.atan2(Math.sin(to), Math.cos(to)); yaw += to * Math.min(1, dt * 7); vs += (-30 * spin - 1.7 * vs) * dt; spin += vs * dt;
      up.copy(b).normalize().negate(); const len = b.length(), st = clamp((len - L) / L, -0.14, 1.2), sy = 1 + (st > 0 ? Math.min(0.26, st * 0.24) : st * 0.6), nod = clamp(Math.atan2(look.y, Math.hypot(look.x, look.z)), -0.45, 0.45);
      body.position.copy(b).addScaledVector(up, BELLY * s * sy); q.setFromUnitVectors(Y, up); body.quaternion.copy(q).multiply(q.setFromEuler(new THREE.Euler(-nod * 0.55 + (happy > 0 ? Math.sin(t * 9) * 0.06 : 0), yaw + spin, happy > 0 ? Math.sin(t * 6) * 0.13 : 0, 'YXZ'))); body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)); const cl = body.position.length(); cord.quaternion.setFromUnitVectors(DOWN, u.copy(body.position).divideScalar(cl || 1)); cord.scale.set(s * clamp(CORD * s / cl, 0.45, 1), cl, s * clamp(CORD * s / cl, 0.45, 1));
      /* 顔と羽 */
      blink -= dt; if (blink < -0.14) blink = 1.5 + R() * 3.2; const wide = shock > 0.2, face = held >= 0 || dizzy > 0 || (shock > 0 && !wide) ? 'squint' : happy > 0 ? 'happy' : 'open'; for (const k in eyes) eyes[k].visible = k === face; eyes.open.scale.set(1, 1, 1); if (face === 'open') { const e = wide ? 1.18 : blink < 0 ? Math.abs(blink + 0.07) / 0.07 : 1; eyes.open.scale.y = Math.max(0.12, e); eyes.open.position.y = -0.131 * (1 - eyes.open.scale.y); }
      const fl = flap > 0 ? Math.abs(Math.sin(t * (held >= 0 ? 46 : 34))) * 0.95 * Math.min(1, flap * 3) : happy > 0 ? 0.25 + Math.sin(t * 12) * 0.18 : talk * 0.3; wing.forEach((o, i) => { o.rotation.z = (i ? 1 : -1) * (0.24 + fl); }); jaw.rotation.x = 0.12 + Math.max(talk * 0.75, wide || held >= 0 ? 0.5 : 0);
      for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.t += dt; p.p.y += dt * 0.16; p.p.x += Math.sin(p.t * 5 + p.r * 9) * dt * 0.05; if (p.t > 1.25) bits.splice(i, 1); }
    },
    draw(bank) { const c = W.eyeW; for (const p of bits) { const k = p.t / 1.25; O.position.copy(p.p); O.up.copy(Y); O.lookAt(c); O.rotateZ(p.r + Math.sin(p.t * 6) * 0.2); O.scale.setScalar(0.0135 * s * p.k * Math.min(1, k * 7) * (1 - k * k * k)); O.updateMatrix(); bank.put(p.kind, O.matrix, ...p.c); } if (dizzy > 0) { world(); for (let i = 0; i < 4; i++) { const a = t * 6 + i * 1.571; O.position.set(w.x + Math.cos(a) * RB * 1.25, w.y + RB * 1.75, w.z + Math.sin(a) * RB * 1.25); O.up.copy(Y); O.lookAt(c); O.scale.setScalar(0.011 * s * Math.min(1, dizzy * 3)); O.updateMatrix(); bank.put('dizzy', O.matrix, 1, 1, 1); } } },
  };
  return api;
}
