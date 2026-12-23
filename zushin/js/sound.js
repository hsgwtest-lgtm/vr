// 音はすべてその場で合成する。怪獣や足音は、鳴った場所の方向から聞こえる
let ctx = null, master, music, noise, servo, servoGain, servoF, level = 0, step = 0, nextT = 0;

export function startSound() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  master = ctx.createGain(); master.gain.value = 0.75;
  master.connect(comp).connect(ctx.destination);
  music = ctx.createGain(); music.gain.value = 0.38; music.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // 腕のモーター音（腕の速さで高さと大きさが変わる）
  servo = ctx.createOscillator(); servo.type = 'sawtooth'; servo.frequency.value = 80;
  servoF = ctx.createBiquadFilter(); servoF.type = 'bandpass'; servoF.Q.value = 4; servoF.frequency.value = 400;
  servoGain = ctx.createGain(); servoGain.gain.value = 0;
  servo.connect(servoF).connect(servoGain).connect(master); servo.start();
  setInterval(schedule, 60);
}
export const pauseSound = (p) => { if (ctx) p ? ctx.suspend() : ctx.resume(); };
export const setMusic = (n) => { level = n; };
export function setServo(speed) {
  if (!ctx) return;
  const k = Math.min(1, speed / 40), t = ctx.currentTime;
  servoGain.gain.setTargetAtTime(k * 0.09, t, 0.05);
  servo.frequency.setTargetAtTime(70 + k * 90, t, 0.05);
  servoF.frequency.setTargetAtTime(300 + k * 1400, t, 0.05);
}
export function setListener(p, f) {
  const l = ctx?.listener;
  if (!l) return;
  if (l.positionX) {
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
    l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z;
  } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
}

function env(dest, t, vol, dur, attack = 0.006) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest);
  return g;
}
// 巨大な世界なので、音が届く距離も長めにする
function at(pos, ref = 18) {
  if (!pos) return master;
  const p = ctx.createPanner();
  p.panningModel = 'HRTF'; p.refDistance = ref; p.rolloffFactor = 0.7;
  p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
  p.connect(master);
  return p;
}
function osc(dest, type, f0, f1, dur, vol, t = ctx.currentTime, attack) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(env(dest, t, vol, dur, attack)); o.start(t); o.stop(t + dur + 0.03);
}
function hiss(dest, type, f0, f1, dur, vol, t = ctx.currentTime, attack) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; s.loop = true; f.type = type;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f).connect(env(dest, t, vol, dur, attack)); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
}

const raw = {
  step: (p) => { const d = at(p, 30); hiss(d, 'lowpass', 220, 60, 0.5, 1.4); osc(d, 'sine', 62, 28, 0.45, 1.1); osc(d, 'triangle', 240, 180, 0.12, 0.12); },
  punch: (p, k = 1) => { const d = at(p); hiss(d, 'lowpass', 2600, 120, 0.45, 1.3 * k); osc(d, 'sine', 120, 34, 0.35, 1.2 * k); osc(d, 'square', 330, 300, 0.18, 0.12 * k); },
  slam: (p) => { const d = at(p, 30); hiss(d, 'lowpass', 900, 50, 1.1, 1.6); osc(d, 'sine', 70, 22, 0.9, 1.3); },
  crumble: (p) => { const d = at(p, 30), t = ctx.currentTime; for (let i = 0; i < 4; i++) hiss(d, 'lowpass', 1500 - i * 250, 90, 0.7, 0.9, t + i * 0.16); },
  pop: (p) => { const d = at(p); hiss(d, 'bandpass', 1800, 300, 0.25, 0.9); osc(d, 'triangle', 500, 120, 0.2, 0.3); },
  roar: (p) => { const d = at(p, 40), t = ctx.currentTime; osc(d, 'sawtooth', 85, 150, 0.7, 0.55, t, 0.2); osc(d, 'sawtooth', 150, 70, 0.9, 0.5, t + 0.6); hiss(d, 'bandpass', 600, 300, 1.4, 0.7, t, 0.25); },
  screech: (p) => { const d = at(p); osc(d, 'square', 900, 1500, 0.35, 0.22); osc(d, 'square', 1300, 900, 0.3, 0.16, ctx.currentTime + 0.2); },
  charge: (p, dur = 1) => osc(at(p), 'sawtooth', 120, 900, dur, 0.35, ctx.currentTime, dur * 0.8),
  zap: (p) => { const d = at(p, 30); osc(d, 'sawtooth', 300, 60, 0.9, 0.6); hiss(d, 'highpass', 3000, 800, 0.8, 0.5); },
  shot: (p) => { const d = at(p); osc(d, 'square', 1400, 260, 0.14, 0.2); hiss(d, 'highpass', 6000, 2000, 0.1, 0.25); },
  beam: (p) => { const d = at(p); osc(d, 'sawtooth', 220, 55, 0.8, 0.6); osc(d, 'square', 880, 220, 0.6, 0.18); hiss(d, 'lowpass', 5000, 300, 0.8, 1.0); },
  guard: (p) => { const d = at(p); osc(d, 'triangle', 1900, 1700, 0.5, 0.4); osc(d, 'triangle', 1250, 1180, 0.6, 0.35); hiss(d, 'highpass', 5000, 3000, 0.2, 0.4); },
  hurt: () => { osc(master, 'sawtooth', 160, 40, 0.5, 0.5); hiss(master, 'lowpass', 1600, 100, 0.5, 0.9); },
  alarm: () => { const t = ctx.currentTime; [0, 0.25, 0.5].forEach((s) => { osc(master, 'square', 880, 880, 0.12, 0.12, t + s); osc(master, 'square', 660, 660, 0.12, 0.12, t + s + 0.12); }); },
  click: () => osc(master, 'square', 1200, 800, 0.05, 0.12),
  grab: (p) => { const d = at(p); osc(d, 'square', 300, 160, 0.12, 0.25); hiss(d, 'bandpass', 1200, 600, 0.1, 0.4); },
  servoKick: () => osc(master, 'sawtooth', 120, 260, 0.2, 0.05),
  boom: (p) => { const d = at(p, 50), t = ctx.currentTime; for (let i = 0; i < 6; i++) { hiss(d, 'lowpass', 2200, 60, 1.0, 1.4, t + i * 0.22); osc(d, 'sine', 120, 20, 0.9, 1.0, t + i * 0.22); } },
  wave: () => [392, 523, 659].forEach((f, i) => osc(master, 'triangle', f, f, 0.3, 0.22, ctx.currentTime + i * 0.1)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => osc(master, 'triangle', f, f, 0.55, 0.26, ctx.currentTime + i * 0.13)),
  lose: () => [440, 392, 330, 247].forEach((f, i) => osc(master, 'triangle', f, f * 0.98, 0.5, 0.26, ctx.currentTime + i * 0.2)),
};
export const sfx = Object.fromEntries(Object.entries(raw).map(([k, f]) => [k, (...a) => { if (ctx && ctx.state === 'running') f(...a); }]));

// 太鼓と金管っぽい和音の行進曲。level 0=待機 1=戦闘 2=ボス
const ROOT = [55, 55, 65.4, 49], CHORD = [0, 7, 12, 15];
function schedule() {
  if (ctx.state !== 'running') return;
  if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.05;
  while (nextT < ctx.currentTime + 0.16) {
    const s16 = 60 / (level > 1 ? 128 : 112) / 4, n = step % 16, root = ROOT[Math.floor(step / 16) % 4];
    if (level === 0 && n === 0) CHORD.forEach((c) => osc(music, 'triangle', root * 2 * 2 ** (c / 12), root * 2 * 2 ** (c / 12), s16 * 15, 0.035, nextT, 0.4));
    if (level > 0) {
      if (n === 0 || n === 6 || n === 10) osc(music, 'sine', 90, 38, 0.32, 0.9, nextT);           // 大太鼓
      if (n === 4 || n === 12) hiss(music, 'bandpass', 1500, 700, 0.12, 0.6, nextT);               // しめ太鼓
      if (n % 2 === 1) hiss(music, 'highpass', 7000, 6000, 0.03, 0.12, nextT);
      if (n % 4 === 0) osc(music, 'sawtooth', root, root, s16 * 3.5, 0.2, nextT);
      if (n === 0 || n === 8) CHORD.slice(0, level > 1 ? 4 : 3).forEach((c) => osc(music, 'sawtooth', root * 4 * 2 ** (c / 12), root * 4 * 2 ** (c / 12), s16 * 6, 0.045, nextT, 0.03));
      if (level > 1 && n % 2 === 0) { const f = root * 8 * 2 ** (CHORD[(step >> 1) % 4] / 12); osc(music, 'square', f, f, s16 * 1.5, 0.03, nextT); }
    }
    step++; nextT += s16;
  }
}
