// ラインの中身：コンベア・ワーク・センサ・排出・ロボット・安全回路・人の手。描画とは切り離してある
//   10msずつ step() を呼ぶ。Y（PLCの出力）を受けて動き、X（PLCへの入力）を作る
import { PART, PITCH, BELT, S, sx, EYES, REJ, RED, FIX, CART, PALLET, ROBOT, CELL, CURTAIN, WARN } from './layout.js';
import { V, Q, put, clamp, ease, yawQ, mul, rot, inv, mix, flat, seg2 } from './vec.js';
import { Phys } from './phys.js';

const O = (s) => parseInt(s, 8);
const HALF = PART.a / 2, TOP = BELT.top, BZ = BELT.z;

/* ---- ロボットの逆運動学（ハンドは常に真下向き）。PLC実験室と同じ式を、大きさ k で使う ---- */
const R = { ped: 0.34, d1: 0.43, a1: 0.12, l2: 0.54, l3: 0.54, tool: 0.21 }, K = ROBOT.k;
export const ARM = R;
export function ik(wx, wy, wz) {
  const dx = (wx - ROBOT.x) / K, dz = (wz - ROBOT.z) / K, q1 = Math.atan2(-dz, dx), r = Math.hypot(dx, dz) - R.a1, h = wy / K + R.tool - (R.ped + R.d1);
  const d = clamp(Math.hypot(r, h), 0.25, R.l2 + R.l3 - 1e-4), a = Math.atan2(h, r);
  const u = Math.acos(clamp((R.l2 ** 2 + d * d - R.l3 ** 2) / (2 * R.l2 * d), -1, 1)), w = Math.acos(clamp((R.l2 ** 2 + R.l3 ** 2 - d * d) / (2 * R.l2 * R.l3), -1, 1));
  const q2 = a + u, fore = q2 - (Math.PI - w);
  return [q1, q2, fore - q2, 0, -Math.PI / 2 - fore, q1];
}
export function fk(q) {
  const a2 = q[1], a3 = q[1] + q[2], a5 = a3 + q[4], r = R.a1 + R.l2 * Math.cos(a2) + R.l3 * Math.cos(a3) + R.tool * Math.cos(a5);
  const y = R.ped + R.d1 + R.l2 * Math.sin(a2) + R.l3 * Math.sin(a3) + R.tool * Math.sin(a5);
  return V(ROBOT.x + K * r * Math.cos(q[0]), K * y, ROBOT.z - K * r * Math.sin(q[0]));
}
export const HOME = ik(1.3, 1.62, -1.02);
const VMAX = [2.5, 2.3, 2.7, 4, 4, 5];
const inBox = (p, b, m = 0) => Math.abs(p.x - b.x) < b.w / 2 + m && Math.abs(p.z - b.z) < b.d / 2 + m && p.y > b.y - 0.05 && p.y < b.y + b.h + 0.25;

export class Plant {
  constructor(opt) {
    this.X = new Uint8Array(64); this.phys = new Phys(); this.parts = []; this.ev = [];
    this.phys.hit = (p, v) => this.say('hit', { p: p.p, v });
    this.hands = [0, 1].map(() => ({ on: false, hold: null, p: V(), tip: V(), el: V() }));
    this.body = { on: false, x: 0, z: 9, y: 1.6 };
    this.reset(opt);
  }
  say(type, d) { this.ev.push({ type, ...d }); if (this.ev.length > 60) this.ev.shift(); }
  reset(opt) {
    this.opt = { ng: [0, 0, 1, 0, 0, 0, 1, 0], stock: 5, manual: false, ...opt };
    for (const p of this.parts) this.phys.remove(p);
    for (const h of this.hands) h.hold = null;
    this.parts = []; this.nid = 1; this.t = 0; this.fed = 0;
    this.pb = [0, 0, 0, 0]; this.sel = 1; this.es = 0; this.door = 0; this.k = 1; this.was = { rst: 0, feed: 0, go: 0, ex: 0, safe: true };
    this.cut = {}; this.tape = {};                                   // 抜けたコネクタ、センサに貼りついた紙
    this.v = 0; this.pos = 0; this.trip = false; this.feed = { busy: 0, ext: 0 }; this.rej = { ext: 0 };
    this.eye = {}; for (const n in EYES) this.eye[n] = { on: 0, z: null };
    this.beam = new Float32Array(CURTAIN.n).fill(NaN); this.curtain = true; this.zone = true; this.warn = true; this.chute = 0;
    this.pallet = { slots: Array(6).fill(null), off: 0, phase: 'in', out: 0 };
    this.rb = { q: HOME.slice(), steps: [], i: 0, cur: null, busy: false, done: false, doneT: 0, err: '', wait: 0, hand: null, off: V(), grab: false, grip: 0, expect: false, ov: 0, prg: 0, homing: false, cycles: 0, tcp: fk(HOME) };
    this.man = { busy: false, done: false };
    this.n = { placed: 0, bad: 0, rejOk: 0, rejNg: 0, fix: 0, snap: 0 };
    for (let i = 0; i < this.opt.stock; i++) this.make('free', this.seat(i)); this.refill = false;
    this.sense();
  }
  make(where, p, ng = 0) {
    const w = { id: this.nid++, ng, where, p, q: Q(), h: ng ? PART.hng : PART.h, face: 'y', f: Q(), yaw: 0, t: this.t };
    this.phys.add(w); this.parts.push(w); if (where === 'free') { this.phys.free(w); w.b.sleep(); }
    return w;
  }
  seat(i) { return V(CART.x - 0.16 + (i % 3) * 0.16, CART.y + PART.h / 2 + 0.002, CART.z - 0.09 + Math.floor(i / 3) * 0.17); }      // 台車の上の置き場所
  kill(w) { if (!w) return; this.phys.remove(w); this.parts = this.parts.filter((p) => p !== w); for (const h of this.hands) if (h.hold === w) h.hold = null; }
  up(w) { return (w.face === 'y' ? w.h : PART.a) / 2; }             // 置いた面から中心までの高さ
  get full() { return this.pallet.slots.every(Boolean); }

  /* ================= 人の手 ================= */
  grab(w, i) {
    const h = this.hands[i]; if (h.hold || !w || w.where === 'pal' && this.pallet.phase !== 'in') return false;
    for (const o of this.hands) if (o.hold === w) o.hold = null;
    if (w.where === 'pal') this.pallet.slots[w.n] = null;
    if (w.where === 'grip') { this.rb.hand = null; }
    const from = w.where; h.from = from; h.s = w.p.x - BELT.x0; w.where = 'hand'; w.blend = 0; h.hold = w; this.phys.hold(w); this.phys.wake();
    if (this.opt.manual && from === 'belt') this.man.busy = true;
    this.say('grab', { w, from }); return true;
  }
  /* 手をはなす。ベルトやパレットの上なら、そこに置く。それ以外は落ちる */
  release(i, vel, spin) {
    const h = this.hands[i], w = h.hold; if (!w) return null; h.hold = null;
    const sp = vel ? Math.hypot(vel.x, vel.y, vel.z) : 0, P = this.pallet;
    if (sp < 1.1 && this.onBelt(w, 0.09)) { this.lay(w); this.say('put', { w }); return 'belt'; }
    if (sp < 1.1 && P.phase === 'in') for (let n = 0; n < 6; n++) { const c = this.slot(n); if (!P.slots[n] && Math.hypot(w.p.x - c.x, w.p.z - c.z) < 0.08 && w.p.y - c.y < 0.2 && w.p.y > c.y) { this.rest(w, n); return 'pal'; } }
    w.where = 'free'; w.t = this.t; this.phys.free(w, vel, spin); return 'free';
  }
  onBelt(w, above) { const f = flat(w.q), u = (f.ax === 'y' ? w.h : PART.a) / 2, d = w.p.y - u - TOP; return Math.abs(w.p.z - BZ) < BELT.w / 2 + 0.01 && w.p.x > BELT.x0 && w.p.x < sx(S.end) + 0.02 && d > -0.09 && d < above && !this.under(w); }
  under(w) { return this.parts.some((o) => o !== w && o.where === 'belt' && Math.abs(o.p.x - w.p.x) < 0.1 && Math.abs(o.p.z - w.p.z) < 0.1 && o.p.y < w.p.y - 0.03); }
  lay(w) {                                                          // ベルトに載せる（いちばん近い面を下に）
    const f = flat(w.q); w.where = 'belt'; w.face = f.ax; w.f = f.f; w.yaw = f.yaw; w.blend = 1; w.q0 = { ...w.q }; w.y0 = w.p.y; this.phys.hold(w);
  }
  rest(w, n) { const f = flat(w.q); w.face = f.ax; w.f = f.f; w.yaw = 0; w.where = 'pal'; w.n = n; this.pallet.slots[n] = w; this.phys.hold(w); this.palPose(w); }
  /* 浮いた蓋を押しこむ：不良品が良品になる */
  snap(w) { if (!w.ng) return; const d = (PART.hng - PART.h) / 2; w.ng = 0; w.h = PART.h; const u = rot(w.q, V(0, -d, 0)); w.p.x += u.x; w.p.y += u.y; w.p.z += u.z; this.phys.shape(w); this.n.snap++; this.say('snap', { p: w.p, w }); }

  /* ================= 1歩（10ms） ================= */
  step(dt, Y, D) {
    this.t += dt; const y = (n) => Y[O(n)];
    this.lamp = Y;
    this.safety(dt);
    const pow = this.k ? 1 : 0;
    this.stepBelt(dt, (n) => (pow ? y(n) : 0), pow);
    this.stepRobot(dt, y, D, pow);
    for (const w of this.parts) if (w.where !== 'free') this.phys.pose(w, dt);
    this.phys.step(dt, this.parts); this.settle();
    this.sense();
  }
  /* ---------------- 安全回路：PLCを通さず、動力を断つ ---------------- */
  safety() {
    const C = CURTAIN, B = this.beam, b = this.body; B.fill(NaN);
    const cut = (x, y, r) => { if (x < C.x0 - r || x > C.x1 + r) return; const i0 = Math.max(0, Math.ceil((y - r - C.y0) / C.dy)), i1 = Math.min(C.n - 1, Math.floor((y + r - C.y0) / C.dy)); for (let i = i0; i <= i1; i++) if (!(B[i] < x)) B[i] = clamp(x, C.x0, C.x1); };
    for (const h of this.hands) if (h.on) for (let i = 0; i <= 12; i++) {
      const u = i / 12, a = u < 0.3 ? h.tip : h.p, c = u < 0.3 ? h.p : h.el, t = u < 0.3 ? u / 0.3 : (u - 0.3) / 0.7, z = a.z + (c.z - a.z) * t;
      if (Math.abs(z - C.z) < 0.035) cut(a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t, u < 0.3 ? 0.035 : 0.045);
    }
    if (b.on && Math.abs(b.z - C.z) < 0.16) for (let y = 0.2; y < b.y + 0.1; y += 0.1) cut(b.x, y, 0.14);
    for (const w of this.parts) if ((w.where === 'hand' || w.where === 'free') && Math.abs(w.p.z - C.z) < 0.09) cut(w.p.x, w.p.y, 0.065);
    let clear = !this.cut.X6; for (let i = 0; i < C.n; i++) if (B[i] === B[i]) clear = false;
    this.curtain = clear;
    this.zone = !(b.on && b.x > CELL.x0 && b.x < CELL.x1 && b.z > CELL.z0 && b.z < CELL.z1);
    this.warn = !(b.on && b.x > WARN.x0 - 0.1 && b.x < WARN.x1 + 0.1 && b.z < WARN.z1 + 0.12 && b.z > CELL.z0);
    this.safe = !this.es && !this.cut.X7 && this.door < 0.04 && !this.cut.X5 && this.curtain && this.zone;
    const rst = this.pb[2];
    if (!this.safe && this.k) { this.k = 0; this.say('trip'); }
    else if (this.safe && !this.k && rst && !this.was.rst) { this.k = 1; this.say('relay'); }
    this.was.rst = rst;
  }
  /* ---------------- コンベア・供給・排出 ---------------- */
  stepBelt(dt, y, pow) {
    const f = y('10'), b = y('11');
    if (f && b) this.trip = true;
    const tv = this.trip || !pow ? 0 : (f - b) * BELT.v, a = pow ? 1.6 : 4;
    this.v += clamp(tv - this.v, -a * dt, a * dt);
    const dx = this.v * dt; this.pos += dx;
    const L = this.parts.filter((p) => p.where === 'belt').sort((p, q) => q.p.x - p.p.x);
    let lim = sx(S.end), front = null;
    for (const w of dx >= 0 ? L : L.slice().reverse()) {
      const hw = HALF * (Math.abs(Math.cos(w.yaw)) + Math.abs(Math.sin(w.yaw))), old = w.p.x; let x = old + dx;
      if (dx >= 0) {
        if (front && Math.abs(front.p.z - w.p.z) < 0.115) lim = Math.min(lim, front.p.x - front.hw - hw - 0.004);
        x = Math.min(x, Math.max(old, lim)); if (dx > 0) x = this.block(w, x, hw);
      } else { let lo = BELT.x0 + 0.06; if (front && Math.abs(front.p.z - w.p.z) < 0.115) lo = front.p.x + front.hw + hw + 0.004; x = Math.max(x, Math.min(old, lo)); }
      w.hw = hw; w.p.x = x; front = w;
      /* 終端の手前の幅寄せガイド：まっすぐ・まん中へ */
      const s = x - BELT.x0;
      if (s > S.gate - 0.25 && s < S.eye) { const g = 1 - Math.exp(-Math.abs(x - old) * 7); w.p.z += (BZ - w.p.z) * g; const t = Math.round(w.yaw / (Math.PI / 2)) * (Math.PI / 2); w.yaw += (t - w.yaw) * g; }
      const q = mul(yawQ(w.yaw), w.f), Yy = TOP + this.up(w);
      if (w.blend > 0) { w.blend = Math.max(0, w.blend - dt / 0.12); const e = 1 - w.blend * w.blend; put(w.q, mix(w.q0, q, e)); w.p.y = w.y0 + (Yy - w.y0) * e; } else { put(w.q, q); w.p.y = Yy; }
      if (Math.abs(w.p.z - BZ) > BELT.w / 2 + 0.012) { w.where = 'free'; w.t = this.t; this.phys.free(w, V(this.v, 0, Math.sign(w.p.z - BZ) * 0.35)); }
    }
    /* 供給：Y13の立上りで1個 */
    const fd = this.feed, yf = y('13');
    if (yf && !this.was.feed && this.canFeed()) this.feedOne();
    this.was.feed = yf;
    if (fd.busy > 0) {
      fd.busy = Math.max(0, fd.busy - dt); const w = fd.w, u = 1 - fd.busy / 0.4;
      if (w && w.where === 'drop') { w.p.y = TOP + w.h / 2 + 0.17 * (1 - u * u); if (!fd.busy) { w.where = 'belt'; w.blend = 0; } }
    }
    fd.ext += clamp((fd.busy > 0 ? 1 : 0) - fd.ext, -6 * dt, 6 * dt);
    /* 排出シリンダ：板が、触れたワークを手前へ押す */
    const rj = this.rej, e0 = rj.ext; let e = clamp(e0 + (pow ? (y('12') ? 1 : -1) * dt / REJ.t : 0), 0, 1);
    if (e > e0) for (const h of this.hands) if (h.on && Math.abs(h.p.x - REJ.x) < 0.12 && Math.abs(h.p.y - TOP - 0.06) < 0.13) { const m = (h.p.z - 0.04 - REJ.back) / REJ.stroke; if (m > 0 && m < 1.05) e = Math.min(e, Math.max(e0, m)); }
    rj.ext = e; const pz = REJ.back + REJ.stroke * e;
    if (e > e0) for (const w of L) if (w.where === 'belt' && Math.abs(w.p.x - REJ.x) < 0.112 && w.p.z - HALF < pz && w.p.z > pz - 0.12) {
      w.p.z = pz + HALF; w.yaw += (w.p.x - REJ.x) * 0.6 * (e - e0);
      if (w.p.z > BZ + BELT.w / 2 + 0.004) { w.where = 'slide'; w.t = 0; w.a = { p: { ...w.p }, q: { ...w.q } }; this.say('slide', { w }); }
    }
    this.chute = 0;
    for (const w of this.parts) if (w.where === 'slide') {          // すべり台から赤箱へ
      const o = w.t; w.t += dt / 0.62; const u = Math.min(1, w.t), a = w.a;
      w.p.x = a.p.x + (RED.x - a.p.x) * u * 0.7; w.p.z = a.p.z + (RED.z - 0.02 - a.p.z) * Math.min(1, u * 1.25); w.p.y = a.p.y - 0.36 * Math.pow(Math.max(0, u - 0.12) / 0.88, 1.7);
      const t = 0.62 * Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.62); put(w.q, mul(Q(Math.sin(t / 2), 0, 0, Math.cos(t / 2)), a.q));
      if (u > 0.55 && u < 0.92) this.chute = 1;
      if (o < 0.8 && w.t >= 0.8) { this.n[w.ng ? 'rejNg' : 'rejOk']++; }
      if (w.t >= 1) { w.where = 'free'; w.t = this.t; this.phys.free(w, V(0, -0.9, 0.25), V(0.8, 0, 0)); }
    }
  }
  /* 手や、手に持ったワークで流れをせき止める */
  block(w, x, hw) {
    for (const h of this.hands) {
      if (!h.on) continue; const o = h.hold ? h.hold.p : h.p, r = h.hold ? 0.062 : 0.042;
      if (Math.abs(o.z - w.p.z) > r + 0.045 || o.y - r > w.p.y + this.up(w) - 0.012 || o.y + r < TOP) continue;
      const lim = o.x - r - hw; if (w.p.x <= lim + 0.05 && x > lim) x = Math.max(w.p.x, lim);
    }
    return x;
  }
  canFeed() { return this.feed.busy <= 0 && !this.parts.some((p) => p.where !== 'pal' && Math.abs(p.p.z - BZ) < 0.2 && p.p.x < sx(S.feed) + 0.17 && p.p.x > BELT.x0 - 0.1 && p.p.y > TOP - 0.02 && p.p.y < TOP + 0.3); }
  feedOne(ng) {
    if (!this.canFeed()) return null;
    const a = this.opt.ng, w = this.make('drop', V(sx(S.feed), TOP + 0.22, BZ), ng != null ? ng : a.length ? a[this.fed % a.length] : 0);
    this.fed++; this.feed.busy = 0.4; this.feed.w = w; this.say('feed'); return w;
  }
  /* 落ちたワークがベルトの上で止まったら、また流れに乗る。箱の中がいっぱいなら古い物から片づける */
  settle() {
    let loose = 0;
    for (const w of this.parts) if (w.where === 'free') {
      const b = w.b, sp = b.velocity.lengthSquared();
      if (w.p.y < -1) { w.dead = 1; continue; }
      if (sp < 0.5 && Math.abs(w.p.z - BZ) < BELT.w / 2 && w.p.y > TOP && w.p.y < TOP + 0.09 && this.onBelt(w, 0.03)) { w.on = (w.on || 0) + 1; if (w.on > 4) { w.on = 0; this.lay(w); this.say('put', { w }); } } else w.on = 0;
      loose++;
    }
    if (loose > 8 && (this.t * 100 | 0) % 50 === 0) {
      const old = (list, max) => { if (list.length > max) list.sort((a, b) => a.t - b.t)[0].dead = 1; }, free = this.parts.filter((w) => w.where === 'free');
      old(free.filter((w) => inBox(w.p, RED)), 5); old(free.filter((w) => inBox(w.p, FIX)), 4); old(free, 18);
    }
    if ((this.t * 100 | 0) % 100 === 50) this.tidy();
    if (this.parts.some((w) => w.dead)) for (const w of this.parts.filter((q) => q.dead)) this.kill(w);
  }
  /* 片づけ：床に落ちたワークは、しばらくすると台車へ戻る。台車が空になったら補充する */
  tidy() {
    const N = this.opt.stock, near = (p, r) => this.hands.some((h) => h.on && Math.hypot(h.p.x - p.x, h.p.y - p.y, h.p.z - p.z) < r), free = this.parts.filter((w) => w.where === 'free');
    const floor = free.filter((w) => w.p.y < 0.14 && this.t - w.t > 12 && !near(w.p, 0.6)).sort((a, b) => a.t - b.t), old = floor.find((w) => w.ng || this.t - w.t > 45); if (old) { old.dead = 1; return; }
    if (!N || near({ x: CART.x, y: CART.y + 0.1, z: CART.z }, 0.42)) return; const on = free.filter((w) => inBox(w.p, { ...CART, h: 0.3 })); if (!on.length) this.refill = true; if (on.length >= N) { this.refill = false; return; }
    let s = -1; for (let i = 0; i < N && s < 0; i++) { const q = this.seat(i); if (!on.some((w) => Math.abs(w.p.x - q.x) < 0.135 && Math.abs(w.p.z - q.z) < 0.135)) s = i; } if (s < 0) return; const w = floor[0];
    if (w) { w.p = this.seat(s); w.q = Q(); w.t = this.t; w.last = null; this.phys.free(w); this.say('put', { w }); } else if (this.refill && this.parts.length < 28) { const m = this.make('free', this.seat(s)); this.say('put', { w: m }); }
  }
  /* ---------------- ロボット ---------------- */
  slot(n) { const P = PALLET; return V(P.x + ((n % 3) - 1) * P.px + ease(clamp(this.pallet.off, 0, 1)) * P.out, P.top, P.z + (Math.floor(n / 3) - 0.5) * P.pz); }
  palPose(w) { const c = this.slot(w.n); w.p.x = c.x; w.p.z = c.z; w.p.y = c.y + this.up(w); put(w.q, mul(yawQ(w.yaw), w.f)); }
  seq(prg, n) {
    const st = [], px = sx(S.end), pk = TOP + PART.h / 2, c = this.slot(n || 0), up = 0.26;
    const to = (x, y, z, k) => st.push({ k: 'j', q: ik(x, y + up, z) }, ...(k.pre || []), { k: 'l', p: [x, y, z], pick: k.on }, { k: 'g', ...k }, { k: 'l', p: [x, y + up, z] });
    if (prg === 3) return [{ k: 'j', q: HOME.slice() }];
    if (!this.rb.hand) to(px, pk, BZ, { on: 1 });
    if (prg === 0) to(c.x, c.y + PART.h / 2 + 0.004, c.z, { on: 0, n, pre: [{ k: 'c', n }] });
    if (prg === 4) { to(FIX.x - 0.1 + 0.1 * (this.n.fix % 3), FIX.y + 0.13, FIX.z, { on: 0, fix: 1 }); }
    return st;
  }
  fail(msg) { const r = this.rb; r.err = msg; r.busy = false; r.steps = []; r.cur = null; this.say('robotErr', { msg }); }
  start(prg, n) {
    const r = this.rb; if (r.busy || r.err) return;
    if (prg !== 0 && prg !== 3 && prg !== 4) return this.fail(`プログラム${prg}は登録されていません`);
    if (prg === 0 && (n < 0 || n > 5)) return this.fail(`置き位置${n}は範囲の外です`);
    r.prg = prg; r.steps = this.seq(prg, n); r.i = 0; r.cur = null; r.busy = true; r.done = false; r.homing = false;
  }
  stepRobot(dt, y, D, pow) {
    const r = this.rb, go = this.opt.manual ? 0 : y('30');
    if (y('31') && !this.was.rr && r.err) { r.err = ''; r.done = false; r.expect = false; r.steps = r.hand ? this.seq(4) : this.seq(3); r.i = 0; r.cur = null; r.busy = true; r.homing = true; }
    this.was.rr = y('31');
    if (go && !this.was.go) r.wait = 0.03;
    this.was.go = go;
    if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0 && !r.busy) this.start(y('34') + 2 * y('35') + 4 * y('36'), D[200]); }
    if (r.done && this.live) { r.doneT += dt; if (!go && r.doneT > 0.1) r.done = false; }      // PLCが止まっている間は、完了の返事を出したまま待つ
    /* 運転許可（Y33）と動力がそろったときだけ動く。減速（Y37）で1/4の速さ */
    const tv = pow && y('33') ? (y('37') ? 0.25 : 1) : 0; r.ov += clamp(tv - r.ov, -(pow ? 4 : 9) * dt, 2.5 * dt);
    const q0 = r.q;
    if (r.busy && r.ov > 0) this.runStep(dt * r.ov);
    r.speed = r.q === q0 ? 0 : Math.max(...r.q.map((v, i) => Math.abs(v - q0[i]))) / dt;
    r.grip += clamp((r.grab ? 1 : 0) - r.grip, -6 * dt, 6 * dt);
    r.tcp = fk(r.q);
    if (r.hand) { const w = r.hand, g = Math.exp(-dt * 12); r.off.x *= g; r.off.z *= g; w.p.x = r.tcp.x + r.off.x; w.p.y = r.tcp.y + r.off.y; w.p.z = r.tcp.z + r.off.z; w.yaw *= g; put(w.q, mul(yawQ(w.yaw), w.f)); }
    else if (r.expect && r.busy && r.ov > 0) this.fail('運ぶ途中で、ワークがなくなりました');
    /* パレット交換 */
    const p = this.pallet, ex = y('32');
    if (ex && !this.was.ex && p.phase === 'in') { p.phase = 'out'; this.say('pallet'); }
    this.was.ex = ex;
    if (pow && p.phase === 'out') { p.off += dt / 1.9; if (p.off >= 1) { p.phase = 'new'; p.off = 1; for (const w of p.slots) this.kill(w); p.slots.fill(null); p.out++; } }
    else if (pow && p.phase === 'new') { p.off -= dt / 1.9; if (p.off <= 0) { p.off = 0; p.phase = 'in'; } }
    for (const w of this.parts) if (w.where === 'pal') this.palPose(w);
    /* ロボット役（学習）：X32の代わりに白ボタン */
    if (this.opt.manual) { const m = this.man, st = y('30'); if (st && m.busy && this.pb[3]) { m.busy = false; m.done = true; } if (!st) m.done = false; }
  }
  runStep(dt) {
    const r = this.rb; const s = r.steps[r.i];
    if (!s) { r.busy = false; if (r.homing) r.homing = false; else { r.done = true; r.doneT = 0; r.cycles++; } return; }
    if (!r.cur) {
      const c = { t: 0, T: 0 };
      if (s.k === 'j') { c.a = r.q.slice(); c.T = Math.max(0.12, ...s.q.map((v, i) => Math.abs(v - r.q[i]) * 1.875 / VMAX[i])); }
      if (s.k === 'l') { const p = fk(r.q); c.a = [p.x, p.y, p.z]; c.T = Math.max(0.2, Math.hypot(...s.p.map((v, i) => v - c.a[i])) * 1.875 / 1.15); }
      if (s.k === 'g') { c.T = 0.22; r.grab = !!s.on; this.say('grip', { on: s.on }); }
      if (s.k === 'c') { if (this.pallet.phase !== 'in') return this.fail('パレットがありません'); if (this.pallet.slots[s.n]) return this.fail(`置き位置${s.n}に、もうワークがあります`); }
      r.cur = c;
    }
    const c = r.cur; c.t += dt; const u = c.T ? Math.min(1, c.t / c.T) : 1, e = ease(u);
    if (s.k === 'j') r.q = s.q.map((v, i) => c.a[i] + (v - c.a[i]) * e);
    if (s.k === 'l') {
      const p = s.p.map((v, i) => c.a[i] + (v - c.a[i]) * e); r.q = ik(p[0], p[1], p[2]);
      if (s.pick && this.parts.some((w) => (w.where === 'free' || w.where === 'hand') && Math.hypot(w.p.x - p[0], w.p.z - p[2]) < 0.13 && w.p.y > TOP + 0.1 && w.p.y + 0.05 > p[1] - 0.07)) return this.fail('ハンドが、何かに当たりました');
    }
    if (u >= 1) { if (s.k === 'g') this.grasp(s); if (r.err) return; r.cur = null; r.i++; if (r.i >= r.steps.length) { r.busy = false; if (r.homing) r.homing = false; else { r.done = true; r.doneT = 0; r.cycles++; } } }
  }
  grasp(s) {
    const r = this.rb, t = fk(r.q);
    if (s.on) {
      const w = this.parts.find((p) => p.where === 'belt' && Math.hypot(p.p.x - t.x, p.p.z - t.z) < 0.05);
      if (!w) return this.fail('つかみそこねました（ワークがない）');
      w.where = 'grip'; r.hand = w; r.expect = true; r.off = V(w.p.x - t.x, w.p.y - t.y, w.p.z - t.z); w.yaw -= Math.round(w.yaw / (Math.PI / 2)) * (Math.PI / 2);
      return;
    }
    const w = r.hand; r.hand = null; r.expect = false; if (!w) return;
    if (s.fix) { this.n.fix++; w.where = 'free'; w.t = this.t; this.phys.free(w, V(0, -0.2, 0)); return; }
    this.rest(w, s.n); this.n.placed++; if (w.ng || w.face !== 'y') this.n.bad++; this.say('place', { w });
  }
  /* ---------------- センサ → 入力 ---------------- */
  sense() {
    const X = this.X, c = this.cut, set = (n, v) => { X[O(n)] = v && !c['X' + n] ? 1 : 0; };
    for (const n in EYES) { const e = this.eye[n], z = this.tape[n] ? BZ - 0.16 : this.look(EYES[n][0], TOP + EYES[n][1]); e.z = z; e.on = z != null && !c[n] ? 1 : 0; X[O(n.slice(1))] = e.on; }
    set('0', this.pb[0]); set('1', this.pb[1]); set('2', this.pb[2]); set('3', this.opt.manual ? 0 : this.pb[3]); set('4', this.sel);
    set('5', this.door < 0.04); set('6', this.curtain); set('7', !this.es);
    set('14', this.rej.ext > 0.97); set('15', this.rej.ext < 0.03); set('16', Math.floor(this.pos / (PITCH / 2)) & 1); set('17', this.canFeed());
    set('20', this.k); set('21', this.warn); set('22', this.zone); set('24', this.chute);
    const r = this.rb, m = this.man;
    if (this.opt.manual) { set('30', !m.busy && !m.done); set('31', m.busy); set('32', m.done); set('33', this.hands.some((h) => h.hold)); set('34', 0); } else { set('30', !r.busy && !r.done && !r.err); set('31', r.busy); set('32', r.done); set('33', !!r.hand); set('34', !!r.err); }
    set('35', this.pallet.phase === 'in'); set('36', r.q.every((v, i) => Math.abs(v - HOME[i]) < 0.01));
  }
  /* 奥から手前へ走る光が、最初に当たる所（z）。何もなければ null */
  look(x, y) {
    const z0 = BZ - 0.18, z1 = BZ + 0.2; let hit = null;
    for (const w of this.parts) {
      if (w.where === 'pal' || w.where === 'grip' || Math.abs(w.p.x - x) > 0.11 || Math.abs(w.p.y - y) > 0.12 || w.p.z < z0 - 0.1 || w.p.z > z1 + 0.1) continue;
      const iq = inv(w.q), o = rot(iq, V(x - w.p.x, y - w.p.y, z0 - w.p.z)), d = rot(iq, V(0, 0, z1 - z0)), hf = [HALF, w.h / 2, HALF], a = [o.x, o.y, o.z], b = [d.x, d.y, d.z]; let t0 = 0, t1 = 1;
      for (let i = 0; i < 3 && t0 <= t1; i++) { if (Math.abs(b[i]) < 1e-9) { if (Math.abs(a[i]) > hf[i]) t1 = -1; } else { let p = (-hf[i] - a[i]) / b[i], q = (hf[i] - a[i]) / b[i]; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); } }
      if (t0 <= t1) { const z = z0 + (z1 - z0) * t0; if (hit == null || z < hit) hit = z; }
    }
    const A = V(x, y, z0), B = V(x, y, z1);
    for (const h of this.hands) if (h.on && Math.abs(h.p.x - x) < 0.5 && (seg2(A, B, h.tip, h.p) < 0.0011 || seg2(A, B, h.p, h.el) < 0.0018)) { const z = clamp(Math.min(h.tip.z, h.p.z, h.el.z), z0, z1); if (hit == null || z < hit) hit = z; }
    return hit;
  }
}

export { O };
