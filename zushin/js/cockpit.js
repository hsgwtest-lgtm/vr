// 操縦席。目の位置を原点、前を -Z として組み立てる
import * as THREE from 'three';
import { merge, lowpolyMaterial, box, cyl, ball, paint } from './geo.js';

const DARK = 0x2f3340, MID = 0x4a5060, TRIM = 0xe4572e, CREAM = 0xf3e3c8;

export function panel(w, h, pw, ph) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, fog: false, transparent: true }));
  const g = c.getContext('2d');
  return { mesh, g, w, h, draw(fn) { g.clearRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'center'; fn(g, w, h); tex.needsUpdate = true; } };
}

export function buildCockpit(parent) {
  const group = new THREE.Group();
  parent.add(group);
  const s = [];
  // 窓わく。正面は大きく開けて、柱は細く外側に
  s.push(box(2.7, 0.08, 1.9, 0, 0.78, -0.15, MID), box(2.7, 0.14, 0.14, 0, 0.66, -1.08, DARK), box(2.4, 0.1, 0.1, 0, 0.71, -1.08, TRIM));
  for (const x of [-1, 1]) {
    s.push(box(0.13, 1.75, 0.13, x * 1.22, -0.18, -1.02, DARK), box(0.13, 1.75, 0.13, x * 1.34, -0.18, 0.15, DARK),
      box(0.13, 0.13, 1.2, x * 1.3, 0.66, -0.45, DARK), box(0.06, 1.2, 0.06, x * 0.62, 0.06, -1.06, MID).rotateZ(x * 0.0),
      box(0.12, 0.12, 1.25, x * 1.3, -1.0, -0.45, DARK));
  }
  s.push(box(2.8, 2.0, 0.1, 0, -0.1, 0.85, 0x3a3f4d), box(2.2, 0.06, 0.06, 0, 0.3, 0.8, TRIM));
  // 机と、その下の板
  s.push(box(0.1, 0.4, 0.1, -0.55, -0.85, -0.5, DARK), box(0.1, 0.4, 0.1, 0.55, -0.85, -0.5, DARK));
  group.add(new THREE.Mesh(merge(s), lowpolyMaterial()));

  const floor = new THREE.Group();
  const f = [box(2.6, 0.05, 1.2, 0, 0, 0.3, MID)];
  for (let k = -2; k <= 2; k++) f.push(box(0.05, 0.05, 1.0, k * 0.5, 0, -0.75, DARK));  // 前は格子の床。すき間から足もとが見える
  f.push(box(2.6, 0.06, 0.06, 0, 0, -1.25, DARK), box(2.6, 0.06, 0.06, 0, 0, -0.25, TRIM));
  floor.add(new THREE.Mesh(merge(f), lowpolyMaterial()));
  group.add(floor);

  const desk = new THREE.Group();
  desk.position.set(0, -0.6, -0.46); desk.rotation.x = 0.4;
  group.add(desk);
  desk.add(new THREE.Mesh(merge([box(1.5, 0.05, 0.3, 0, -0.025, -0.01, 0x3a3f4d), box(1.5, 0.03, 0.03, 0, 0, 0.14, TRIM)]), lowpolyMaterial()));

  const screens = {
    main: panel(512, 300, 0.44, 0.258), radar: panel(256, 256, 0.24, 0.24), side: panel(256, 256, 0.24, 0.24),
    banner: panel(1024, 150, 1.3, 0.19),
  };
  screens.main.mesh.position.set(0, 0.13, -0.13); screens.main.mesh.rotation.x = -0.45;
  screens.radar.mesh.position.set(-0.37, 0.11, -0.12); screens.radar.mesh.rotation.set(-0.45, 0.25, 0);
  screens.side.mesh.position.set(0.37, 0.11, -0.12); screens.side.mesh.rotation.set(-0.45, -0.25, 0);
  desk.add(screens.main.mesh, screens.radar.mesh, screens.side.mesh);
  screens.banner.mesh.position.set(0, 0.33, -1.0); screens.banner.mesh.renderOrder = 10;
  group.add(screens.banner.mesh);
  const frames = [[0, 0.13, -0.135, 0.47, 0.29, -0.45, 0], [-0.37, 0.11, -0.125, 0.27, 0.27, -0.45, 0.25], [0.37, 0.11, -0.125, 0.27, 0.27, -0.45, -0.25]];
  frames.forEach(([x, y, z, w, h, rx, ry]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), new THREE.MeshLambertMaterial({ color: DARK }));
    m.position.set(x, y, z - 0.008); m.rotation.set(rx, ry, 0); desk.add(m);
  });

  // ボタン4つ。ラベルは game から書きかえる
  const buttons = [-0.27, -0.09, 0.09, 0.27].map((x) => {
    const b = new THREE.Group();
    b.position.set(x, 0, 0.09); desk.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.035, 10).translate(0, 0.0175, 0), new THREE.MeshLambertMaterial({ color: 0x777777, emissive: 0x000000 }));
    b.add(cap, new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 10), new THREE.MeshLambertMaterial({ color: DARK })));
    const label = panel(256, 80, 0.16, 0.05);
    label.mesh.position.set(0, 0.003, -0.075); label.mesh.rotation.x = -Math.PI / 2; b.add(label.mesh);
    return { g: b, cap, label, text: '', color: 0x777777, enabled: false, inside: false, press: 0 };
  });

  // レバー（スティックの動きに合わせてかたむく）
  const levers = [-0.62, 0.62].map((x) => {
    const l = new THREE.Group();
    l.position.set(x, 0, 0.02); desk.add(l);
    l.add(new THREE.Mesh(merge([cyl(0.012, 0.016, 0.18, 6, 0, 0.09, 0, 0x9aa0ad), ball(0.026, 0, 0.19, 0, 0xb8432a, 1)]), lowpolyMaterial()));
    desk.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.16), new THREE.MeshLambertMaterial({ color: DARK })).translateX(x).translateZ(0.02));
    return l;
  });

  // ゆれるお守り（ひよこ）。重さや揺れは、外ではなくこれで感じる
  const charm = new THREE.Group();
  charm.position.set(0.35, 0.73, -0.86); group.add(charm);
  charm.add(new THREE.Mesh(merge([box(0.006, 0.12, 0.006, 0, -0.06, 0, 0xd9534a), ball(0.035, 0, -0.15, 0, 0xffd34e, 1),
    paint(new THREE.ConeGeometry(0.01, 0.02, 4).rotateX(Math.PI / 2).translate(0, -0.145, 0.04), 0xe4572e), ball(0.006, 0.015, -0.135, 0.03, 0x222222), ball(0.006, -0.015, -0.135, 0.03, 0x222222)]), lowpolyMaterial()));
  const sw = { ax: 0, az: 0, vx: 0, vz: 0 };

  const lampMat = new THREE.MeshBasicMaterial({ color: 0x3a1a1a, fog: false });
  for (const x of [-1, 1]) { const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), lampMat); l.position.set(x * 1.05, 0.58, -1.0); group.add(l); }
  let alarm = false, flash = 0, t = 0;
  const local = new THREE.Vector3();

  const api = {
    group, floor, screens, buttons,
    setButtons(list) {
      list = list || [];
      buttons.forEach((b, i) => {
        const d = list[i] || null;
        const text = d ? d.text : '', color = d ? d.color : 0x50555f, enabled = !!d && d.enabled !== false;
        if (text !== b.text || enabled !== b.enabled) {
          b.text = text;
          b.label.draw((g, w, h) => { if (!text) return; g.font = `bold 50px ${'"Hiragino Maru Gothic ProN","Noto Sans CJK JP","Noto Sans JP",sans-serif'}`; g.fillStyle = enabled ? '#f3e3c8' : '#7d8290'; g.fillText(text, w / 2, h / 2 + 2); });
        }
        b.enabled = enabled; b.color = color; b.cap.material.color.set(enabled ? color : 0x50555f);
      });
    },
    setAlarm(on) { alarm = on; },
    hurt() { flash = 1; sw.vx += (Math.random() - 0.5) * 30; sw.vz += 25; },
    stepKick(k = 1) { sw.vx += (Math.random() - 0.5) * 6 * k; sw.vz += (Math.random() - 0.3) * 8 * k; },
    sparkPoint(out) { return desk.localToWorld(out.set((Math.random() - 0.5) * 1.3, 0.05, (Math.random() - 0.5) * 0.3)); },
    // hands: 手の位置（ワールド座標）の配列。押されたボタンの番号を返す
    update(dt, move, turn, hands, accel) {
      t += dt;
      levers[0].rotation.x += (-move * 0.55 - levers[0].rotation.x) * Math.min(1, dt * 12);
      levers[1].rotation.z += (-turn * 0.55 - levers[1].rotation.z) * Math.min(1, dt * 12);
      // 振り子：重力で戻り、ロボの加速と逆にふれる
      const L = 0.15;
      sw.vx += (-(9.8 / L) * sw.ax - 2.2 * sw.vx - (accel ? accel.x : 0) / L) * dt;
      sw.vz += (-(9.8 / L) * sw.az - 2.2 * sw.vz - (accel ? accel.z : 0) / L) * dt;
      sw.ax = THREE.MathUtils.clamp(sw.ax + sw.vx * dt, -1, 1); sw.az = THREE.MathUtils.clamp(sw.az + sw.vz * dt, -1, 1);
      charm.rotation.set(sw.az, 0, -sw.ax);
      flash = Math.max(0, flash - dt * 2);
      const blink = alarm ? (Math.sin(t * 12) > 0 ? 1 : 0.15) : 0;
      lampMat.color.setRGB(0.25 + Math.max(blink, flash) * 0.75, 0.1 + blink * 0.05, 0.1);
      let pressed = -1;
      for (let i = 0; i < buttons.length; i++) {
        const b = buttons[i];
        let inside = false;
        for (const h of hands) {
          if (!h) continue;
          b.g.worldToLocal(local.copy(h));
          if (Math.abs(local.x) < 0.07 && Math.abs(local.z) < 0.07 && local.y < 0.05 && local.y > -0.06) inside = true;
        }
        if (inside && !b.inside && b.enabled) { pressed = i; b.press = 1; }
        b.inside = inside;
        b.press = Math.max(0, b.press - dt * 4);
        b.cap.position.y = -b.press * 0.02;
        b.cap.material.emissive.setHex(b.enabled ? b.color : 0).multiplyScalar(0.15 + b.press * 0.6 + (b.enabled ? 0.12 * (1 + Math.sin(t * 4 + i)) : 0));
      }
      return pressed;
    },
    // 画面のお試し版：ボタンをタップで押す
    pick(ray) {
      const caps = buttons.map((b) => b.cap);
      const hit = ray.intersectObjects(caps, false)[0];
      const i = hit ? caps.indexOf(hit.object) : -1;
      if (i >= 0 && buttons[i].enabled) { buttons[i].press = 1; return i; }
      return -1;
    },
  };
  api.setButtons([]);
  return api;
}
