// ステージの流れ。yield で「〜になるまで待つ」を書く
// G.spawn(種類, 方角, ずらし)  方角: N=海 E=東 W=西 S=南
export const STAGES = [
  {
    name: 'はじめての出撃', sub: '操縦の練習', time: 'dusk', music: 1,
    *script(G) {
      G.say('左スティックを前にたおすと歩く。光る輪まで進もう', 0);
      G.goal(0, -36);
      yield () => G.reached();
      G.say('右に練習用のまと。スティックを横にたおして右を向き、足もとへ腕を振りおろしてなぐろう', 0);
      [[7, -41], [8, -36], [7, -31]].forEach(([x, z]) => G.at('dummy', x, z, -Math.PI / 2));
      yield () => G.count('dummy') === 0;
      G.say('トリガーでビーム。にぎり続けてからはなすと強いビーム。海の風船を3つ撃とう', 0);
      [[-22, 24, -112], [0, 32, -125], [24, 22, -106]].forEach(([x, y, z]) => G.at('balloon', x, z, 0, y));
      yield () => G.count('balloon') === 0;
      G.say('両手を顔の前でそろえるとガード。前を向いて、砲台の弾を3回ふせごう', 0);
      G.turret(0, -100);
      yield () => G.stats.blocks >= 3;
      G.clearTurret();
      G.say('本物のカニが来た！ 近づいてグリップでつかみ、投げてみよう。なぐってもビームでもOK', 0);
      G.at('crab', 0, -62, Math.PI);
      yield () => G.hostiles() === 0;
      G.say('訓練完了！ ステージ2に進めるようになった', 3);
      yield G.sleep(3);
    },
  },
  {
    name: 'カニの大群', sub: '町のビルを守れ', time: 'dusk', music: 1,
    *script(G) {
      G.say('海からカニが上陸してくる。ビルをこわされる前にたおせ！', 4);
      [-45, -15, 15, 45].forEach((o) => G.spawn('crab', 'N', o));
      yield () => G.hostiles() === 0;
      yield G.sleep(2);
      G.say('東と西からも来るぞ。レーダー（左の画面）で場所を確かめよう', 4);
      [-60, 0, 60].forEach((o) => G.spawn('crab', 'E', o));
      [-30, 30, 90].forEach((o) => G.spawn('crab', 'W', o));
      yield () => G.hostiles() === 0;
      yield G.sleep(2);
      G.say('最後の群れ！ こぶしで地面をたたくと、まわりのカニをまとめてたおせる', 4);
      [-50, -20, 10, 40].forEach((o) => G.spawn('crab', 'N', o));
      [-40, 40].forEach((o) => G.spawn('crab', 'S', o));
      [-80, 20].forEach((o) => G.spawn('crab', 'E', o));
      yield () => G.hostiles() === 0;
    },
  },
  {
    name: '空から来る', sub: '鳥の怪獣をむかえうて', time: 'dusk', music: 1,
    *script(G) {
      G.say('鳥の怪獣は、つっこむ前に目が赤く光る。光ったらガード！', 4);
      for (let i = 0; i < 3; i++) G.spawn('bird', ['N', 'E', 'W'][i], 0);
      yield () => G.hostiles() === 0;
      yield G.sleep(2);
      G.say('カニと鳥が同時に来る。ガードではじいた鳥は、つかんで投げられる', 4);
      [-30, 0, 30, 60].forEach((o) => G.spawn('crab', 'N', o));
      G.spawn('bird', 'E', -40); G.spawn('bird', 'W', 40);
      yield () => G.hostiles() === 0;
      yield G.sleep(2);
      G.say('総攻撃だ！', 3);
      ['N', 'E', 'W', 'S'].forEach((s) => G.spawn('bird', s, 20));
      [-40, 20, 80].forEach((o) => G.spawn('crab', 'E', o));
      [-60, 0, 60].forEach((o) => G.spawn('crab', 'W', o));
      yield () => G.hostiles() === 0;
    },
  },
  {
    name: 'ドスン上陸', sub: '大型怪獣とのなぐり合い', time: 'dusk', music: 2,
    *script(G) {
      G.say('まずは先に来たカニを片づけよう', 3);
      [-50, 30].forEach((o) => G.spawn('crab', 'E', o));
      [-20, 60].forEach((o) => G.spawn('crab', 'W', o));
      yield () => G.hostiles() === 0;
      G.say('大型怪獣ドスンが上陸！ 腕をふりかぶったらガード。ふらついたら反撃だ', 5);
      G.spawn('dosun', 'N', 0);
      for (let i = 0; i < 3; i++) {
        yield G.sleep(16);
        if (G.count('dosun') === 0) break;
        G.spawn('crab', i % 2 ? 'E' : 'W', 30 - i * 30);
      }
      yield () => G.hostiles() === 0;
      yield G.sleep(2);
      G.say('残りの群れをたおせ！', 3);
      ['N', 'E', 'W'].forEach((s) => G.spawn('bird', s, 0));
      [-40, 0, 40, 80].forEach((o) => G.spawn('crab', 'N', o));
      yield () => G.hostiles() === 0;
    },
  },
  {
    name: '夜の総攻撃', sub: '暗い町を守りぬけ', time: 'night', music: 2,
    *script(G) {
      G.say('夜の海から、ドスンと鳥の群れ！', 4);
      G.spawn('dosun', 'N', -40);
      ['E', 'W', 'S'].forEach((s) => G.spawn('bird', s, 0));
      yield () => G.hostiles() === 0;
      yield G.sleep(2);
      G.say('町のあちこちにカニが出た！', 3);
      [-60, 40].forEach((o) => G.spawn('crab', 'E', o));
      [-40, 60].forEach((o) => G.spawn('crab', 'W', o));
      [-30, 30].forEach((o) => G.spawn('crab', 'S', o));
      G.spawn('bird', 'N', -50); G.spawn('bird', 'N', 50);
      yield () => G.hostiles() === 0;
      yield G.sleep(2);
      G.say('ドスンが2体！ 1体ずつ相手にしよう', 4);
      G.spawn('dosun', 'N', 50); G.spawn('dosun', 'E', -20);
      [-20, 20].forEach((o) => G.spawn('crab', 'W', o));
      yield () => G.hostiles() === 0;
    },
  },
  {
    name: '海のヌシ', sub: '最後の戦い', time: 'dusk', music: 2,
    *script(G) {
      G.say('海からヌシが現れた！ 体に光る結晶を4つこわせ', 5);
      G.at('nushi', 0, -270, 0);
      let n = 0;
      while (G.count('nushi') > 0) {
        yield G.sleep(22);
        if (G.count('nushi') > 0 && G.count('bird') < 2 && n++ < 6) G.spawn('bird', ['E', 'W'][n % 2], 0);
      }
      yield () => G.hostiles() === 0;
      G.say('ヌシをたおした！ 町に平和がもどった', 3);
      yield G.sleep(3);
    },
  },
  {
    name: 'エンドレス', sub: 'どこまで守れるか', time: 'night', music: 2, endless: true,
    *script(G) {
      for (let w = 1; ; w++) {
        G.say(`ウェーブ ${w}`, 2.5);
        const sides = ['N', 'E', 'W', 'S'];
        for (let i = 0; i < 2 + w; i++) G.spawn('crab', sides[(i + w) % 4], ((i * 37) % 160) - 80);
        for (let i = 0; i < Math.floor(w / 2); i++) G.spawn('bird', sides[(i * 3 + w) % 4], 0);
        if (w % 3 === 0) for (let i = 0; i < Math.ceil(w / 6); i++) G.spawn('dosun', i % 2 ? 'E' : 'N', 0);
        yield () => G.hostiles() === 0;
        G.heal(15);
        yield G.sleep(3);
      }
    },
  },
];
