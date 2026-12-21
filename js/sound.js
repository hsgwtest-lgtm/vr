// 音はすべてその場で合成（音声ファイルなし）。位置つきなので、鳴った方向から聞こえる
let ctx = null, master, noise;

export function startSound() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.6;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // 風
  const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
  const g = ctx.createGain(); g.gain.value = 0.05;
  wind.connect(f).connect(g).connect(master); wind.start();
}

export function setListener(p, fwd) {
  if (!ctx) return;
  const l = ctx.listener;
  if (l.positionX) {
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
    l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
  } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
}

function out(pos, volume, dur, ref = 1.5) {
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.01, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (pos) {
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.refDistance = ref;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    g.connect(p).connect(master);
  } else g.connect(master);
  return g;
}
function tone(pos, type, f0, f1, dur, vol, delay = 0) {
  if (!ctx) return;
  if (delay) { setTimeout(() => tone(pos, type, f0, f1, dur, vol), delay * 1000); return; }
  const o = ctx.createOscillator(), t = ctx.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(out(pos, vol, dur)); o.start(); o.stop(t + dur);
}

export const sfx = {
  grab: (p) => tone(p, 'sine', 420, 760, 0.09, 0.35),
  thud: (p, v) => tone(p, 'sine', 170, 60, 0.13, Math.min(0.5, v * 0.12)),
  can: (p, v) => {
    const vol = Math.min(0.3, v * 0.08), k = 0.9 + Math.random() * 0.25;
    tone(p, 'triangle', 1250 * k, 1180 * k, 0.22, vol);
    tone(p, 'triangle', 2130 * k, 2050 * k, 0.14, vol * 0.6);
  },
  warp: () => tone(null, 'sine', 300, 620, 0.14, 0.12),
  clear: () => [523, 659, 784, 1047].forEach((f, i) => tone(null, 'triangle', f, f, 0.4, 0.22, i * 0.11 + 0.001)),
  whale: (p) => {
    if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), pan = ctx.createPanner();
    pan.panningModel = 'HRTF'; pan.refDistance = 9;
    pan.positionX.value = p.x; pan.positionY.value = p.y; pan.positionZ.value = p.z;
    o.frequency.setValueAtTime(150, t);
    o.frequency.linearRampToValueAtTime(260, t + 1.1);
    o.frequency.linearRampToValueAtTime(120, t + 3);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.4, t + 0.7);
    g.gain.linearRampToValueAtTime(0, t + 3);
    o.connect(g).connect(pan).connect(master); o.start(); o.stop(t + 3.1);
  },
};
