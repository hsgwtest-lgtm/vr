// ステージの流れ。yield で「〜になるまで待つ」を書く
//   G.wave([[種類, 方角, ずらし], …], 間かく)  方角: N=海 E=東 W=西 S=南（正面は海）
//   G.tell(せりふ, 絵, 進み具合の関数, 全部の数)
export const STAGES = [
  {
    name: 'はじめての出撃', sub: '操縦の訓練', foe: 'target', time: 'morning', music: 1, most: 1, start: [0, 2],
    *script(G) {
      G.tell('t_walk', 'walk'); G.goal(0, -34); yield () => G.reached();
      G.tell('t_turn', 'turn'); G.at('target', 14, -34, -Math.PI / 2); yield () => G.facing(14, -34, 0.45) || !G.count('target');
      G.tell('t_punch', 'punch', () => 3 - G.count('target'), 3); G.at('target', 11.5, -44, -0.9); G.at('target', 11.5, -24, -2.3); yield () => G.count('target') === 0;
      G.tell('t_low', 'low', () => 2 - G.count('dummy'), 2); G.at('dummy', G.ahead(9, -4).x, G.ahead(9, -4).z, 0); G.at('dummy', G.ahead(9, 4).x, G.ahead(9, 4).z, 0); yield () => G.count('dummy') === 0;
      G.tell('t_beam', 'beam', () => 3 - G.count('balloon'), 3); [[-26, 36, -104], [4, 44, -118], [30, 38, -100]].forEach(([x, y, z]) => G.at('balloon', x, z, 0, y)); yield () => G.count('balloon') === 0;
      G.tell('t_big', 'charge', () => 3 - G.count('balloon'), 3); [[-9, 40, -112], [0, 40, -112], [9, 40, -112]].forEach(([x, y, z]) => G.at('balloon', x, z, 0, y)); yield () => G.count('balloon') === 0;
      const b0 = G.stats.blocks; G.tell('t_guard', 'guard', () => Math.min(3, G.stats.blocks - b0), 3); G.turret(0, -62); yield () => G.stats.blocks - b0 >= 3; G.clearTurret(); yield G.sleep(1.2);
      const p = G.ahead(26, 0); G.tell('t_grab', 'grab'); G.at('crab', p.x, p.z, 0); let told = 0; yield () => { if (!told && G.holding()) { told = 1; G.tell('t_throw', 'throw'); } return G.hostiles() === 0; };
      const r0 = G.stats.rocket; G.tell('t_rocket', 'rocket'); yield () => { if (G.count('target')) return false; if (G.stats.rocket > r0) return true; const q = G.ahead(40, 0); G.at('target', q.x, q.z, Math.atan2(G.pos.x - q.x, G.pos.z - q.z)); return false; };      // なぐって壊したときは、もう1つ出す
      G.tell('t_end', 'clear'); yield G.sleep(3.2);
    },
  },
  {
    name: 'カニの大群', sub: '町のビルを守れ', foe: 'crab', time: 'dusk', music: 1, most: 1, start: [20, -40],
    *script(G) {
      G.tell('c1', 'crab'); G.wave([['crab', 'N', 20], ['crab', 'N', -20], ['crab', 'N', 58], ['crab', 'N', -48]], 1.4); yield G.cleared;
      yield G.sleep(1.5); G.tell('c2', 'crab'); G.wave([['crab', 'E', -60], ['crab', 'E', -20], ['crab', 'W', -30], ['crab', 'E', 20], ['crab', 'W', 20], ['crab', 'W', -70]], 2.2); yield G.sleep(9); G.tip('c_horn'); yield G.cleared;
      yield G.sleep(1.5); G.tell('c3', 'slam'); G.wave([['crab', 'N', 14], ['crab', 'N', 20], ['crab', 'N', 26], ['crab', 'S', -20], ['crab', 'S', 20], ['crab', 'E', -20], ['crab', 'W', 20], ['crab', 'N', -60], ['crab', 'N', 60]], 1.1); yield G.cleared;
    },
  },
  {
    name: '空から来る', sub: '鳥の怪獣をむかえうて', foe: 'bird', time: 'evening', music: 1, most: 1, start: [20, -20],
    *script(G) {
      G.tell('b1', 'bird'); G.wave([['bird', 'N', 0], ['bird', 'E', -60]], 5); yield G.cleared;
      yield G.sleep(1.5); G.tell('b2', 'just'); G.wave([['crab', 'N', -30], ['crab', 'N', 10], ['bird', 'W', -40], ['crab', 'N', 50], ['bird', 'E', -40]], 2.4); yield G.cleared;
      yield G.sleep(1.5); G.tell('b3', 'bird'); G.wave([['bird', 'N', -40], ['crab', 'E', -40], ['bird', 'N', 60], ['crab', 'E', 20], ['crab', 'W', -60], ['bird', 'E', 0], ['crab', 'W', 0], ['bird', 'W', 0], ['crab', 'W', 60]], 2); yield G.cleared;
    },
  },
  {
    name: 'ドスン上陸', sub: '大型怪獣とのなぐり合い', foe: 'dosun', time: 'dusk', music: 2, most: 1, start: [20, -60],
    *script(G) {
      G.music(1); G.tell('d0', 'crab'); G.wave([['crab', 'E', -60], ['crab', 'W', -60], ['crab', 'E', -20]], 1.5); yield G.cleared;
      yield G.sleep(1); G.music(2); G.wave([['dosun', 'N', 20]], 0); yield G.sleep(1.4); G.tell('d1', 'dosun'); yield G.sleep(7); G.tell('d2', 'guard');
      for (let i = 0; i < 3 && G.count('dosun'); i++) { const end = G.sleep(18); yield () => end() || !G.count('dosun'); if (G.count('dosun')) G.wave([['crab', i % 2 ? 'E' : 'W', -40 + i * 30]], 0); }
      yield () => !G.count('dosun'); G.tell('d3', 'clear'); G.music(1); yield G.sleep(4);
      G.tell('d4', 'bird'); G.wave([['bird', 'N', 0], ['crab', 'N', -30], ['crab', 'N', 40], ['bird', 'E', 0], ['crab', 'N', 0], ['crab', 'E', 40], ['bird', 'W', 0]], 1.8); yield G.cleared;
    },
  },
  {
    name: '夜の総攻撃', sub: '町の明かりを守りぬけ', foe: 'dosun', time: 'night', music: 2, most: 2, start: [-20, -60],
    *script(G) {
      G.tell('n1', 'dosun'); G.wave([['dosun', 'N', -20], ['bird', 'E', 0], ['bird', 'W', 0]], 6); yield G.cleared;
      yield G.sleep(2); G.tell('n2', 'crab'); G.wave([['crab', 'E', -60], ['crab', 'W', 60], ['crab', 'S', -20], ['bird', 'N', -50], ['crab', 'S', 60], ['crab', 'E', 20], ['bird', 'N', 50], ['crab', 'W', -20]], 1.8); yield G.cleared;
      yield G.sleep(2); G.heal(20); G.tell('n3', 'dosun'); G.wave([['dosun', 'N', 60], ['crab', 'W', 0], ['dosun', 'N', -60], ['crab', 'E', 0]], 7); yield G.cleared;
    },
  },
  {
    name: '海のヌシ', sub: '最後の戦い', foe: 'nushi', time: 'storm', music: 2, most: 1, start: [20, -118],
    *script(G) {
      G.music(0); G.tell('s1', 'nushi'); yield G.sleep(3); G.at('nushi', 20, -202, 0); yield G.sleep(1.5); G.music(3); G.tell('s2', 'nushi'); yield G.sleep(6.5); G.tell('s3', 'crystal', () => G.broken(), 4);
      let end = G.sleep(26), n = 0; yield () => { if (end() && G.count('nushi') && G.count('bird') < 1 && n < 5) { G.wave([['bird', n % 2 ? 'E' : 'W', -100]], 0); n++; end = G.sleep(30); } return !G.count('nushi'); };
      G.music(0); G.sweep(); G.sky('dawn', 7); yield G.sleep(2.5); G.tell('s6', 'dawn'); yield G.sleep(5.5);
    },
  },
  {
    name: 'エンドレス', sub: 'どこまで守れるか', foe: 'all', time: 'dusk', music: 2, most: 1, start: [20, -40], endless: true,
    *script(G) {
      const sky = ['dusk', 'evening', 'night', 'storm', 'dawn', 'morning'], S4 = ['N', 'E', 'W', 'S']; G.tell('e1', 'crab'); yield G.sleep(2.5);
      for (let w = 1; ; w++) {
        G.waveNo(w); G.most(1 + Math.floor(w / 4)); if (w > 1) { G.sky(sky[(w - 1) % 6], 5); G.tell('e2', w % 3 ? 'crab' : 'dosun'); }
        const L = []; for (let i = 0; i < 2 + w; i++) L.push(['crab', S4[(i + w) % 4], ((i * 37) % 130) - 65]); for (let i = 0; i < Math.floor((w + 1) / 2); i++) L.splice(i * 3 + 1, 0, ['bird', S4[(i * 3 + w) % 4], 0]); if (w % 3 === 0) for (let i = 0; i < Math.ceil(w / 6); i++) L.splice(i * 2, 0, ['dosun', 'N', i % 2 ? 60 : -20 + (w % 2) * 40]);
        G.wave(L, Math.max(0.8, 2.2 - w * 0.1)); yield G.cleared; G.repair(12); if (w % 2 === 0) { G.heal(25); G.tell('e3', 'clear'); } yield G.sleep(2.8);
      }
    },
  },
];
