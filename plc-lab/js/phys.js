// 手を離れたワークの落下・転がり・積み重なり（cannon-es）
import * as C from '../vendor/cannon-es.js';
import { SOLIDS, HALL, PART } from './layout.js';

export class Phys {
  constructor() {
    const w = this.w = new C.World({ gravity: new C.Vec3(0, -9.82, 0) });
    w.allowSleep = true; w.solver.iterations = 9;
    w.defaultContactMaterial.friction = 0.5; w.defaultContactMaterial.restitution = 0.1;
    const plane = (x, y, z, rx, ry) => { const b = new C.Body({ mass: 0, shape: new C.Plane() }); b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, 0); w.addBody(b); };
    plane(0, 0, 0, -Math.PI / 2, 0); plane(HALL.x0, 0, 0, 0, Math.PI / 2); plane(HALL.x1, 0, 0, 0, -Math.PI / 2); plane(0, 0, HALL.z0, 0, 0); plane(0, 0, HALL.z1, 0, Math.PI);
    for (const s of SOLIDS) this.solid(s);
    this.ok = new C.Box(new C.Vec3(PART.a / 2, PART.h / 2, PART.a / 2)); this.ng = new C.Box(new C.Vec3(PART.a / 2, PART.hng / 2, PART.a / 2));
    this.hit = null;
  }
  solid([x, y, z, w, h, d, ry]) {
    const b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)) });
    b.position.set(x, y, z); b.quaternion.setFromEuler(0, ry || 0, 0); this.w.addBody(b); return b;
  }
  drop(b) { this.w.removeBody(b); }
  // ワーク1つに体を1つ。ベルトや手にある間は「動かされる物」、離れたら「自分で動く物」
  add(p) {
    const b = p.b = new C.Body({ mass: 0.6, shape: p.ng ? this.ng : this.ok, linearDamping: 0.04, angularDamping: 0.12, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.4 });
    b.type = C.Body.KINEMATIC; b.mass = 0; b.updateMassProperties(); this.w.addBody(b);
    b.addEventListener('collide', (e) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (this.hit && v > 0.7) this.hit(p, v); });
    this.pose(p, 0);
  }
  shape(p) { const b = p.b; b.removeShape(b.shapes[0]); b.addShape(p.ng ? this.ng : this.ok); b.updateMassProperties(); b.updateBoundingRadius(); b.aabbNeedsUpdate = true; }
  remove(p) { if (p.b) this.w.removeBody(p.b); p.b = null; }
  /* 動かされる物：1歩前の位置から、いまの位置へ動く速さを持たせる（上に載った物が、摩擦で一緒に運ばれる） */
  pose(p, dt) {
    const b = p.b, l = p.last || (p.last = { x: p.p.x, y: p.p.y, z: p.p.z });
    if (dt) { b.velocity.set((p.p.x - l.x) / dt, (p.p.y - l.y) / dt, (p.p.z - l.z) / dt); if (b.velocity.lengthSquared() > 36) { b.velocity.set(0, 0, 0); l.x = p.p.x; l.y = p.p.y; l.z = p.p.z; } b.position.set(l.x, l.y, l.z); }
    else { b.velocity.set(0, 0, 0); b.position.set(p.p.x, p.p.y, p.p.z); }
    l.x = p.p.x; l.y = p.p.y; l.z = p.p.z;
    b.quaternion.set(p.q.x, p.q.y, p.q.z, p.q.w); b.angularVelocity.set(0, 0, 0); b.aabbNeedsUpdate = true;
  }
  free(p, v, w) {
    const b = p.b; this.pose(p, 0); b.type = C.Body.DYNAMIC; b.mass = 0.6; b.updateMassProperties(); b.wakeUp();
    if (v) b.velocity.set(v.x, v.y, v.z); if (w) b.angularVelocity.set(w.x, w.y, w.z);
  }
  hold(p) { const b = p.b; if (b.type !== C.Body.KINEMATIC) { b.type = C.Body.KINEMATIC; b.mass = 0; b.updateMassProperties(); b.wakeUp(); b.velocity.set(0, 0, 0); } }
  wake() { for (const b of this.w.bodies) if (b.type === C.Body.DYNAMIC) b.wakeUp(); }
  step(dt, parts) {
    if (!parts.some((p) => p.where === 'free' && p.b.sleepState !== C.Body.SLEEPING)) return;
    this.w.step(dt);
    for (const p of parts) if (p.where === 'free') { const b = p.b; p.p.x = b.position.x; p.p.y = b.position.y; p.p.z = b.position.z; p.q.x = b.quaternion.x; p.q.y = b.quaternion.y; p.q.z = b.quaternion.z; p.q.w = b.quaternion.w; }
  }
}
