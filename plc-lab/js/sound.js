// 音：機械の音・合図はその場で合成し、鳴っている場所から聞こえるようにする。案内の声は voice/ の録音
let ctx = null, master = null, noise = null, loops = null, pack = null, index = null, talk = null, voiceOn = true, want = null;
export const S = { at: null };                                       // 案内ロボットの位置（声の出る所）

export function startSound() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try {
    ctx = new A(); const c = ctx.createDynamicsCompressor(); master = ctx.createGain(); master.gain.value = 0.8; master.connect(c).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loops = { belt: loop('sawtooth', 52, 210, [-1, 0.8, -1.15]), servo: loop('triangle', 260, 1500, [1.72, 1.2, -1.72]), buzz: loop('square', 1250, 2600, [-0.1, 1.2, -0.2], 0.9), hum: loop('sawtooth', 58, 120, [0, 4, -4], 6), back: loop('triangle', 190, 700, [-0.6, 1.2, -5.2], 2) };
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; n.loop = true; f.type = 'lowpass'; f.frequency.value = 240; g.gain.value = 0.028; n.connect(f).connect(g).connect(master); n.start(); loops.hum.g.gain.value = 0.011;
  } catch (e) { ctx = null; }
}
export const pauseSound = (p) => { if (ctx) (p ? ctx.suspend() : ctx.resume()).catch(() => {}); };
const ok = () => ctx && ctx.state === 'running';
function pan(p, ref = 1.4) { const n = ctx.createPanner(); n.panningModel = 'equalpower'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = 1.1; n.positionX.value = p[0] ?? p.x; n.positionY.value = p[1] ?? p.y; n.positionZ.value = p[2] ?? p.z; n.connect(master); return n; }
function loop(type, f, lp, p, ref) { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = lp; g.gain.value = 0; o.connect(b).connect(g).connect(pan(p, ref)); o.start(); return { o, g, b }; }
export function setListener(p, f, u) { const l = ctx?.listener; if (!l) return; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
const env = (d, t, v, a, r) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + r); g.connect(d); return g; };
function tone(d, type, f0, f1, dur, v, at = 0) { const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(env(d, t, v, 0.004, dur)); o.start(t); o.stop(t + dur + 0.05); }
function hiss(d, type, f, q, dur, v, at = 0) { const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(d, t, v, 0.002, dur)); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); }
const raw = {
  click: (p) => { const d = pan(p, 0.8); hiss(d, 'bandpass', 2600, 1.2, 0.02, 0.9); tone(d, 'square', 900, 500, 0.02, 0.05); },
  relay: (p) => { const d = pan(p, 2); hiss(d, 'bandpass', 3000, 2, 0.015, 1); hiss(d, 'bandpass', 800, 2, 0.04, 0.9); },
  trip: (p) => { const d = pan(p, 3); hiss(d, 'lowpass', 700, 0.7, 0.16, 1.8); tone(d, 'square', 210, 52, 0.22, 0.32); hiss(d, 'bandpass', 2400, 1, 0.05, 1.1, 0.03); },
  air: (p) => hiss(pan(p, 1.6), 'highpass', 3800, 0.5, 0.17, 0.4), thud: (p, v = 1) => { const d = pan(p, 1.2); hiss(d, 'lowpass', 260, 1, 0.08, Math.min(1.6, 0.35 * v)); tone(d, 'sine', 150, 70, 0.08, Math.min(0.6, 0.14 * v)); },
  grab: (p) => { const d = pan(p, 0.7); hiss(d, 'bandpass', 900, 0.8, 0.05, 0.5); }, plug: (p) => { const d = pan(p, 0.8); hiss(d, 'bandpass', 1800, 1.4, 0.03, 1); tone(d, 'triangle', 420, 640, 0.07, 0.3, 0.02); }, snap: (p) => { const d = pan(p, 0.9); hiss(d, 'bandpass', 2200, 1.5, 0.03, 1.3); tone(d, 'triangle', 700, 1050, 0.1, 0.3, 0.03); },
  lever: (p) => { const d = pan(p, 1); hiss(d, 'lowpass', 900, 1, 0.09, 1.2); tone(d, 'square', 180, 90, 0.08, 0.25); }, write: (p) => { const d = pan(p, 1.4); for (let i = 0; i < 5; i++) tone(d, 'square', 900 + i * 180, 900 + i * 180, 0.035, 0.09, i * 0.05); },
  link: (p) => { const d = pan(p, 1.4); for (let i = 0; i < 2; i++) tone(d, 'square', 1260 + i * 420, 1260 + i * 420, 0.035, 0.09, 0.05 + i * 0.05); }, off: (p) => { const d = pan(p, 1.4); for (let i = 0; i < 3; i++) tone(d, 'square', 760 - i * 190, 760 - i * 190, 0.05, 0.09, i * 0.07); },
  step: () => hiss(master, 'lowpass', 500, 0.8, 0.09, 0.35), ok: () => [659, 784, 988, 1319].forEach((f, i) => tone(master, 'triangle', f, f, 0.26, 0.17, i * 0.085)), no: () => { tone(master, 'triangle', 233, 230, 0.2, 0.16); tone(master, 'triangle', 196, 192, 0.3, 0.16, 0.16); }, hint: () => { tone(master, 'sine', 880, 880, 0.12, 0.1); tone(master, 'sine', 660, 660, 0.18, 0.1, 0.12); }, count: () => tone(master, 'triangle', 988, 988, 0.1, 0.15),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(master, 'triangle', f, f, 0.34, 0.18, i * 0.11)), reset: () => [784, 659, 523, 392, 523].forEach((f, i) => tone(master, 'triangle', f, f, 0.22, 0.16, i * 0.1)), tap: () => { tone(master, 'sine', 1200, 1000, 0.04, 0.12); },
};
export const sfx = Object.fromEntries(Object.entries(raw).map(([k, f]) => [k, (...a) => { if (ok()) try { f(...a); } catch (e) { /* 音が出なくても続ける */ } }]));
/* 回り続ける音 */
export function hum(v, r, b, back) { if (!ok()) return; const t = ctx.currentTime, L = loops; L.belt.g.gain.setTargetAtTime(Math.min(1, Math.abs(v) / 0.3) * 0.085, t, 0.08); L.belt.o.frequency.setTargetAtTime(36 + Math.abs(v) * 90, t, 0.1); L.servo.g.gain.setTargetAtTime(Math.min(1, r / 1.6) * 0.11, t, 0.04); L.servo.o.frequency.setTargetAtTime(180 + r * 170, t, 0.05); L.buzz.g.gain.setTargetAtTime(b ? 0.05 : 0, t, 0.008); L.back.g.gain.setTargetAtTime(0.012 + 0.012 * back, t, 0.1); L.back.o.frequency.setTargetAtTime(170 + back * 90, t, 0.1); }

/* ---- 案内の声 ---- */
export const setVoice = (v) => { voiceOn = v; if (!v) hush(); };
export function hush() { want = null; if (talk) { try { talk.stop(); } catch (e) { /* もう終わっている */ } talk = null; } }
export async function load() { if (pack) return pack; pack = Promise.all([fetch('voice/index.json').then((r) => (r.ok ? r.json() : Promise.reject())), fetch('voice/pack.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))]).then(([i, b]) => { index = i; return b; }).catch(() => { pack = null; return null; }); return pack; }
export async function speak(...texts) {
  hush(); if (!voiceOn || !ctx) return; const me = want = {}; const buf = await load(); if (!buf || want !== me) return;
  for (const t of texts) { const r = index[t]; if (!r) continue; let a; try { a = await ctx.decodeAudioData(buf.slice(r[0], r[0] + r[1])); } catch (e) { continue; } if (want !== me || !ok()) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = a; g.gain.value = 1.5; s.connect(g).connect(S.at ? pan(S.at, 2.4) : master); talk = s; await new Promise((q) => { s.onended = q; s.start(); }); if (want !== me) return; await new Promise((q) => setTimeout(q, 160)); }
}
