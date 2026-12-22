// PLCとラインを、10msずつ交互に動かす
import './plc.js';
import { Plant } from './plant.js';
import { LINE } from './programs.js';
const { Plc, dev, fromIL, check } = globalThis.PLC;
export const DT = 10;

export class Sim {
  constructor() { this.plc = new Plc(); this.plant = new Plant(); this.ms = 0; this.acc = 0; this.rate = 1; this.main = fromIL(LINE); this.prog = null; this.onstep = null; }
  /* プログラムを書き込んでRUN。keep=true なら、動かしたまま差し替える */
  load(p, keep) {
    const prog = typeof p === 'string' ? fromIL(p) : p, e = this.plc.load(prog, keep);
    if (!e.length) { this.prog = prog; if (!keep) this.plc.start(); }
    return e;
  }
  /* すべてをはじめの状態に。run=true なら、動いているところから始める */
  reset(run, opt, prog) {
    this.plant.reset(opt); this.plc.clearAll(); this.ms = 0; this.acc = 0; this.rate = 1;
    this.load(prog || this.main);
    if (run) { this.run(300); this.press('X0'); this.run(24000); this.plant.ev.length = 0; }
  }
  step() {
    this.plc.scan(this.plant.X, DT); this.plant.live = this.plc.run; this.plant.step(DT / 1000, this.plc.out, this.plc.m.D); this.ms += DT;
    if (this.onstep) this.onstep(this);
  }
  advance(dt) { this.acc = Math.min(this.acc + dt * 1000 * this.rate, 60); let n = 0; while (this.acc >= DT) { this.step(); this.acc -= DT; n++; } return n; }
  run(ms) { for (let t = 0; t < ms; t += DT) this.step(); }
  press(n, ms = 120) { this.set(n, 1); this.run(ms); this.set(n, 0); this.run(30); }
  set(n, v) { const k = dev(n).n, p = this.plant; if (k < 4) p.pb[k] = v ? 1 : 0; else if (k === 4) p.sel = v ? 1 : 0; else if (k === 7) p.es = v ? 0 : 1; }
  on(n) { const d = dev(n); return d.k === 'X' ? !!this.plant.X[d.n] : d.k === 'Y' ? !!this.plc.out[d.n] : !!this.plc.m[d.k][d.n]; }
  word(n) { return this.plc.rd(dev(n)); }
  until(f, ms) { for (let t = 0; t < ms; t += DT) { if (f()) return t; this.step(); } return -1; }
}
export { dev, fromIL, check };
