// 効果音と音楽。すべてその場で合成し、敵の音は敵のいる方向から鳴らす
let ctx = null, master, music, noise, level = 0, step = 0, nextT = 0;

export function startSound() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  master = ctx.createGain(); master.gain.value = 0.7;
  master.connect(comp).connect(ctx.destination);
  music = ctx.createGain(); music.gain.value = 0.42; music.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(schedule, 60);
}
export const pauseSound = (p) => { if (ctx) p ? ctx.suspend() : ctx.resume(); };
export const setMusic = (n) => { level = n; };

export function setListener(p, f) {
  const l = ctx?.listener;
  if (!l) return;
  if (l.positionX) {
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
    l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z;
  } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
}

function env(dest, t, vol, dur) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest);
  return g;
}
function at(pos) {
  if (!pos) return master;
  const p = ctx.createPanner();
  p.panningModel = 'HRTF'; p.refDistance = 5; p.rolloffFactor = 0.8;
  p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
  p.connect(master);
  return p;
}
function osc(dest, type, f0, f1, dur, vol, t = ctx.currentTime) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(env(dest, t, vol, dur)); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(dest, type, f0, f1, dur, vol, t = ctx.currentTime) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = type;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f).connect(env(dest, t, vol, dur)); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02);
}

const raw = {
  shot: (p) => { const d = at(p); osc(d, 'square', 620, 90, 0.1, 0.16); hiss(d, 'lowpass', 5200, 500, 0.12, 0.5); osc(d, 'sine', 170, 48, 0.13, 0.55); },
  empty: () => osc(master, 'square', 1500, 900, 0.03, 0.08),
  reload: () => { const t = ctx.currentTime; osc(master, 'square', 700, 380, 0.04, 0.14, t); osc(master, 'square', 520, 1250, 0.06, 0.16, t + 0.09); },
  tick: (p) => osc(at(p), 'triangle', 1900, 1300, 0.07, 0.4),
  burst: (p, combo = 0) => {
    const d = at(p);
    hiss(d, 'lowpass', 3800, 160, 0.4, 0.9); osc(d, 'sine', 210, 40, 0.3, 0.8);
    osc(d, 'triangle', 523 * 2 ** (Math.min(12, combo) / 12), 520 * 2 ** (Math.min(12, combo) / 12), 0.2, 0.35); // 続けて当てるほど音が上がる
  },
  charge: (p) => osc(at(p), 'sine', 420, 980, 0.42, 0.35),
  spit: (p) => osc(at(p), 'sawtooth', 460, 150, 0.16, 0.32),
  dart: (p) => { const d = at(p); osc(d, 'sawtooth', 1250, 760, 0.35, 0.4); osc(d, 'sawtooth', 1290, 790, 0.35, 0.3); },
  appear: (p) => osc(at(p), 'triangle', 330, 660, 0.18, 0.4),
  graze: (p) => hiss(at(p), 'bandpass', 700, 2600, 0.22, 0.6),
  hurt: () => { osc(master, 'sawtooth', 190, 45, 0.4, 0.42); hiss(master, 'lowpass', 900, 120, 0.35, 0.7); },
  rumble: (p) => { hiss(at(p), 'lowpass', 90, 240, 0.95, 2.2); osc(at(p), 'sawtooth', 38, 62, 1.8, 0.8); },
  boom: (p) => { const d = at(p), t = ctx.currentTime; for (let i = 0; i < 5; i++) { hiss(d, 'lowpass', 2600, 80, 0.8, 1.3, t + i * 0.17); osc(d, 'sine', 160, 28, 0.7, 1.1, t + i * 0.17); } },
  wave: () => [392, 523, 659].forEach((f, i) => osc(master, 'triangle', f, f, 0.28, 0.25, ctx.currentTime + i * 0.1)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => osc(master, 'triangle', f, f, 0.5, 0.28, ctx.currentTime + i * 0.12)),
  lose: () => [440, 392, 330, 262].forEach((f, i) => osc(master, 'triangle', f, f * 0.98, 0.45, 0.28, ctx.currentTime + i * 0.18)),
};
export const sfx = Object.fromEntries(Object.entries(raw).map(([k, f]) => [k, (...a) => { if (ctx && ctx.state === 'running') f(...a); }]));

// 進むほど楽器が増えていく音楽（Dマイナー）
const BASS = [73.4, 73.4, 58.3, 65.4], ARP = [0, 7, 12, 15, 12, 7, 19, 15];
function schedule() {
  if (ctx.state !== 'running') return;
  if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
  while (nextT < ctx.currentTime + 0.16) {
    const s16 = 60 / (level > 2 ? 132 : 122) / 4, root = BASS[Math.floor(step / 16) % 4], n = step % 16;
    if (level > 0) {
      if (n % 4 === 2 || n === 0 || n === 11) osc(music, 'sawtooth', root, root * 0.99, s16 * 1.6, 0.22, nextT);
      if (n % 4 === 0) osc(music, 'sine', 130, 42, 0.14, 0.75, nextT);
      if (n % 2 === 0) hiss(music, 'highpass', 8000, 7000, 0.04, n % 4 === 2 ? 0.2 : 0.09, nextT);
      if (level > 1) { const f = root * 4 * 2 ** (ARP[step % 8] / 12); osc(music, 'triangle', f, f, s16 * 1.5, 0.13, nextT); }
      if (level > 1 && n % 8 === 4) hiss(music, 'bandpass', 1900, 1200, 0.13, 0.55, nextT);
      if (level > 2 && n % 4 === 0) { const f = root * 8 * 2 ** (ARP[(step >> 2) % 8] / 12); osc(music, 'square', f, f, s16 * 3, 0.05, nextT); }
    }
    step++; nextT += s16;
  }
}
