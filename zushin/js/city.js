// 夕暮れの港町。ビルは1回の描画でまとめて出し、窓はシェーダーで描く
import * as THREE from 'three';
import { rnd, paint, rough, merge, lowpolyMaterial, box, cyl } from './geo.js';

export const HALF = 150, SEA_Z = -150;
const COLORS = [0xf3e3c8, 0xe9c9a0, 0x9cc5b9, 0xe48a6a, 0xc9b8d8, 0xf0d488, 0x8fb0c8, 0xd9d2c4];
const PARKS = new Set(['0,0', '0,-40']);   // 出撃地点と訓練場はひらけた公園

function windowMaterial(night) {
  const mat = new THREE.MeshLambertMaterial({ flatShading: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn = mat3(instanceMatrix) * wn;
        #endif
        vWp = (modelMatrix * wp4).xyz; vWn = normalize(mat3(modelMatrix) * wn);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (abs(vWn.y) < 0.5 && vWp.y > 1.8) {
          bool xf = abs(vWn.x) > 0.5;
          vec2 g = vec2((xf ? vWp.z : vWp.x) / 2.8, (vWp.y - 0.4) / 3.3);
          vec2 c = fract(g);
          float w = step(0.22, c.x) * step(c.x, 0.78) * step(0.3, c.y) * step(c.y, 0.8);
          float h = fract(sin(dot(vec3(floor(g), floor(xf ? vWp.x : vWp.z)), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float lit = step(mix(0.6, 0.3, uNight), h);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.18, 0.26), w * 0.8);
          totalEmissiveRadiance += w * lit * vec3(1.0, 0.72, 0.38) * mix(0.5, 1.15, uNight);
        }`);
  };
  return mat;
}

export function buildCity(scene) {
  const night = { value: 0 };
  // 空：ローポリの半球に縦のグラデーション
  const skyGeo = new THREE.IcosahedronGeometry(700, 2);
  skyGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
  scene.add(sky);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(38, 20), new THREE.MeshBasicMaterial({ color: 0xffe0a0, fog: false }));
  sun.position.set(-260, 55, -560); sun.lookAt(0, 20, 0); scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xffe2c8, 0x5a4a6a, 2.0), key = new THREE.DirectionalLight(0xffc890, 2.2);
  key.position.set(-5, 4, -8); scene.add(hemi, key);
  scene.fog = new THREE.Fog(0xf0a27a, 90, 520);

  // 地面・道・公園・海
  const s = [box(900, 1, 900, 0, -0.5, SEA_Z + 450, 0x7d8a64)];
  for (let k = -3; k <= 4; k++) {
    const c = -20 + k * 40;
    s.push(box(14, 0.06, 300, c, 0.03, 0, 0x4a4c57), box(300, 0.06, 14, 0, 0.03, c, 0x4a4c57));
    for (let j = -7; j <= 7; j++) s.push(box(0.5, 0.08, 4, c, 0.05, j * 20, 0xe8dcc0), box(4, 0.08, 0.5, j * 20, 0.05, c, 0xe8dcc0));
  }
  s.push(box(320, 0.5, 8, 0, 0.1, SEA_Z + 2, 0xe6cf9a));                            // 砂浜
  s.push(paint(rough(new THREE.PlaneGeometry(1400, 800, 40, 20), 1.2).rotateX(-Math.PI / 2).translate(0, -0.6, SEA_Z - 400), 0x3f7fa0, 0.04));
  const buildings = [];
  for (let bx = -120; bx <= 120; bx += 40) {
    for (let bz = -120; bz <= 120; bz += 40) {
      const park = PARKS.has(`${bx},${bz}`);
      s.push(box(26, 0.3, 26, bx, 0.15, bz, park ? 0x6f9a62 : 0xc8bfae));
      if (park) {
        for (let t = 0; t < (bz === 0 ? 0 : 7); t++) {
          const x = bx + rnd(-10, 10), z = bz + rnd(-10, 10), h = rnd(4, 7);
          if (Math.hypot(x - bx, z - bz) < 6) continue;
          s.push(cyl(0.4, 0.5, 2, 5, x, 1, z, 0x7a4b3a), cyl(0, h * 0.4, h, 6, x, 2 + h / 2, z, 0x2f6f5c));
        }
        continue;
      }
      const harbor = bz === -120;
      for (const [ox, oz] of [[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5]]) {
        if (rnd() < 0.12) continue;
        const tall = rnd() < 0.1 && !harbor, w = rnd(8, 11), d = rnd(8, 11);
        const h = harbor ? rnd(5, 8) : tall ? rnd(20, 30) : rnd(6, 15);
        const b = { x: bx + ox, z: bz + oz, w, d, h, max: w * d * h / 40, color: new THREE.Color(COLORS[Math.floor(rnd(0, COLORS.length))]) };
        buildings.push(b);
      }
    }
  }
  // 遠くの山（海の側にはない）
  for (let k = 0; k < 26; k++) {
    const a = -1.7 + (3.4 * k) / 25, r = rnd(380, 460), h = rnd(60, 130);
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    s.push(paint(rough(new THREE.ConeGeometry(rnd(70, 120), h, 6, 2), 6).translate(x, h / 2 - 2, z), 0x8a6e8e, 0.08));
  }
  const ground = new THREE.Mesh(merge(s), lowpolyMaterial());
  scene.add(ground);

  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), windowMaterial(night), buildings.length);
  scene.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), dark = new THREE.Color(0x3a3036), tmp = new THREE.Color();
  buildings.forEach((b, i) => { b.i = i; });

  function draw(b) {
    const k = b.fall >= 0 ? b.fall : 0;
    pos.set(b.x, -k * 0.2 * b.h, b.z);
    sc.set(b.w * (1 - k * 0.15), Math.max(0.001, b.h * (1 - k)), b.d * (1 - k * 0.15));
    q.setFromAxisAngle(b.tilt || THREE.Object3D.DEFAULT_UP, k * 0.12);
    mesh.setMatrixAt(b.i, m.compose(pos, q, sc));
    mesh.setColorAt(b.i, tmp.copy(b.color).lerp(dark, 0.55 * (1 - b.hp / b.max)));
  }
  const api = {
    buildings, mesh, loss: 0, onEvent: () => {},
    reset() {
      api.loss = 0;
      buildings.forEach((b) => { b.hp = b.max; b.alive = true; b.fall = -1; draw(b); });
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
    damage(b, amount, p) {
      if (!b.alive || amount <= 0) return;
      const a = Math.min(amount, b.hp);
      b.hp -= a; api.loss += a / 40;
      if (b.hp <= 0.001) {
        b.alive = false; b.fall = 0;
        b.tilt = new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)).normalize();
        api.onEvent('collapse', b, p);
      } else api.onEvent('hit', b, p);
      draw(b); mesh.instanceColor.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true;
    },
    // 球と重なっているビル
    touching(p, r) {
      return buildings.filter((b) => b.alive && p.y - r < b.h &&
        Math.hypot(Math.max(0, Math.abs(p.x - b.x) - b.w / 2), Math.max(0, Math.abs(p.z - b.z) - b.d / 2)) < r);
    },
    // 円を建物の外へ押し出す。押し出したビルを返す
    push(p, r) {
      let hit = null;
      for (const b of buildings) {
        if (!b.alive) continue;
        const dx = p.x - b.x, dz = p.z - b.z, ox = Math.abs(dx) - b.w / 2, oz = Math.abs(dz) - b.d / 2;
        if (ox > r || oz > r) continue;
        const cx = Math.max(0, ox), cz = Math.max(0, oz), d = Math.hypot(cx, cz);
        if (d >= r) continue;
        if (ox < 0 && oz < 0) { if (ox > oz) p.x = b.x + Math.sign(dx) * (b.w / 2 + r); else p.z = b.z + Math.sign(dz) * (b.d / 2 + r); }
        else { const k = (r - d) / (d || 1); p.x += Math.sign(dx) * cx * k; p.z += Math.sign(dz) * cz * k; }
        hit = b;
      }
      p.x = THREE.MathUtils.clamp(p.x, -HALF, HALF); p.z = THREE.MathUtils.clamp(p.z, SEA_Z - 60, HALF);
      return hit;
    },
    nearest(p, maxD = 999) {
      let best = null, bd = maxD;
      for (const b of buildings) {
        if (!b.alive) continue;
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < bd) { bd = d; best = b; }
      }
      return best;
    },
    setTime(mode) {
      const n = mode === 'night' ? 1 : 0;
      night.value = n;
      const top = new THREE.Color(n ? 0x10183a : 0x5f5aa0), mid = new THREE.Color(n ? 0x2a2a5e : 0xe58f8a), low = new THREE.Color(n ? 0x4a3a6a : 0xffbd7a);
      const p = skyGeo.attributes.position, col = skyGeo.attributes.color;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) / 700;
        tmp.copy(y > 0.25 ? mid.clone().lerp(top, (y - 0.25) / 0.75) : low.clone().lerp(mid, Math.max(0, y + 0.1) / 0.35));
        col.setXYZ(i, tmp.r, tmp.g, tmp.b);
      }
      col.needsUpdate = true;
      scene.fog.color.set(n ? 0x2a2a52 : 0xf0a27a);
      hemi.intensity = n ? 0.8 : 2.0; key.intensity = n ? 0.6 : 2.2;
      key.color.set(n ? 0x9ab0ff : 0xffc890);
      sun.material.color.set(n ? 0xf4f0ff : 0xffe0a0); sun.scale.setScalar(n ? 0.55 : 1);
      sun.position.set(n ? 200 : -260, n ? 200 : 55, -560); sun.lookAt(0, 20, 0);
    },
    update(dt) {
      let moved = false;
      for (const b of buildings) {
        if (b.fall < 0 || b.fall >= 1) continue;
        b.fall = Math.min(1, b.fall + dt / 1.8); draw(b); moved = true;
      }
      if (moved) mesh.instanceMatrix.needsUpdate = true;
    },
  };
  api.setTime('dusk');
  api.reset();
  return api;
}
