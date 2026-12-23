// 曲の譜面と楽器。tools/build-music.mjs が、これをブラウザーで鳴らして music/ のファイルに録音する
//   譜面の書き方：音名+オクターブ/長さ（16分音符いくつ分か）。「-」は休み
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = (s) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return 440 * 2 ** ((NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
const read = (s) => { const L = []; let at = 0; for (const w of s.trim().split(/[\s|]+/)) { const [n, l] = w.split('/'); if (n !== '-') L.push([at, hz(n), +l]); at += +l; } return { L, len: at }; };
const chords = (s) => s.trim().split(/\s+/).map((c) => c.split(',').map(hz));

const HERO = 'D4/6 A4/6 D5/4 | C5/3 Bb4/3 A4/2 F4/8 | G4/6 C5/6 E5/4 | D5/12 -/2 A4/2 | D5/6 G5/6 F5/4 | E5/3 D5/3 C5/2 D5/8 | C5/6 E5/6 G5/4 | A5/10 G5/2 F5/2 E5/2';
const HERO2 = 'F5/8 E5/4 D5/4 | C5/8 D5/2 E5/2 F5/4 | G5/8 F5/4 E5/4 | F5/6 E5/6 D5/4 | Bb4/8 D5/4 F5/4 | E5/8 G5/8 | F5/4 E5/4 D5/4 C#5/4 | D5/12 -/4';
const SONG = [
  { bpm: 96, bars: 16, mix: 0.62,       // 0 出撃広場：しずかに始まり、見上げるほど胸が高鳴る
    pad: chords('F3,A3,C4 G3,B3,D4 E3,G3,B3 A3,C4,E4 D3,F3,A3 G3,B3,D4 C3,E3,G3 C3,E3,G3 F3,A3,C4 G3,B3,D4 E3,G3,B3 A3,C4,E4 F3,A3,C4 G3,B3,D4 C3,F3,G3 C3,E3,G3'),
    harp: 1, bell: read('A4/4 C5/4 F5/8 | E5/4 D5/4 B4/8 | G4/4 B4/4 E5/8 | C5/12 B4/4 | A4/4 D5/4 F5/8 | D5/4 B4/4 G4/8 | E4/4 G4/4 C5/8 | G4/16 | A4/4 C5/4 F5/8 | G5/4 F5/4 D5/8 | E5/4 B4/4 G5/8 | E5/12 D5/4 | C5/4 A4/4 F5/8 | E5/4 D5/4 B4/8 | C5/16 | -/16'),
    horn: read('-/128 | F3/16 | G3/16 | E3/16 | A3/16 | F3/16 | G3/16 | C4/16 | C3/16'), drum: { k: 'x...............', s: '................', h: '' } },
  { bpm: 128, bars: 16, mix: 0.80,      // 1 戦い
    stab: chords('D3,F3,A3 Bb2,D3,F3 C3,E3,G3 D3,F3,A3 G3,Bb3,D4 Bb2,D3,F3 C3,E3,G3 A2,C#3,E3 D3,F3,A3 A2,C3,E3 C3,E3,G3 D3,F3,A3 Bb2,D3,F3 C3,E3,G3 A2,C#3,E3 D3,F3,A3'), bass: 'D2 Bb1 C2 D2 G1 Bb1 C2 A1 D2 A1 C2 D2 Bb1 C2 A1 D2'.split(' '), riff: 'x.xxx.x.x.xxx.xx',
    lead: read(HERO + ' | ' + HERO2), drum: { k: 'x..x..x.x..x..x.', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.xx' } },
  { bpm: 138, bars: 16, mix: 0.86,      // 2 大型怪獣
    stab: chords('D3,F3,G#3 D3,F3,A3 D3,F3,G#3 C#3,E3,G3 D3,F3,G#3 F3,G#3,C4 E3,G3,Bb3 A2,C#3,E3 D3,F3,A3 Bb2,D3,F3 C3,E3,G3 D3,F3,A3 G3,Bb3,D4 Bb2,D3,F3 C3,E3,G3 A2,C#3,E3'), ost: 'D2 D2 F2 D2 G#2 G2 F2 D2'.split(' '),
    low: read('D3/8 F3/8 | E3/6 F3/2 D3/8 | D3/8 G#3/8 | G3/12 -/4 | D3/8 F3/8 | G#3/6 G3/2 F3/8 | E3/8 G3/8 | A3/14 -/2'), lead: read('-/128 | ' + HERO), drum: { k: 'x.x...x.x.x...x.', s: '....x..x....x.x.', h: 'x.xxx.xxx.xxx.xx' } },
  { bpm: 146, bars: 24, mix: 0.90,      // 3 海のヌシ
    stab: chords('D3,F3,A3 D3,F3,A3 Bb2,D3,F3 Bb2,D3,F3 G3,Bb3,D4 G3,Bb3,D4 A2,C#3,E3 A2,C#3,E3 D3,F3,G#3 D3,F3,A3 Bb2,D3,F3 C3,E3,G3 G3,Bb3,D4 F3,A3,C4 E3,G3,Bb3 A2,C#3,E3 D3,F3,A3 Bb2,D3,F3 C3,E3,G3 D3,F3,A3 G3,Bb3,D4 Bb2,D3,F3 C3,E3,G3 A2,C#3,E3'), ost: 'D2 A2 D2 C3 D2 Bb2 A2 F2'.split(' '), pad: chords('D4,F4,A4 D4,F4,A4 D4,F4,Bb4 D4,F4,Bb4 D4,G4,Bb4 D4,G4,Bb4 C#4,E4,A4 C#4,E4,A4 D4,F4,G#4 D4,F4,A4 D4,F4,Bb4 C4,E4,G4 D4,G4,Bb4 C4,F4,A4 Bb3,E4,G4 A3,C#4,E4 D4,F4,A4 D4,F4,Bb4 C4,E4,G4 D4,F4,A4 D4,G4,Bb4 D4,F4,Bb4 C4,E4,G4 C#4,E4,A4'),
    low: read('-/128 | D3/8 G#3/8 | A3/16 | F3/8 Bb3/8 | G3/16 | D3/6 G3/6 Bb3/4 | A3/16 | G3/6 E3/6 Bb3/4 | A3/16'), lead: read('-/128 | -/128 | ' + HERO), drum: { k: 'x.xx..x.x.xx..x.', s: '....x.......x.xx', h: 'x.xxx.xxx.xxx.xx' } },
];
export const COUNT = SONG.length;

/* 小節ごとに録音し、輪になった長い録音へ重ねていく。終わりの余いんは頭へ回りこむので、切れ目なくくり返せる */
export async function record(n, rate) {
  const S = SONG[n], s16 = 60 / S.bpm / 4, N = Math.round(S.bars * 16 * s16 * rate), sum = [0, 1, 2, 3].map(() => new Float32Array(N));
  for (let b = 0; b < S.bars; b += 2) await Promise.all([b, b + 1].map(async (k) => { if (k >= S.bars) return; const buf = await bar(S, n, k, s16, rate), at = Math.round(k * 16 * s16 * rate); for (let c = 0; c < 4; c++) { const d = buf.getChannelData(c), o = sum[c]; for (let i = 0; i < d.length; i++) o[(at + i) % N] += d[i]; } }));
  /* 仕上げ：ひびきと音量のならし。2周鳴らして2周目を使う */
  const X = new OfflineAudioContext(2, N * 2, rate), mk = (a, b) => { const q = X.createBuffer(2, N, rate); q.copyToChannel(sum[a], 0); q.copyToChannel(sum[b], 1); const s = X.createBufferSource(); s.buffer = q; s.loop = true; s.start(); return s; }, out = X.createGain(); out.gain.value = S.mix; const comp = X.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; out.connect(comp).connect(X.destination); mk(0, 1).connect(out);
  const ir = X.createBuffer(2, Math.round(rate * 1.6), rate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let p = 0; for (let i = 0; i < d.length; i++) { p += (Math.random() * 2 - 1 - p) * 0.42; d[i] = p * Math.exp(-i / rate * 4); } } const rev = X.createConvolver(), wet = X.createGain(); rev.buffer = ir; wet.gain.value = 0.34; mk(2, 3).connect(rev).connect(wet).connect(out);
  const full = await X.startRendering(); return [0, 1].map((c) => full.getChannelData(c).slice(N, N * 2));
}
function bar(S, n, b, s16, rate) {
  const X = new OfflineAudioContext(4, Math.ceil((16 * s16 + 3.4) * rate), rate), join = X.createChannelMerger(4); X.destination.channelInterpretation = 'discrete'; join.connect(X.destination); const s0 = b * 16, at = (s) => (s - s0) * s16, here = (P) => P.L.filter(([s]) => s >= s0 && s < s0 + 16);
  const nb = X.createBuffer(1, rate, rate), nd = nb.getChannelData(0); for (let i = 0; i < rate; i++) nd[i] = Math.random() * 2 - 1;
  const bus = (pan, send) => { const g = X.createGain(), p = X.createStereoPanner(), sp = X.createChannelSplitter(2); p.pan.value = pan; g.connect(p).connect(sp); sp.connect(join, 0, 0); sp.connect(join, 1, 1); if (send) { const w = X.createGain(), s2 = X.createChannelSplitter(2); w.gain.value = send; p.connect(w).connect(s2); s2.connect(join, 0, 2); s2.connect(join, 1, 3); } return g; };
  const env = (d, t, v, a, h, r) => { const g = X.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, h)); g.gain.linearRampToValueAtTime(0, t + Math.max(a, h) + r); g.connect(d); return g; };
  const osc = (d, type, f, t, e, det = 0) => { const o = X.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(d); o.start(t); o.stop(e); return o; };
  const B = { lead: bus(0.08, 0.5), low: bus(-0.12, 0.4), stab: bus(0.28, 0.3), pad: bus(-0.2, 0.6), bass: bus(0, 0), harp: bus(-0.35, 0.7), bell: bus(0.3, 0.9), drum: bus(0, 0.12), hat: bus(0.2, 0) };
  const brass = (d, f, t, l, v, bright = 1) => { const lp = X.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8; lp.frequency.setValueAtTime(f * 1.4, t); lp.frequency.linearRampToValueAtTime(Math.min(6000, f * 5.5 * bright), t + 0.05); lp.frequency.linearRampToValueAtTime(f * 3 * bright, t + 0.05 + l * 0.7); const g = env(d, t, v, 0.028, l * 0.9, 0.09); lp.connect(g); const e = t + l + 0.2; for (const dt of [-7, 6]) { const o = osc(lp, 'sawtooth', f, t, e, dt); if (l > 0.5) { const m = X.createOscillator(), mg = X.createGain(); m.frequency.value = 5.4; mg.gain.setValueAtTime(0, t); mg.gain.linearRampToValueAtTime(11, t + l); m.connect(mg).connect(o.detune); m.start(t); m.stop(e); } } };
  const noise = (d, type, f, q, t, v, r) => { const s = X.createBufferSource(); s.buffer = nb; s.loop = true; const k = X.createBiquadFilter(); k.type = type; k.frequency.value = f; k.Q.value = q; const g = X.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + r); s.connect(k).connect(g).connect(d); s.start(t, Math.random() * 0.8); s.stop(t + r + 0.02); };
  const kick = (t, v) => { const o = X.createOscillator(), g = X.createGain(); o.frequency.setValueAtTime(128, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.13); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42); o.connect(g).connect(B.drum); o.start(t); o.stop(t + 0.45); noise(B.drum, 'lowpass', 900, 0.5, t, v * 0.35, 0.05); };
  const snare = (t, v) => { noise(B.drum, 'bandpass', 1900, 0.6, t, v, 0.17); osc(env(B.drum, t, v * 0.5, 0.002, 0.01, 0.09), 'triangle', 196, t, t + 0.12); };
  for (const [k, v, br] of [['lead', 0.20, 1], ['low', 0.26, 0.8], ['horn', 0.10, 0.6]]) if (S[k]) for (const [s, f, l] of here(S[k])) { brass(B[k === 'horn' ? 'low' : k], f, at(s), l * s16, v, br); if (k === 'lead') brass(B.stab, f / 2, at(s), l * s16, v * 0.45, 0.7); }
  if (S.pad) for (const f of S.pad[b]) { const lp = X.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = n ? 1500 : 900; const l = 16 * s16, g = env(B.pad, 0, n ? 0.035 : 0.055, 0.35, l * 0.95, 0.5); lp.connect(g); osc(lp, 'sawtooth', f, 0, l + 0.6, -5); osc(lp, 'sawtooth', f * 2, 0, l + 0.6, 7); }
  if (S.harp) for (let i = 0; i < 8; i++) { const f = S.pad[b][[0, 1, 2, 1, 0, 2, 1, 2][i]] * (i > 3 ? 4 : 2), t = i * 2 * s16, g = X.createGain(); g.gain.setValueAtTime(0.10, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.75); g.connect(B.harp); osc(g, 'triangle', f, t, t + 0.8); }
  if (S.stab) for (const s of [0, 3, 6, 10, 12]) for (const f of S.stab[b]) brass(B.stab, f * 2, s * s16, s16 * (s === 0 ? 2.4 : 1.3), 0.042, 0.8);
  if (S.bass) for (let i = 0; i < 16; i++) if (S.riff[i] === 'x') { const t = i * s16, g = env(B.bass, t, 0.24, 0.006, s16 * 0.7, 0.05), lp = X.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620; lp.connect(g); osc(lp, 'sawtooth', hz(S.bass[b]) * (i % 8 === 6 ? 2 : 1), t, t + s16 + 0.1); osc(lp, 'square', hz(S.bass[b]), t, t + s16 + 0.1, 4); }
  if (S.ost) for (let i = 0; i < 8; i++) { const t = i * 2 * s16, g = env(B.bass, t, 0.27, 0.006, s16 * 1.5, 0.05), lp = X.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; lp.connect(g); const f = hz(S.ost[i]); osc(lp, 'sawtooth', f, t, t + s16 * 2 + 0.1); osc(lp, 'sawtooth', f * 2, t, t + s16 * 2 + 0.1, 8); }
  for (let i = 0; i < 16; i++) { const t = i * s16, fill = n > 0 && b % 8 === 7 && i > 9; if (S.drum.k[i] === 'x') kick(t, n ? (i % 8 ? 0.55 : 0.85) : 0.4); if (S.drum.s[i] === 'x' || fill) snare(t, fill ? 0.12 + (i - 9) * 0.035 : 0.30); if (S.drum.h[i] === 'x') noise(B.hat, 'highpass', 7600, 0.7, t, i % 4 ? 0.05 : 0.09, 0.045); }
  if (b % 8 === 0 && n) noise(B.hat, 'highpass', 4800, 0.5, 0, 0.20, 1.5);
  if (S.bell) for (const [s, f, l] of here(S.bell)) for (const [m, v, r] of [[1, 0.11, 1], [2.01, 0.035, 0.6], [4.1, 0.012, 0.3]]) { const t = at(s), g = X.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0006, t + Math.min(2.4, l * s16 + 0.9) * r); g.connect(B.bell); osc(g, 'sine', f * 2 * m, t, t + 2.5); }
  return X.startRendering();
}
