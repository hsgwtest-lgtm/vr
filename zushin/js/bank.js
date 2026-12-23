// 動く部品をまとめて描く。同じ形は、いくつあっても1回の描画で済む
import * as THREE from 'three';
import { CAST } from './shade.js';

export class Bank {
  constructor(parent) { this.parent = parent; this.map = new Map(); }
  /* cast: 影をおとす ／ hide: 影だけ（本人からは見えない頭など） */
  add(key, geo, cap, mat, o = {}) {
    const m = new THREE.InstancedMesh(geo, mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; if (o.cast) m.layers.enable(CAST); if (o.order) m.renderOrder = o.order;
    this.parent.add(m); this.map.set(key, { m, n: 0, cap }); return m;
  }
  get(key) { return this.map.get(key)?.m; }
  hide(key, on) { const m = this.get(key); if (on) m.layers.disable(0); else m.layers.enable(0); }
  begin() { for (const b of this.map.values()) b.n = 0; }
  /* flash: 白く光る量 ／ dim: 明るさ ／ em: 光る部分の強さ */
  put(key, matrix, flash = 0, dim = 1, em = 1) {
    const b = this.map.get(key); if (!b || b.n >= b.cap) return; const i = b.n++, c = b.m.instanceColor.array;
    matrix.toArray(b.m.instanceMatrix.array, i * 16); c[i * 3] = flash; c[i * 3 + 1] = dim; c[i * 3 + 2] = em;
  }
  end() {
    for (const b of this.map.values()) {
      const m = b.m; m.visible = b.n > 0; if (!b.n) { m.count = 0; continue; }
      m.count = b.n; for (const [a, k] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, b.n * k); a.needsUpdate = true; }
    }
  }
}
