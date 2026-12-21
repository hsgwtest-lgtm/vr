// 両手の銃。背中のランプが残り弾数、下に向けるとリロード
import * as THREE from 'three';
import { merge, lowpolyMaterial, box, cyl } from './geo.js';
import { sfx } from './sound.js';

export const MAG = 12;
const body = (color) => merge([
  box(0.05, 0.062, 0.2, 0, 0, 0, 0xf6e6cc), box(0.034, 0.034, 0.16, 0, 0.008, -0.16, 0x24303f), cyl(0.03, 0.03, 0.05, 6, 0, 0, 0, color).rotateX(Math.PI / 2).translate(0, 0.008, -0.235),
  box(0.056, 0.018, 0.12, 0, -0.03, -0.03, color), box(0.036, 0.12, 0.05, 0, 0, 0, 0x24303f).rotateX(0.35).translate(0, -0.085, 0.07),
  box(0.007, 0.022, 0.01, 0, 0.048, -0.2, color), box(0.007, 0.018, 0.01, 0.014, 0.048, 0.085, color), box(0.007, 0.018, 0.01, -0.014, 0.048, 0.085, color),
]);

export function buildGun(color, fx) {
  const root = new THREE.Group(), kick = new THREE.Group();
  root.add(kick);
  kick.add(new THREE.Mesh(body(color), lowpolyMaterial()));
  const pips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.008, 0.018), new THREE.MeshBasicMaterial({ color: 0x76f0d0 }), MAG);
  const m = new THREE.Matrix4();
  for (let i = 0; i < MAG; i++) pips.setMatrixAt(i, m.makeTranslation(i % 2 ? 0.012 : -0.012, 0.035, 0.065 - Math.floor(i / 2) * 0.026));
  pips.frustumCulled = false;
  kick.add(pips);
  const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), new THREE.MeshBasicMaterial({ color: 0xfff1b8, fog: false }));
  flash.position.z = -0.32; flash.visible = false; kick.add(flash);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.003, 7).translate(0, 0.008, -3.8), new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0.22, depthWrite: false }));
  root.add(sight);

  const gun = { root, sight, ammo: MAG, down: false, wait: 0, back: 0, low: 0, dir: new THREE.Vector3(), muzzle: new THREE.Vector3(), pulse: () => {}, auto: false, fired: 0 };
  const q = new THREE.Quaternion();
  gun.reload = () => { gun.ammo = MAG; gun.low = -1; sfx.reload(); gun.pulse(0.5, 60); };
  gun.fire = (aim) => {
    gun.wait = 0.17;
    if (gun.ammo <= 0) { sfx.empty(); gun.pulse(0.15, 20); gun.down = false; return; }
    gun.ammo--; gun.fired++;
    if (aim) gun.dir.copy(aim).sub(gun.muzzle).normalize();
    fx.shots.spawn(gun.muzzle, gun.dir.clone().multiplyScalar(42));
    gun.back = 1; flash.visible = true; flash.rotation.z = Math.random() * 3; flash.scale.setScalar(0.7 + Math.random() * 0.7);
    sfx.shot(gun.muzzle); gun.pulse(0.75, 45);
  };
  gun.update = (dt) => {
    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(q);
    gun.dir.set(0, 0, -1).applyQuaternion(q);
    gun.muzzle.set(0, 0.008, -0.27).applyMatrix4(root.matrixWorld);
    gun.wait -= dt;
    if (gun.down && gun.wait <= 0) gun.fire();
    // 真下寄りに向けて一瞬おくとリロード
    if (gun.dir.y < -0.68 && gun.ammo < MAG) { if (gun.low >= 0) { gun.low += dt; if (gun.low > 0.12) gun.reload(); } } else gun.low = 0;
    if (gun.auto && gun.ammo === 0 && gun.wait < -0.35) gun.reload();
    gun.back *= Math.exp(-dt * 16);
    kick.position.z = gun.back * 0.045; kick.rotation.x = gun.back * 0.28;
    if (gun.wait < 0.12) flash.visible = false;
    pips.count = gun.ammo;
    pips.material.color.setHex(gun.ammo <= 3 ? 0xff6a3a : 0x76f0d0);
  };
  return gun;
}
