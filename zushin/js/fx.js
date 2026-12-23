// がれき・土けむり・火花・ビーム・衝撃波・得点の文字。数が多いものはまとめて描く
import * as THREE from 'three';

export const FONT = '"Hiragino Maru Gothic ProN","Noto Sans CJK JP","Noto Sans JP",sans-serif';
const o = new THREE.Object3D(), v = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

export class Pool {
  constructor(scene, n, geometry, material) {
    this.list = [];
    this.free = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3() }));
    this.mesh = new THREE.InstancedMesh(geometry, material, n);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color());
    scene.add(this.mesh);
  }
  spawn(p, vel, extra) {
    const it = this.free.pop() || this.list.shift();
    it.p.copy(p); it.v.copy(vel); it.t = 0; it.dead = false;
    Object.assign(it, extra);
    this.list.push(it);
    return it;
  }
  sweep() { this.list = this.list.filter((i) => { if (i.dead) this.free.push(i); return !i.dead; }); }
  clear() { this.list.forEach((i) => { i.dead = true; }); this.sweep(); this.mesh.count = 0; }
  draw(pose) {
    this.list.forEach((it, i) => { pose(it, o, i); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); if (it.color) this.mesh.setColorAt(i, it.color); });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// 長く出しておくビーム（怪獣の光線や、ためうちの光）
export function makeBeam(scene, color, core = 0xffffff) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const outer = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, fog: false, transparent: true, opacity: 0.75, depthWrite: false }));
  const inner = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: core, fog: false }));
  inner.scale.set(0.45, 0.45, 1); outer.add(inner);
  outer.visible = false; outer.frustumCulled = inner.frustumCulled = false;
  scene.add(outer);
  return {
    mesh: outer,
    set(from, to, w) { outer.position.copy(from); outer.lookAt(to); outer.scale.set(w, w, Math.max(0.01, from.distanceTo(to))); outer.visible = w > 0.001; },
    hide() { outer.visible = false; },
  };
}

export function buildFx(scene) {
  const chunks = new Pool(scene, 300, new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial({ flatShading: true }));
  const dust = new Pool(scene, 180, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }));
  const sparks = new Pool(scene, 200, new THREE.BoxGeometry(0.22, 0.22, 1.4), new THREE.MeshBasicMaterial({ fog: false }));
  const rings = new Pool(scene, 12, new THREE.TorusGeometry(1, 0.06, 4, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false }));
  const beams = Array.from({ length: 8 }, () => ({ b: makeBeam(scene, 0x76f0ff), t: 9, life: 1, w: 1 }));
  let beamI = 0;
  const pops = Array.from({ length: 10 }, () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 110;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
    s.renderOrder = 50; s.visible = false; scene.add(s);
    return { s, c, tex, t: 9, k: 1 };
  });
  let popI = 0;
  const col = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));

  const api = {
    debris(p, colors, n = 14, power = 8, size = 1) {
      for (let i = 0; i < n; i++) {
        v.set(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(power * (0.4 + Math.random() * 0.8));
        chunks.spawn(p, v, { size: size * (0.4 + Math.random()), color: col(colors[i % colors.length]), spin: Math.random() * 8, life: 1.6 + Math.random() * 1.4 });
      }
    },
    dust(p, n = 8, size = 3, spread = 4, color = 0xd9c4ad) {
      for (let i = 0; i < n; i++) {
        v.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize().multiplyScalar(spread * (0.3 + Math.random()));
        v.y = 0.6 + Math.random() * 1.4;
        dust.spawn(p, v, { size: size * (0.6 + Math.random() * 0.6), color: col(color), life: 1.2 + Math.random() * 0.9 });
      }
    },
    sparks(p, n = 12, power = 16, color = 0xffd36a) {
      for (let i = 0; i < n; i++) {
        v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(power * (0.4 + Math.random()));
        sparks.spawn(p, v, { color: col(color), life: 0.25 + Math.random() * 0.3, size: 0.7 + Math.random() });
      }
    },
    ring(p, radius, color = 0xfff1c8, life = 0.7) { rings.spawn(p, v.set(0, 0, 0), { r: radius, color: col(color), life }); },
    beam(from, to, w, color = 0x76f0ff, life = 0.25) {
      const it = beams[beamI++ % beams.length];
      it.b.mesh.material.color.set(color); it.from = from.clone(); it.to = to.clone(); it.w = w; it.t = 0; it.life = life;
      it.b.set(it.from, it.to, w);
    },
    pop(p, text, color, dist) {
      const it = pops[popI++ % pops.length], g = it.c.getContext('2d');
      g.clearRect(0, 0, 320, 110);
      g.font = `bold 68px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = '#2a1c2a'; g.strokeText(text, 160, 55);
      g.fillStyle = color; g.fillText(text, 160, 55);
      it.tex.needsUpdate = true;
      it.s.position.copy(p); it.t = 0; it.k = Math.max(1, dist * 0.06); it.s.visible = true;
    },
    clear() { [chunks, dust, sparks, rings].forEach((x) => x.clear()); beams.forEach((b) => { b.t = 9; b.b.hide(); }); pops.forEach((x) => { x.s.visible = false; }); },
    update(dt) {
      for (const c of chunks.list) {
        c.t += dt; c.v.y -= 22 * dt; c.p.addScaledVector(c.v, dt);
        const floor = c.size * 0.4;
        if (c.p.y < floor) { c.p.y = floor; c.v.y *= -0.3; c.v.x *= 0.6; c.v.z *= 0.6; c.spin *= 0.6; }
        if (c.t > c.life) c.dead = true;
      }
      chunks.sweep();
      chunks.draw((c, q) => { q.position.copy(c.p); q.rotation.set(c.t * c.spin, c.t * c.spin * 0.7, 0); q.scale.setScalar(c.size * Math.min(1, (c.life - c.t) * 2)); });
      for (const d of dust.list) { d.t += dt; d.v.multiplyScalar(1 - dt * 1.5); d.p.addScaledVector(d.v, dt); if (d.t > d.life) d.dead = true; }
      dust.sweep();
      dust.draw((d, q) => { const k = d.t / d.life; q.position.copy(d.p); q.rotation.set(d.t, d.t * 0.5, 0); q.scale.setScalar(d.size * Math.min(1, k * 5) * (1 - k * k) + 0.001); });
      for (const s of sparks.list) { s.t += dt; s.v.y -= 14 * dt; s.p.addScaledVector(s.v, dt); if (s.t > s.life) s.dead = true; }
      sparks.sweep();
      sparks.draw((s, q) => { q.position.copy(s.p); q.quaternion.setFromUnitVectors(Z, v.copy(s.v).normalize()); q.scale.setScalar(s.size * (1 - s.t / s.life) + 0.001); });
      for (const r of rings.list) { r.t += dt; if (r.t > r.life) r.dead = true; }
      rings.sweep();
      rings.draw((r, q) => { const k = r.t / r.life; q.position.copy(r.p); q.rotation.set(0, 0, 0); q.scale.set(r.r * (0.15 + k), 1 + 6 * (1 - k), r.r * (0.15 + k)); });
      for (const b of beams) {
        if (b.t >= b.life) continue;
        b.t += dt;
        if (b.t >= b.life) b.b.hide(); else b.b.set(b.from, b.to, b.w * (1 - (b.t / b.life) ** 2));
      }
      for (const it of pops) {
        if (!it.s.visible) continue;
        it.t += dt;
        const pop = Math.min(1, it.t * 8) * (1 + 0.3 * Math.max(0, 1 - it.t * 5));
        it.s.scale.set(it.k * 2.9 * pop, it.k * pop, 1);
        it.s.position.y += dt * it.k * 0.8;
        it.s.material.opacity = Math.min(1, (1 - it.t) * 4);
        if (it.t > 1) it.s.visible = false;
      }
    },
  };
  return api;
}
