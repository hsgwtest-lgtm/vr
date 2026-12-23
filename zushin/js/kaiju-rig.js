// 怪獣の部品の組み立て。形は1度だけ作り、何体出ても使い回す
import * as THREE from 'three';
import * as M from './kaiju-models.js';
import { glowMat, bakeAO } from './shade.js';

export const INFO = {
  crab: { hp: 1, score: 100, grab: true, scale: 1.45, name: 'カニ', colors: ['#e4532c', '#b23a20', '#f6d9b0'], s: [[0, 1.9, 0, 2.1]] },
  dummy: { hp: 1, score: 0, grab: false, scale: 1.25, name: 'まと', colors: ['#fbf6e9', '#e4532c', '#a5825a'], s: [[0, 2.7, 0, 2.0]] },
  target: { hp: 3, score: 0, grab: false, scale: 1.12, name: 'まと', colors: ['#7a4fa0', '#fbf6e9', '#ffc23d', '#c98b4e'], s: [[0, 10, 0, 2.9]] },
  bird: { hp: 2, score: 200, grab: true, scale: 1.3, name: '鳥', colors: ['#3a9a92', '#f4efe2', '#e4532c'], s: [[0, 0.6, 0.8, 2.3]] },
  dosun: { hp: 72, score: 2000, scale: 1.28, name: 'ドスン', boss: 1, colors: ['#7a4fa0', '#f2dcb8', '#ffc23d'], s: [[0, 9.0, 0.2, 4.4], [0, 14.6, 3.4, 3.0, 'weak'], [0, 5.2, 0, 3.6]] },
  nushi: { hp: 120, score: 10000, scale: 1.22, name: 'ヌシ', boss: 1, colors: ['#2f6f7e', '#7d7a6a', '#6b8f4e', '#e9dcb8'], s: [[0, 9, 2, 6.6, 'armor'], [0, 11, -5, 11.5, 'armor'], [0, 19.6, 6.4, 3.3, 'head'], [-7.8, 16.4, 2.6, 1.9, 'crystal'], [7.8, 16.4, 2.6, 1.9, 'crystal'], [-6.2, 11.2, 5.6, 1.9, 'crystal'], [6.2, 11.2, 5.6, 1.9, 'crystal'], [0, 7.6, 6.2, 2.4, 'core']] },
  balloon: { hp: 0.5, score: 50, scale: 1, name: '風船', colors: ['#ffc23d', '#e8592f'], s: [[0, 0, 0, 2.5]] },
  turret: { hp: 999, score: 0, scale: 1, name: '砲台', colors: ['#868d9b', '#e8592f'], s: [[0, 2.6, 0, 2.6]] },
};
export function loadParts(bank, mat) {
  const G = {}, add = (k, g, n, m = mat, o = { cast: true }) => { G[k] = g; bank.add(k, g, n, m, o); }, gl = glowMat();
  for (let i = 0; i < 4; i++) add('crab' + i, M.crab.body(i), 16); add('crabL0', M.crab.legs(0), 30); add('crabL1', M.crab.legs(1), 30); add('crabC0', M.crab.claw(true), 30); add('crabC1', M.crab.claw(false), 30); add('dummy', M.dummy(), 4); add('target', M.target(), 4);
  add('birdB', M.bird.body(), 10); add('birdJ', M.bird.jaw(), 10); for (const [s, n] of [[-1, 'L'], [1, 'R']]) { add('birdA' + n, M.bird.wingA(s), 10); add('birdB' + n, M.bird.wingB(s), 10); add('dosA' + n, M.dosun.arm(s), 4); add('nuF' + n, M.nushi.flipper(s), 1); }
  add('dosB', M.dosun.body(), 4); add('dosT', M.dosun.tail(), 4); add('dosH', M.dosun.head(), 4); add('dosJ', M.dosun.jaw(), 4); add('dosL', M.dosun.leg(), 8);
  for (const [k, n] of [['shell', 'nuS'], ['chest', 'nuC'], ['door', 'nuD'], ['core', 'nuO'], ['neck', 'nuN'], ['head', 'nuH'], ['jaw', 'nuJ']]) add(n, M.nushi[k](), 1); add('nuX', M.nushi.crystal(), 4); add('balloon', M.balloon(), 4); add('turB', M.turret.base(), 2); add('turG', M.turret.gun(), 2);
  bank.add('eye', M.pupil(), 48, gl); bank.add('orb', M.orb(), 24, gl); return G;
}
export function bakeParts(renderer, G) { const I = new THREE.Matrix4(); for (const k in G) bakeAO(renderer, [[G[k], I]], { dirs: 30, min: 0.3 }); }

const node = (p, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; };
/* 部品の親子関係。戻り値の draw に [部品名, 節] を並べる */
export function rig(type) {
  const g = new THREE.Object3D(), b = node(g), n = { g, b }, draw = [], put = (k, o) => { draw.push([k, o]); return o; }, eyes = [];
  if (type === 'crab') { n.hat = Math.random() < 0.42 ? 1 + Math.floor(Math.random() * 3) : 0; put('crab' + n.hat, b); n.legs = [put('crabL0', node(b)), put('crabL1', node(b))]; n.claws = [put('crabC0', node(b, 1.5, 1.75, 0.9)), put('crabC1', node(b, -1.5, 1.7, 0.9))]; n.claws[1].scale.x = 1; }
  if (type === 'dummy' || type === 'target') put(type, b);
  if (type === 'bird') { put('birdB', b); n.jaw = put('birdJ', node(b, 0, 0.82, 3.1)); n.wings = ['L', 'R'].map((q, i) => { const s = i ? 1 : -1, a = put('birdA' + q, node(b, s * 0.85, 0.55, 0.35)), c = put('birdB' + q, node(a, s * 3.0, 0.08, 0)); return [a, c]; }); eyes.push([b, -0.72, 1.27, 2.84, 0.20], [b, 0.72, 1.27, 2.84, 0.20]); }
  if (type === 'dosun') { put('dosB', b); n.tail = put('dosT', node(b, 0, 5.6, -2.9)); n.head = put('dosH', node(b, 0, 13.6, 1.0)); n.jaw = put('dosJ', node(n.head, 0, -0.25, 0.9)); n.mouth = node(n.head, 0, 0.1, 5.6); n.arms = ['L', 'R'].map((q, i) => { const a = put('dosA' + q, node(b, (i ? 1 : -1) * 4.0, 11.2, 0.5)); a.rotation.x = 0.75; return a; }); n.legs = [-1, 1].map((s) => put('dosL', node(g, s * 2.35, 4.85, -0.2))); eyes.push([n.head, -1.36, 2.70, 2.10, 0.50], [n.head, 1.36, 2.70, 2.10, 0.50]); }
  if (type === 'nushi') { put('nuS', b); put('nuC', b); n.door = put('nuD', node(b, 0, 7.6, 6.75)); n.core = put('nuO', node(b, 0, 7.6, 5.9)); n.neck = put('nuN', node(b, 0, 12.0, 2.4)); n.head = put('nuH', node(n.neck, 0, 6.6, 3.0)); n.jaw = put('nuJ', node(n.head, 0, -0.9, 0.7)); n.mouth = node(n.head, 0, 0.1, 6.6); n.arms = ['L', 'R'].map((q, i) => put('nuF' + q, node(b, (i ? 1 : -1) * 6.6, 7.4, 1.6))); n.crystals = INFO.nushi.s.slice(3, 7).map((c) => put('nuX', node(b, c[0], c[1], c[2]))); n.crystals.forEach((c, i) => { c.rotation.z = (i % 2 ? -1 : 1) * 0.42; c.rotation.x = 0.35; }); eyes.push([n.head, -2.02, 2.28, 2.90, 0.60], [n.head, 2.02, 2.28, 2.90, 0.60]); }
  if (type === 'balloon') put('balloon', b); if (type === 'turret') { put('turB', b); n.gun = put('turG', node(b, 0, 3.1, 0)); }
  n.eyes = eyes.map(([p, x, y, z, r]) => { const e = node(p, x, y, z); e.scale.setScalar(r); return e; }); n.draw = draw; return n;
}

/* 部品を並べて描く（出撃台の見本など、動かない物に使う）*/
export function putRig(bank, n, eye = [1, 0.85, 0.22]) { n.g.updateMatrixWorld(true); for (const [k, o] of n.draw) if (o.visible) bank.put(k, o.matrixWorld, 0, 1, 1); for (const e of n.eyes) bank.put('eye', e.matrixWorld, ...eye); }
