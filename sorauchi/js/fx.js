// 弾・破片・得点の表示。数が多いものは InstancedMesh でまとめて描く
import * as THREE from 'three';

export const FONT = '"Hiragino Maru Gothic ProN","Noto Sans CJK JP","Noto Sans JP",sans-serif';
const o = new THREE.Object3D(), Z = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3();

class Pool {
  constructor(scene, n, geometry, material) {
    this.list = [];
    this.free = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), prev: new THREE.Vector3() }));
    this.mesh = new THREE.InstancedMesh(geometry, material, n);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    scene.add(this.mesh);
  }
  spawn(p, vel, extra) {
    const it = this.free.pop() || this.list.shift();
    it.p.copy(p); it.prev.copy(p); it.v.copy(vel); it.t = 0; it.dead = false; it.near = false;
    Object.assign(it, extra);
    this.list.push(it);
    return it;
  }
  sweep() { this.list = this.list.filter((i) => { if (i.dead) this.free.push(i); return !i.dead; }); }
  clear() { this.list.forEach((i) => { i.dead = true; }); this.sweep(); this.mesh.count = 0; }
  draw(pose) {
    this.list.forEach((it, i) => { pose(it, o, i); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function buildFx(scene) {
  const shots = new Pool(scene, 48, new THREE.BoxGeometry(0.035, 0.035, 0.9), new THREE.MeshBasicMaterial({ color: 0xfff1b8, fog: false }));
  const orbs = new Pool(scene, 90, new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: 0xff7a45, fog: false }));
  // 敵弾の白いふち（どの背景でも見失わないように、裏面だけ少し大きく描く）
  const rim = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.135, 0), new THREE.MeshBasicMaterial({ color: 0xfff3df, side: THREE.BackSide, fog: false }), 90);
  rim.frustumCulled = false; rim.instanceMatrix = orbs.mesh.instanceMatrix; scene.add(rim);
  const bits = new Pool(scene, 320, new THREE.TetrahedronGeometry(0.13), new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x332a24 }));
  bits.mesh.setColorAt(0, new THREE.Color());

  const pops = Array.from({ length: 10 }, () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
    s.visible = false; scene.add(s);
    return { s, c, tex, t: 9 };
  });
  let popI = 0;

  return {
    shots, orbs,
    shatter(p, colors, n = 18, power = 5, dir = null) {
      for (let i = 0; i < n; i++) {
        v.set(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize().multiplyScalar(power * (0.35 + Math.random()));
        if (dir) v.addScaledVector(dir, power * 0.7);
        bits.spawn(p, v, { size: 0.5 + Math.random() * 1.3, color: new THREE.Color(colors[i % colors.length]), spin: Math.random() * 12, life: 0.9 + Math.random() * 0.7 });
      }
    },
    pop(p, text, color, dist) {
      const it = pops[popI++ % pops.length], g = it.c.getContext('2d');
      g.clearRect(0, 0, 256, 96);
      g.font = `bold 60px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#1b2f3b'; g.strokeText(text, 128, 48);
      g.fillStyle = color; g.fillText(text, 128, 48);
      it.tex.needsUpdate = true;
      it.s.position.copy(p); it.t = 0; it.k = Math.max(0.25, dist * 0.085); it.s.visible = true;
    },
    clear() { shots.clear(); orbs.clear(); rim.count = 0; },
    update(dt) {
      for (const b of bits.list) {
        b.t += dt; b.v.y -= 7 * dt; b.v.multiplyScalar(1 - 0.8 * dt); b.p.addScaledVector(b.v, dt);
        if (b.t > b.life) b.dead = true;
      }
      bits.sweep();
      bits.draw((b, q, i) => {
        q.position.copy(b.p); q.rotation.set(b.t * b.spin, b.t * b.spin * 0.7, 0);
        q.scale.setScalar(b.size * Math.min(1, (b.life - b.t) * 3));
        bits.mesh.setColorAt(i, b.color);
      });
      bits.mesh.instanceColor.needsUpdate = true;
      shots.draw((s, q) => { q.position.copy(s.p); q.quaternion.setFromUnitVectors(Z, v.copy(s.v).normalize()); q.scale.setScalar(1); });
      orbs.draw((s, q) => { q.position.copy(s.p); q.rotation.set(s.t * 5, s.t * 4, 0); q.scale.setScalar(Math.min(1, 0.3 + s.t * 5) * (s.big || 1)); });
      rim.count = orbs.mesh.count;
      for (const it of pops) {
        if (!it.s.visible) continue;
        it.t += dt;
        const pop = Math.min(1, it.t * 9) * (1 + 0.35 * Math.max(0, 1 - it.t * 6));
        it.s.scale.set(it.k * 2.6 * pop, it.k * pop, 1);
        it.s.position.y += dt * 0.6;
        it.s.material.opacity = Math.min(1, (0.8 - it.t) * 4);
        if (it.t > 0.8) it.s.visible = false;
      }
    },
  };
}
