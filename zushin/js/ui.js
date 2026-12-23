// 操縦席の画面に描くもの
import { FONT } from './fx.js';

const T = (g, s, x, y, size, color, bold = true, align = 'center') => { g.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
const bg = (g, w, h, c = '#151a26') => { g.fillStyle = c; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill(); };
function bar(g, x, y, w, k, color, label) {
  T(g, label, x, y, 22, '#9aa3b8', true, 'left');
  g.fillStyle = '#2a3142'; g.fillRect(x + 96, y - 11, w - 96, 22);
  g.fillStyle = k < 0.3 ? '#ff5a3c' : color; g.fillRect(x + 96, y - 11, (w - 96) * Math.max(0, Math.min(1, k)), 22);
}
// 長い文を画面の幅で折り返す
function wrap(g, text, x, y, maxW, size, color, lh = 1.35) {
  g.font = `bold ${size}px ${FONT}`;
  let line = '', yy = y;
  for (const ch of text) {
    if (g.measureText(line + ch).width > maxW) { T(g, line, x, yy, size, color); line = ''; yy += size * lh; }
    line += ch;
  }
  if (line) T(g, line, x, yy, size, color);
}

export function drawMain(s, S) {
  s.draw((g, w, h) => {
    bg(g, w, h);
    if (S.mode === 'menu') {
      const st = S.stage, locked = S.index > S.save.unlocked;
      T(g, `ステージ ${S.index + 1} / ${S.count}`, w / 2, 34, 24, '#76f0ff');
      T(g, st.name, w / 2, 86, 48, locked ? '#6a7080' : '#ffc857');
      T(g, locked ? '前のステージをクリアすると遊べる' : st.sub, w / 2, 136, 26, '#f3e3c8', false);
      const best = S.save.best[S.index];
      T(g, best ? `ベスト ${best.toLocaleString()}` : 'まだ記録なし', w / 2, 186, 28, '#9aa3b8');
      T(g, locked ? '◀ ▶ でステージを選ぶ' : '「出撃」を押して出発！', w / 2, 250, 30, locked ? '#6a7080' : '#ff8a5c');
      return;
    }
    if (S.mode === 'result') {
      T(g, S.won ? 'ステージクリア！' : S.endless ? '記録' : S.reason, w / 2, 44, 42, S.won ? '#ffc857' : '#ff8a5c');
      T(g, S.score.toLocaleString(), w / 2, 112, 72, '#f3e3c8');
      T(g, S.record ? 'ベスト更新！' : `ベスト ${(S.save.best[S.index] || 0).toLocaleString()}`, w / 2, 168, 26, '#76f0ff');
      [['たおした', `${S.stats.kills}`], ['ガード', `${S.stats.blocks}`], ['町の無事', `${Math.round(S.city)}%`]].forEach(([a, b], i) => {
        T(g, a, 90 + i * 166, 214, 22, '#9aa3b8', false); T(g, b, 90 + i * 166, 256, 40, '#f3e3c8');
      });
      return;
    }
    T(g, S.stage.name, 20, 30, 26, '#ffc857', true, 'left');
    T(g, S.score.toLocaleString(), w - 20, 30, 30, '#f3e3c8', true, 'right');
    wrap(g, S.objective || '', w / 2, 82, w - 40, 26, '#f3e3c8');
    bar(g, 20, 186, w - 40, S.hp / 100, '#ff8a5c', '機体');
    bar(g, 20, 226, w - 40, S.energy / 100, '#76f0ff', 'ビーム');
    bar(g, 20, 266, w - 40, S.city / 100, '#ffc857', '町');
  });
}

export function drawRadar(s, R, list, goal, range = 160) {
  s.draw((g, w, h) => {
    g.fillStyle = '#0f2a2a'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, 7); g.fill();
    g.strokeStyle = '#2f6a60'; g.lineWidth = 2;
    for (const r of [0.33, 0.66, 1]) { g.beginPath(); g.arc(w / 2, h / 2, (w / 2 - 6) * r, 0, 7); g.stroke(); }
    const c = Math.cos(R.yaw), sn = Math.sin(R.yaw), k = (w / 2 - 8) / range;
    // ロボの前が上。ワールド座標をロボから見た向きに回す
    const map = (x, z) => { const dx = x - R.pos.x, dz = z - R.pos.z; return [w / 2 + (dx * c - dz * sn) * k, h / 2 + (dx * sn + dz * c) * k]; };
    const [sx, sy] = map(R.pos.x, -150); // 海岸線
    g.save(); g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, 7); g.clip();
    g.strokeStyle = '#3f7fa0'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx - c * 400, sy - sn * 400); g.lineTo(sx + c * 400, sy + sn * 400); g.stroke();
    if (goal) { const [x, y] = map(goal.x, goal.z); g.strokeStyle = '#ffc857'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); }
    for (const e of list) {
      if (!e.alive) continue;
      let [x, y] = map(e.p.x, e.p.z);
      const dx = x - w / 2, dy = y - h / 2, d = Math.hypot(dx, dy), max = w / 2 - 12;
      if (d > max) { x = w / 2 + (dx / d) * max; y = h / 2 + (dy / d) * max; }
      const big = e.type === 'dosun' || e.type === 'nushi';
      g.fillStyle = big ? '#ff4ad8' : e.type === 'bird' ? '#ffb35a' : e.type === 'balloon' ? '#ffc857' : '#ff5a3c';
      g.beginPath(); g.arc(x, y, big ? 9 : 5, 0, 7); g.fill();
    }
    g.restore();
    g.fillStyle = '#76f0ff'; g.beginPath(); g.moveTo(w / 2, h / 2 - 11); g.lineTo(w / 2 + 8, h / 2 + 8); g.lineTo(w / 2 - 8, h / 2 + 8); g.fill();
    T(g, '海', sx, Math.max(20, Math.min(h - 20, sy - 12)), 18, '#5fa8c8');
  });
}

export function drawSide(s, S) {
  s.draw((g, w, h) => {
    bg(g, w, h);
    if (S.mode !== 'play') {
      T(g, 'そうさ', w / 2, 28, 24, '#76f0ff');
      ['歩く・曲がる：スティック', 'なぐる：腕を振る', 'ビーム：トリガー', 'ガード：両手を顔の前', 'つかむ：グリップ'].forEach((t, i) => T(g, t, w / 2, 70 + i * 38, 19, '#f3e3c8', false));
      return;
    }
    T(g, S.guard ? 'ガード中' : 'ガード', w / 2, 40, 30, S.guard ? '#76f0ff' : '#4a5060');
    T(g, 'コンボ', w / 2, 100, 22, '#9aa3b8');
    T(g, S.combo > 1 ? `×${S.combo}` : '−', w / 2, 146, 54, S.combo > 1 ? '#ffc857' : '#4a5060');
    T(g, `のこり ${S.left}`, w / 2, 214, 28, '#f3e3c8');
  });
}

export function drawBanner(s, text) {
  s.draw((g, w, h) => {
    if (!text) return;
    g.fillStyle = 'rgba(15,20,32,.82)'; g.beginPath(); g.roundRect(0, 8, w, h - 16, 20); g.fill();
    g.font = `bold 40px ${FONT}`;
    const two = g.measureText(text).width > w - 60;
    wrap(g, text, w / 2, two ? 50 : 75, w - 60, 40, '#f3e3c8', 1.25);
  });
}
