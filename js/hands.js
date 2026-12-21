// VRの手：つかむ・投げる・テレポート・向きを変える
import * as THREE from 'three';
import { merge, lowpolyMaterial, box } from './geo.js';
import { ISLANDS } from './world.js';
import { sfx } from './sound.js';

function gloveGeometry(side, closed) {
  const c = 0xfff3df, parts = [box(0.075, 0.035, 0.085, 0, 0, 0, c), box(0.085, 0.045, 0.03, 0, 0, 0.055, 0xd9534a)];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.019;
    if (closed) parts.push(box(0.017, 0.022, 0.035, x, 0, -0.056, c), box(0.017, 0.04, 0.02, x, -0.028, -0.066, c));
    else parts.push(box(0.017, 0.02, i === 0 || i === 3 ? 0.055 : 0.068, x, 0, -0.075, c));
  }
  parts.push(box(0.02, 0.022, 0.055, 0, 0, 0, c).rotateY(side * (closed ? 0.1 : 0.7)).translate(side * -0.05, -0.008, closed ? -0.03 : -0.015));
  return merge(parts);
}

export function buildHands(renderer, scene, rig, camera, toysApi, fade) {
  const hands = [];
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
  const q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4();

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.28, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3df }));
  ring.visible = false;
  scene.add(ring);
  const ARC = 24;
  const arc = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC * 3), 3)), new THREE.LineBasicMaterial({ color: 0xfff3df }));
  arc.frustumCulled = false; arc.visible = false;
  scene.add(arc);

  const headPos = (out) => camera.getWorldPosition(out);

  for (let i = 0; i < 2; i++) {
    const aim = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), bare = renderer.xr.getHand(i);
    rig.add(aim, grip, bare);
    const h = {
      aim, grip, bare, source: null, toy: null, target: null, buttons: 0, wasStickX: false, aiming: false, landing: null,
      history: [], offsetPos: new THREE.Vector3(), offsetQuat: new THREE.Quaternion(), pull: 0,
      pulse(strength, ms) {
        const a = h.source?.gamepad?.hapticActuators?.[0];
        if (a?.pulse) a.pulse(strength, ms).catch?.(() => {});
      },
    };
    const glove = new THREE.Group();
    const material = lowpolyMaterial();
    grip.add(glove);
    // 素手（ハンドトラッキング）は関節に小さな粒を置いて表示
    const joints = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xfff3df, flatShading: true }), 25);
    joints.frustumCulled = false; joints.visible = false;
    rig.add(joints);
    h.joints = joints;

    aim.addEventListener('connected', (e) => {
      h.source = e.data;
      glove.clear();
      if (e.data.hand) return;
      const side = e.data.handedness === 'left' ? -1 : 1;
      h.open = new THREE.Mesh(gloveGeometry(side, false), material);
      h.closed = new THREE.Mesh(gloveGeometry(side, true), material);
      h.closed.visible = false;
      glove.add(h.open, h.closed);
    });
    aim.addEventListener('disconnected', () => {
      if (h.toy) toysApi.release(h.toy, null);
      h.source = null; h.buttons = 0; glove.clear(); h.open = h.closed = null; joints.visible = false;
      if (h.aiming) { h.aiming = false; arc.visible = ring.visible = false; }
    });
    const press = () => { h.buttons++; if (h.buttons === 1) tryGrab(h); };
    const lift = () => { h.buttons = Math.max(0, h.buttons - 1); if (!h.buttons) letGo(h); };
    aim.addEventListener('selectstart', press); aim.addEventListener('selectend', lift);
    aim.addEventListener('squeezestart', press); aim.addEventListener('squeezeend', lift);
    hands.push(h);
  }

  function palm(h, pos, quat) {
    const tip = h.source?.hand && h.bare.joints?.['index-finger-tip'];
    if (tip) { tip.getWorldPosition(pos); h.grip.getWorldQuaternion(quat); return; }
    h.grip.matrixWorld.decompose(pos, quat, v3);
  }

  // 近くのもの優先。なければ指している先のもの（遠くからでも引き寄せられる）
  function findTarget(h) {
    palm(h, v1, q1);
    let best = null, score = Infinity;
    for (const toy of toysApi.toys) {
      if (toy.held) continue;
      const d = toy.mesh.position.distanceTo(v1) - toy.radius;
      if (d < 0.11 && d < score) { score = d; best = toy; }
    }
    if (best) return best;
    h.aim.getWorldPosition(v1);
    h.aim.getWorldDirection(v2).negate();
    score = 0.2;
    for (const toy of toysApi.toys) {
      if (toy.held) continue;
      v3.copy(toy.mesh.position).sub(v1);
      const d = v3.length();
      if (d > 5) continue;
      const angle = v3.angleTo(v2);
      if (angle < score) { score = angle; best = toy; }
    }
    return best;
  }

  function glow(h, toy) {
    if (h.target === toy) return;
    const old = h.target;
    h.target = toy;
    if (old && !hands.some((o) => o.target === old)) old.mesh.material.emissive.setHex(0);
    if (toy) { toy.mesh.material.emissive.setHex(0x4a3a20); h.pulse(0.12, 12); }
  }

  function tryGrab(h) {
    const toy = findTarget(h);
    if (!toy) return;
    toysApi.grab(toy, h);
    h.toy = toy;
    palm(h, v1, q1);
    q1.invert();
    h.offsetQuat.copy(q1).multiply(toy.mesh.quaternion);
    h.offsetPos.copy(toy.mesh.position).sub(v1).applyQuaternion(q1);
    // 遠くのものは手のひらの前まで飛んでくる
    h.rest = h.offsetPos.length() > 0.2 ? new THREE.Vector3(0, -0.03, -0.06) : h.offsetPos.clone();
    h.history.length = 0;
    h.pulse(0.5, 35);
  }

  function letGo(h) {
    const toy = h.toy;
    if (!toy) return;
    // 直近約0.1秒の手の動きから投げる速さを決める
    const a = h.history[0], b = h.history[h.history.length - 1];
    const vel = new THREE.Vector3(), spin = new THREE.Vector3();
    if (a && b && b.t > a.t) {
      const dt = b.t - a.t;
      vel.copy(b.p).sub(a.p).divideScalar(dt).multiplyScalar(1.35);
      if (vel.length() > 14) vel.setLength(14);
      const dq = b.q.clone().multiply(a.q.clone().invert());
      if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
      const angle = 2 * Math.acos(Math.min(1, dq.w));
      if (angle > 0.001) spin.set(dq.x, dq.y, dq.z).normalize().multiplyScalar(Math.min(12, angle / dt));
    }
    toy.body.position.copy(toy.mesh.position);
    toy.body.quaternion.copy(toy.mesh.quaternion);
    toysApi.release(toy, vel, spin);
  }

  function hold(h, dt, now) {
    const toy = h.toy;
    palm(h, v1, q1);
    h.offsetPos.lerp(h.rest, 1 - Math.exp(-dt * 14));
    const p = toy.mesh.position, last = v3.copy(p);
    p.copy(h.offsetPos).applyQuaternion(q1).add(v1);
    toy.mesh.quaternion.copy(q1).multiply(h.offsetQuat);
    toy.body.position.copy(p);
    toy.body.quaternion.copy(toy.mesh.quaternion);
    last.sub(p).divideScalar(-Math.max(dt, 0.004)).clampLength(0, 12);
    toy.body.velocity.copy(last);
    h.history.push({ t: now, p: p.clone(), q: toy.mesh.quaternion.clone() });
    while (h.history.length > 2 && now - h.history[0].t > 0.1) h.history.shift();
  }

  function aimTeleport(h) {
    h.aim.getWorldPosition(v1);
    h.aim.getWorldDirection(v2).negate().multiplyScalar(8.5);
    const buf = arc.geometry.attributes.position;
    h.landing = null;
    for (let i = 0; i < ARC; i++) {
      buf.setXYZ(i, v1.x, v1.y, v1.z);
      if (h.landing) continue;
      const before = v1.y;
      v2.y -= 9.8 * 0.07;
      v3.copy(v1);
      v1.addScaledVector(v2, 0.07);
      for (const isl of ISLANDS) {
        if (before >= isl.y && v1.y < isl.y) {
          const k = (before - isl.y) / (before - v1.y);
          v3.lerp(v1, k);
          if (Math.hypot(v3.x - isl.x, v3.z - isl.z) < isl.r - 0.4) {
            v1.copy(v3).setY(isl.y);
            if (toysApi.blocked(v1)) v2.set(0, 0, 0); else h.landing = v1.clone();
          }
          break;
        }
      }
    }
    buf.needsUpdate = true;
    arc.visible = true;
    arc.material.color.setHex(h.landing ? 0xfff3df : 0xd9534a);
    ring.visible = !!h.landing;
    if (h.landing) ring.position.copy(h.landing).setY(h.landing.y + 0.03);
  }

  function turn(angle) {
    headPos(v1);
    rig.position.sub(v1).applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle).add(v1);
    rig.rotation.y += angle;
    rig.updateMatrixWorld(true);
  }

  function sticks(h) {
    const axes = h.source?.gamepad?.axes;
    if (!axes || h.source.hand) return;
    const x = axes[2] ?? axes[0] ?? 0, y = axes[3] ?? axes[1] ?? 0;
    if (h.aiming) {
      aimTeleport(h);
      if (Math.hypot(x, y) < 0.35) {
        h.aiming = false;
        arc.visible = ring.visible = false;
        if (h.landing) {
          const to = h.landing;
          fade(() => {
            headPos(v1);
            rig.position.x += to.x - v1.x;
            rig.position.z += to.z - v1.z;
            rig.position.y = to.y;
            rig.updateMatrixWorld(true);
          });
          h.pulse(0.4, 30);
          sfx.warp();
        }
      }
    } else if (y < -0.7 && Math.abs(x) < 0.6 && !hands.some((o) => o.aiming)) h.aiming = true;
    const sideways = Math.abs(x) > 0.7 && !h.aiming;
    if (sideways && !h.wasStickX) turn(x > 0 ? -Math.PI / 6 : Math.PI / 6);
    h.wasStickX = sideways || (h.wasStickX && Math.abs(x) > 0.4);
  }

  function showJoints(h) {
    const js = h.source?.hand ? Object.values(h.bare.joints || {}) : [];
    h.joints.visible = js.length > 0 && h.bare.visible;
    if (!h.joints.visible) return;
    js.slice(0, 25).forEach((j, i) => {
      const r = Math.max(0.006, (j.jointRadius || 0.008) * 0.95);
      m1.copy(j.matrix).scale(v3.set(r, r, r));
      h.joints.setMatrixAt(i, m1);
    });
    h.joints.instanceMatrix.needsUpdate = true;
  }

  function update(dt, now) {
    for (const h of hands) {
      if (!h.source) { glow(h, null); continue; }
      sticks(h);
      if (h.toy) { glow(h, null); hold(h, dt, now); } else glow(h, h.aiming ? null : findTarget(h));
      if (h.open) { h.open.visible = h.buttons === 0; h.closed.visible = h.buttons > 0; }
      showJoints(h);
    }
  }
  function reset() {
    for (const h of hands) { if (h.toy) toysApi.release(h.toy, null); h.buttons = 0; h.aiming = false; glow(h, null); }
    arc.visible = ring.visible = false;
  }
  return { hands, update, reset };
}
