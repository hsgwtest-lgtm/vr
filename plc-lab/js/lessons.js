// 学習モード：VRで体を使って学ぶ14課。1歩ごとに「聞く → やる → できたら次へ」
//   決まり：番号の順にむずかしくする。はじめて出る記号・命令・言葉は、その歩の say で説明してから使う。1歩に新しい物は2つまで。
//   まちがいブロックにも、まだ習っていない物は混ぜない（どれも tools/check.mjs が、学習を実際に進めて調べる）
//   say：話すこと　do：やること　teach：この歩で教えることば（words.js）　card：盤の見出しの下に「新しく習うこと」として大きく描くことば
//   at：立つ所　look：光らせる場所（押す順があるときは、進みぐあいで変える）　safe：動力が切れていてよい歩　meter：天井の表示板に出す信号　both：2つのボタンを同時に押す歩　memo：記憶の札を見せる
//   board：盤の回路。tpl の LDQ・ANQ・ORQ・OUTQ が空いた所、put はもう差してあるブロック、names は番号の呼び名、base は盤に出さない回路で more はその説明
//     link：前の歩の回路に足す（つないだまま。差せば、その場で効く）　write：はじめから書き込んである　どちらもなければ、新しい回路（レバーを下げるまで、PLCは止まっている）
//     盤に見えている回路と、動いている回路が、ちがってはいけない（tools/check.mjs が、でたらめに操作して調べる）
//   fits：差すだけの歩（レバーは次の歩）　make：盤を変えずにレバーを下げる歩　any：回路がどうなっていても進める歩
//   set：始めるときの準備　tick：10msごとの見張り（m はその歩だけの覚え書き）　done：できたか　hint：困ったときの一言
import { S, BELT, TABLE } from './layout.js';

const at = (w) => w.p.x - BELT.x0;
const near = (g, x, z, r) => Math.hypot(g.body.x - x, g.body.z - z) < r;
const once = (f) => ({ tick: (g, m) => { if (f(g, m)) m.ok = 1; }, done: (g, m) => m.ok });
const hold = (f, ms) => ({ tick: (g, m) => { m.t = f(g) ? (m.t || 0) + 10 : 0; }, done: (g, m) => m.t >= ms });
const pressed = (n) => once((g) => g.on(n));
/* 起動で動き、停止で止まる */
const runStop = (n) => once((g, m) => { if (g.on(n) && !g.on('X0')) m.a = 1; return m.a && g.on('X1') && !g.on(n); });
/* 止まったラインを、動かし直すときに押すボタン */
const RUN = (g) => (g.on('M90') || !g.sim.plant.k ? 'X2' : 'X0');
const built = { done: (g) => g.board.on && g.board.right };
const fits = { fits: 1, done: (g) => g.board.right };
/* 試す歩で、回路が止まっている・変わっているとき */
export const STOPPED = 'PLCが止まっています。赤いレバーを下げましょう', CHANGED = '回路を替えましたね。もとのブロックに戻すと、先へ進めます';
/* 学習の途中で、うっかり動力を切ってしまったとき。盤では動くはずの物が、なぜ動かないのかを伝える */
export const POWER = {
  es: '非常停止が押されていて、機械が動きません。つかんで回し、もとに戻しましょう', door: '柵の扉が開いていて、機械が動きません。扉を閉めましょう', cut: '赤いコネクタが抜けていて、機械が動きません。差し直しましょう',
  curtain: '赤いレーザーがさえぎられて、機械が動きません。手や体を引きましょう', zone: '柵の中に人がいるので、機械が動きません。外へ出ましょう', reset: '動力が切れたままで、機械が動きません。黄色のリセットを押しましょう',
  live: 'Y10がONのままなので、黄色のリセットを押すと、すぐに動き出します。先に、停止ボタンを押しましょう',
};
/* ブロックのまちがいに答える。'a M0@1' は、2つ目の空きに差したときの答え。write＝レバーを下げるまでが、その歩の仕事 */
const WRITE = 'レバーを下げて、PLCに書き込みましょう', OTHER = 'ちがうブロックのようです。ほかのブロックを試しましょう';
const wrongHint = (o, write) => Object.assign((g) => {
  const b = g.board, k = b.wrong(); if (k < 0) return write && !b.on ? WRITE : null;
  const s = b.sockets[k]; if (s.has < 0) return null; const { id, put } = b.blocks[s.has]; if (put && g.t0 < 12) return null;      // はじめから差してある物は、しばらく待つ
  return b.on || b.full ? o[`${id}@${k}`] || o[id] || OTHER : null;
}, { texts: [...Object.values(o), OTHER, ...(write ? [WRITE] : [])] });
/* 2つ同時に押す歩：画面では、続けて押せばよい */
const BOTH = (g) => (g.flat ? '画面では、ここだけ、押したボタンが押したままになります。もう一度さわると、離れます' : null);
const HINT = (o) => wrongHint(o, true), FIT = (o) => wrongHint(o, false);
/* 前の歩の回路に足す盤 */
const more = (b) => ({ ...b, link: true });

/* 盤に出さない回路：運転（M1）と供給、パレットの交換 */
const RUNFEED = `
LD X0, OR M1, ANI X1, AND X20, OUT M1
LD SM402, MOV K21 C1
LD X16, OUT C1 K22
LD C1, AND X17, AND M1, SET Y13
LD Y13, OUT T1 K3
LD T1, RST Y13, RST C1
LD M1, OUT Y0, OUT Y7, OUT Y33`;
const PALLET = `
LDP X32, INC D0, INC D200
LD>= D200 K6, MOV K0 D200, SET M40
LD M40, OUT Y32
LD M40, ANI X35, RST M40
LD X2, OUT Y31`;
const EMPTY = { ng: [], stock: 5 }, MEMO = { M0: 'メモ' };
const STOP5 = '右の場所は、止めるための接点です。停止ボタンX1を使います', KEEP5 = '下の段は、保つための場所です。M0自身の接点を差します';
const HIDDEN = '起動 X0・停止 X1 で動くベルト、ワークの供給、パレットの交換、リセット X2 でのロボットの復帰';
const FIND = '# 不良品を見つけたら、M50 に覚える\nLDP X13, SET M50', SEND = '# 合図のたびに、M100 から先へ1つ送る。送ったら、M50 は消す\nLDP X16, SFTL M50 M100 K16 K1, RST M50';

export const LESSONS = [
/* ================= 基礎 ================= */
{ id: 1, stage: '基礎', title: '信号を見る', sub: '入力Xと出力Y', prog: 'LD X0, OUT Y0\nLD X10, OUT Y6, OUT Y3', plant: EMPTY, steps: [
  { say: 'PLCは、設備の頭脳です。まず、目に見えない信号を、見えるようにしましょう。', do: '信号メガネを取って、顔に近づける', at: 'line', look: 'glass', set: (g) => { g.glass = false; }, done: (g) => g.glass, hint: (g) => (g.t0 > 14 ? 'メガネは、私のトレイの上です。ねらってトリガーを引くと、手元に来ます' : null) },
  { say: '光る札は、PLCにつながる信号です。Xは「入力」。機械からPLCへ届く知らせで、数字は場所の番号です。', do: '入口センサ X10 の光を、手でさえぎる', at: 'line', look: 'X10', teach: ['X'], ...pressed('X10') },
  { say: '青い光が、PLCへ走りました。信号があるのが「ON」、ないのが「OFF」です。ボタンも、入力です。', do: '操作盤の、緑の起動ボタン X0 を押す', at: 'panel', look: 'X0', teach: ['ON'], ...pressed('X0') },
  { say: 'X0がONになったのを見て、PLCが緑のランプY0を点けました。Yは「出力」。PLCから機械への命令です。', do: '新しく出た Y の札を1つ、指でさわる', at: 'panel', look: 'Y0', teach: ['Y'], set: (g) => { g.touch = ''; }, done: (g) => /^Y/.test(g.touch), hint: (g) => (/^X/.test(g.touch) ? 'それは入力です。頭文字がYの札を探しましょう' : null) },
  { say: '信号は、この制御盤の中のPLCに集まります。番号ごとの小さなランプで、ONかOFFかが分かります。', do: '制御盤の前まで行く', at: 'cabinet', look: 'plc', done: (g) => near(g, -4.1, -1.5, 1.15), hint: () => 'スティックを前に倒して、行きたい床をねらい、指をはなします' },
], end: '入力を見て、計算して、出力を出す。PLCはこれを、1秒に100回くり返しています。' },

{ id: 2, stage: '基礎', title: 'はじめてのラダー', sub: 'a接点・コイル・b接点', plant: EMPTY, steps: [
  { say: '「ラダー」は、左の線から右の線へ、電気を通す図です。縦の2本線は「a接点」。ONのときだけ、電気を通します。', do: 'a接点 X0 を、左の空いた所に差す', at: 'board', look: 'tray', teach: ['LAD', 'NO'], card: 'NO', board: { tpl: 'LDQ, OUTQ', blocks: ['a X0'], ans: ['a X0'] }, fits: 1, done: (g) => g.board.sockets[0].has >= 0 },
  { say: '右はしの丸は「コイル」です。電気が届いている間、その番号がONになります。Y0は、緑のランプでしたね。', do: 'コイル Y0 を、右の空いた所に差す', at: 'board', look: 'tray', teach: ['OUT'], card: 'OUT', board: { tpl: 'LDQ, OUTQ', blocks: ['a X0', 'o Y0'], ans: ['a X0', 'o Y0'], put: [0] }, ...fits },
  { say: '記号の意味を忘れたら、いつでも指さしてください。そばに、説明の札が出ます。', do: '盤の a接点 X0 を、指さす', at: 'board', look: 'sock0', set: (g) => { g.tip = ''; }, any: 1, done: (g) => !!g.tip && g.t0 > 3, hint: (g) => (g.flat ? '画面では、記号をタップします' : null) },
  { say: '回路をPLCに送ることを「書き込む」と言います。レバーが下がっている間、PLCは、この盤のとおりに動きます。', do: '赤いレバーを下げて、書き込む', at: 'board', look: 'lever', teach: ['WR'], make: 1, ...built, hint: (g) => (g.board.right ? null : 'a接点 X0 とコイル Y0 を、もとの所に差しましょう') },
  { say: 'X0がONなら、電気が通って、Y0が点くはずです。', do: '手元の起動ボタン X0 を押して、Y0 を点ける', at: 'board', look: 'X0b', ...pressed('Y0') },
  { say: '斜線の入った接点は「b接点」。a接点の反対で、OFFのときだけ、電気を通します。レバーが下がっている間は、差し替えると、すぐに効きます。', do: 'a接点を、b接点 X0 に差し替える', at: 'board', look: 'tray', teach: ['NC'], card: 'NC', board: more({ tpl: 'LDQ, OUTQ', blocks: ['a X0', 'b X0', 'o Y0'], ans: ['b X0', 'o Y0'], put: [0, 2] }), ...built, hint: HINT({ 'a X0': '斜線の入ったb接点を、a接点の上に重ねて差します' }) },
  { say: '何も押していないのに、点きました。X0がOFFなので、b接点が電気を通しています。', do: '起動ボタンを押して、消えるのを見る', at: 'board', look: 'X0b', ...once((g) => g.on('X0') && !g.on('Y0')) },
], end: 'a接点はONで通る。b接点はOFFで通る。ラダーは、この2つの組み合わせです。' },

{ id: 3, stage: '基礎', title: 'かつ・または', sub: '直列と並列', plant: EMPTY, steps: [
  { say: '接点を横に並べるのが「直列」です。両方が通ったときだけ、電気が届きます。言葉にすると「かつ」です。', do: '白いボタン X3 の接点を選んで差し、書き込む', at: 'board', look: 'tray', teach: ['AND'], card: 'AND', board: { tpl: 'LD X0, ANQ, OUT Y0', blocks: ['a X3', 'b X3'], ans: ['a X3'] }, ...built, hint: HINT({ 'b X3': 'b接点だと、X3を押していないときに通ります。押したときに通すのは、a接点です' }) },
  { say: '片手だけでは、点きません。両手で押してみましょう。', do: '起動 X0 と白 X3 を、同時に押す', at: 'board', look: (g) => (g.on('X0') ? 'X3b' : 'X0b'), both: true, ...once((g) => g.on('X0') && g.on('X3') && g.on('Y0')), hint: BOTH },
  { say: '縦に道を分けるのが「並列」です。どちらかが通れば、電気が届きます。言葉にすると「または」です。', do: 'X3 の接点を選んで下の段に差し、書き込む', at: 'board', look: 'tray', teach: ['OR'], card: 'OR', board: { tpl: 'LD X0, ORQ, OUT Y0', blocks: ['a X3', 'b X3'], ans: ['a X3'] }, ...built, hint: HINT({ 'b X3': 'b接点だと、何も押さなくても点いてしまいます。a接点を使います' }) },
  { say: 'こんどは、どちらか1つで点くはずです。', do: '白 X3 だけを押して、Y0 を点ける', at: 'board', look: 'X3b', ...once((g) => g.on('X3') && !g.on('X0') && g.on('Y0')) },
  { say: '2つを組み合わせます。赤い停止ボタンX1を押している間は、点かないようにしましょう。', do: 'X1 の接点を選んで、右の空いた所に差す', at: 'board', look: 'tray', board: more({ tpl: 'LD X0, OR X3, ANQ, OUT Y0', blocks: ['a X1', 'b X1'], ans: ['b X1'] }), ...built, hint: HINT({ 'a X1': 'a接点だと、X1を押しているときしか点きません。押したら切れるのは、b接点です' }) },
  { say: '「X0かX3がONで、かつ、X1がOFF」のときに点く回路です。', do: 'X0 を押しながら X1 も押して、消えるのを見る', at: 'board', look: (g) => (g.on('X0') ? 'X1b' : 'X0b'), both: true, ...once((g, m) => { if (g.on('Y0')) m.a = 1; return m.a && g.on('X0') && g.on('X1') && !g.on('Y0'); }), hint: BOTH },
], end: '直列は「かつ」、並列は「または」、b接点は「でないとき」。どんな条件も、この3つで書けます。' },

{ id: 4, stage: '基礎', title: '自己保持', sub: '離しても動き続ける', plant: EMPTY, steps: [
  { say: 'Y10は、コンベアを動かす出力です。この回路は、もう書き込んであります。', do: '起動ボタン X0 を押して、離す', at: 'board', look: 'X0b', board: { tpl: 'LD X0, OUT Y10', write: true }, tick: (g, m) => { if (g.on('X0') && g.on('Y10')) m.a = 1; if (m.a && !g.on('X0')) m.t = (m.t || 0) + 10; }, done: (g, m) => m.t > 700 },
  { say: '離すと止まります。ボタンは、押している間しかONになりません。そこで、Y10自身の接点を、並列に足します。', do: 'Y10 の接点を選んで、下の段に差す', at: 'board', look: 'tray', board: more({ tpl: 'LD X0, ORQ, OUT Y10', blocks: ['a Y10', 'b Y10', 'a X1'], ans: ['a Y10'] }), ...built, hint: HINT({ 'b Y10': 'b接点だと、止まっているときに通って、すぐ動き出します', 'a X1': 'X1は停止ボタンです。動き続ける役目は、Y10自身の接点です' }) },
  { say: 'もう一度、起動してみましょう。', do: '起動ボタンを押して、離す', at: 'board', look: 'X0b', ...hold((g) => g.on('Y10') && !g.on('X0'), 1500) },
  { say: '動き続けます。Y10がONの間、自分の接点が電気を通すからです。これを「自己保持」と呼びます。', do: '停止ボタン X1 を押してみる', at: 'board', look: 'X1b', teach: ['SELF'], card: 'SELF', ...pressed('X1') },
  { say: '止まりません！止める条件を、まだ書いていないからです。こんなときは、赤い大きな非常停止ボタンです。', do: '非常停止を押して、止める', at: 'board', look: 'X7b', safe: 1, done: (g) => !g.sim.plant.k },
  { say: '止める条件を足しましょう。押したら切れる接点を、直列に入れます。停止ボタンX1の、どちらの接点でしょう。', do: 'ブロックを選んで、右の空いた所に差す', at: 'board', look: 'tray', safe: 1, board: more({ tpl: 'LD X0, OR Y10, ANQ, OUT Y10', blocks: ['a X1', 'b X1', 'b X0'], ans: ['b X1'] }), ...built, hint: HINT({ 'a X1': 'a接点だと、停止を押している間しか動きません。押したら切れるのは、b接点です', 'b X0': 'X0は起動ボタンです。止めるのは、停止ボタンX1です' }) },
  { say: '非常停止を戻しても、動力は切れたままです。入れ直すのが、黄色のリセットです。盤の回路とは別の線で、動力につながっています。', do: '非常停止をつかんで回し、黄色のリセットを押す', at: 'board', look: (g) => (g.sim.plant.es ? 'X7b' : 'X2b'), safe: 1, done: (g) => g.sim.plant.k && !g.sim.plant.es, hint: (g) => (g.sim.plant.es ? null : '黄色のリセットボタンを押しましょう') },
  { say: '仕上げです。起動で動き、停止で止まるか、確かめましょう。', do: '起動 → 停止の順に押す', at: 'board', look: (g) => (g.on('Y10') ? 'X1b' : 'X0b'), ...runStop('Y10') },
], end: '起動は並列、停止はb接点で直列。どの機械にも入っている、いちばん大事な形です。' },

{ id: 5, stage: '基礎', title: '内部リレー', sub: 'PLCの中だけのメモ M', plant: EMPTY, steps: [
  { say: 'XとYは、工場の物につながっています。「内部リレー」のMは、どこにもつながりません。PLCの中だけで使う、メモ用のスイッチです。', do: 'コイル M0 を選んで差し、書き込む', at: 'board', look: 'tray', teach: ['M'], card: 'M', board: { tpl: 'LD X0, OUTQ', names: MEMO, blocks: ['o Y0', 'o M0'], ans: ['o M0'] }, ...built, hint: HINT({ 'o Y0': 'それは出力です。メモに使うのは、Mのコイルです' }) },
  { say: '押すと、M0がONになります。でも、ランプもコンベアも、何も動きません。', do: '起動ボタンを押して、盤の M0 が光るのを見る', at: 'board', look: 'X0b', ...hold((g) => g.on('M0'), 300) },
  { say: 'メモしたM0は、接点として何回でも使えます。M0を見て、ランプY0とコンベアY10を、いっしょに動かしましょう。', do: 'M0 の接点を、2つの空いた所に差す', at: 'board', look: 'tray', board: more({ tpl: 'LD X0, OUT M0\nLDQ, OUT Y0\nLDQ, OUT Y10', names: MEMO, blocks: ['a M0', 'a M0', 'b M0'], ans: ['a M0', 'a M0'] }), ...built, hint: HINT({ 'b M0': 'b接点だと、M0がOFFのときに動いてしまいます' }) },
  { say: 'M0がONになると、2つとも動くはずです。', do: '起動ボタンを押して、2つ動くのを見る', at: 'board', look: 'X0b', ...hold((g) => g.on('Y0') && g.on('Y10'), 400) },
  { say: '離すと、止まりました。前の課の自己保持と同じ形で、M0に「運転中」を覚えさせましょう。', do: 'M0 と X1 の接点を、2つの空いた所に差す', at: 'board', look: 'tray', board: more({ tpl: '# M0 が「運転中」を覚える\nLD X0, ORQ, ANQ, OUT M0\nLD M0, OUT Y0\nLD M0, OUT Y10', blocks: ['a M0', 'b M0', 'a X1', 'b X1'], ans: ['b X1', 'a M0'] }), ...built, hint: HINT({ 'b M0@1': '保つには、M0がONのとき通る接点を使います', 'a X1@0': 'a接点だと、停止を押している間しか動きません。押したら切れる接点を使います', 'a M0': STOP5, 'b M0': STOP5, 'a X1': KEEP5, 'b X1': KEEP5 }) },
  { say: '起動で覚え、停止で忘れます。', do: '起動 → 停止の順に押す', at: 'board', look: (g) => (g.on('M0') ? 'X1b' : 'X0b'), ...runStop('M0') },
], end: '覚えるのはM0、動かすのはY。止める条件は、M0の1か所に書くだけで、全部が止まります。' },

{ id: 6, stage: '基礎', title: 'タイマ', sub: '時間を測る T', plant: EMPTY, steps: [
  { say: '「タイマ」のTは、ONになってからの時間を測ります。K20 は、0.1秒が20個で2秒。2秒たつと、T0の接点がONになります。', do: 'タイマ T0 を選んで差し、書き込む', at: 'board', look: 'tray', teach: ['T', 'K'], card: 'T', board: { tpl: '# X0 がONの時間を測る\nLD X0, OUTQ\n# 2秒たったら、点く\nLD T0, OUT Y0', blocks: ['o M0', 'o T0 K20'], ans: ['o T0 K20'] }, ...built, hint: HINT({ 'o M0': 'それは内部リレーです。時間を測るのは、タイマのT0です' }) },
  { say: '途中で離すと、0に戻ってしまいます。', do: '起動ボタンを2秒押し続けて、Y0 を点ける', at: 'board', look: 'X0b', ...once((g, m) => { if (g.on('X0')) m.p = 1; else if (m.p) m.e = 1; return g.on('Y0'); }), hint: (g, m) => (m.e && !g.on('X0') ? '離すと、測った時間が0に戻ります。点くまで、押し続けましょう' : null) },
  { say: '押し続けるのは大変です。前の課と同じ形で、M0に「運転中」を覚えさせます。タイマは、そのM0を見て測ります。', do: 'M0 の接点を選んで差し、書き込む', at: 'board', look: 'tray', board: { tpl: '# M0 が「運転中」を覚える\nLD X0, OR M0, ANI X1, OUT M0\n# M0 がONの時間を測る\nLDQ, OUT T0 K20\n# 2秒たったら、点く\nLD T0, OUT Y0', blocks: ['a X0', 'a M0', 'b M0'], ans: ['a M0'] }, ...built, hint: HINT({ 'a X0': 'X0だと、離したら0に戻ります。「運転中」を覚えているのは、M0です', 'b M0': 'b接点だと、M0がOFFの間に測ってしまいます' }) },
  { say: 'こんどは、離しても測り続けます。', do: '起動ボタンを1回押して、2秒待つ', at: 'board', look: (g) => (g.on('M0') ? '' : 'X0b'), ...once((g) => g.on('Y0') && !g.on('X0')) },
  { say: '大きな機械は、動く前に音で知らせます。ブザーY4を3秒鳴らしてから、コンベアを動かしましょう。T0のb接点は、3秒たつと切れます。', do: '2つの空きに差して、書き込む', at: 'board', look: 'tray', board: { tpl: 'LD X0, OR M0, ANI X1, OUT M0\nLD M0, OUT T0 K30\n# 測っている間だけ、ブザー\nLD M0, ANQ, OUT Y4\n# 3秒たったら、コンベア\nLDQ, OUT Y10', blocks: ['a T0', 'b T0', 'a X0'], ans: ['b T0', 'a T0'] }, ...built, hint: HINT({ 'a T0': '3秒たったら通るのがa接点、たったら切れるのがb接点です', 'b T0': '3秒たったら通るのがa接点、たったら切れるのがb接点です', 'a X0': '起動ボタンは、離すと切れてしまいます。T0の接点を使います' }) },
  { say: 'まず音が鳴り、そのあとコンベアが動くはずです。', do: '起動ボタンを押して、3秒待つ', at: 'board', look: (g) => (g.on('M0') ? '' : 'X0b'), ...once((g, m) => { if (g.on('Y4')) m.a = 1; return m.a && g.on('Y10') && !g.on('Y4'); }) },
  { say: '音がやんで、動き出しました。止めると、タイマも0に戻ります。', do: '停止ボタンで止める', at: 'board', look: 'X1b', done: (g) => !g.on('M0') },
], end: '覚えるのはM0、測るのはT0、動かすのはY。役目を分けると、読みやすくなります。' },

{ id: 7, stage: '基礎', title: 'SETとRST', sub: '覚え続ける・消す', plant: EMPTY, steps: [
  { say: '「SET」は、一度ONにしたら、条件が切れてもONのままにする命令です。自己保持と同じことが、1行で書けます。', do: 'SET Y0 を選んで差し、書き込む', at: 'board', look: 'tray', teach: ['SET'], card: 'SET', board: { tpl: 'LD X0, OUTQ', blocks: ['o Y0', 's Y0'], ans: ['s Y0'] }, ...built, hint: HINT({ 'o Y0': 'ふつうのコイルは、離すと消えます。SETのほうを使います' }) },
  { say: '離しても、消えないはずです。', do: '起動ボタンを押して、離す', at: 'board', look: 'X0b', ...hold((g) => g.on('Y0') && !g.on('X0'), 800) },
  { say: '点いたままです。消すときは「RST」を使います。リセットの略です。下に、消す回路を足しましょう。', do: 'RST Y0 を選んで、下の空いた所に差す', at: 'board', look: 'tray', teach: ['RST'], card: 'RST', board: more({ tpl: 'LD X0, SET Y0\nLD X1, OUTQ', blocks: ['o Y0', 'r Y0'], ans: ['r Y0'] }), ...built, hint: HINT({ 'o Y0': 'それはコイルです。X1を押していない間も、Y0を消してしまいます。消す命令は、RSTです' }) },
  { say: 'RSTも、条件が通ったときに働きます。ここでは、停止ボタンX1です。', do: '停止ボタン X1 を押して、消す', at: 'board', look: (g) => (g.on('Y0') ? 'X1b' : 'X0b'), ...once((g, m) => { if (g.on('Y0') && !g.on('X0')) m.a = 1; return m.a && g.on('X1') && !g.on('Y0'); }), hint: (g, m) => (!g.on('Y0') && !m.ok ? '消えていますね。起動 X0 で点けてから、停止 X1 で消しましょう' : null) },
  { say: 'SETとRSTは、いつも組で使います。一瞬の出来事も、覚えておけます。入口の光X10がさえぎられたら、赤ランプY1を点けたままにしましょう。', do: 'X10 の接点を選んで差し、書き込む', at: 'board', look: 'tray', board: { tpl: 'LDQ, SET Y1\n# 黄色のリセットボタン X2 で消す\nLD X2, RST Y1', blocks: ['b X10', 'a X10'], ans: ['a X10'] }, ...built, hint: HINT({ 'b X10': 'b接点だと、さえぎられていないときに点いてしまいます' }) },
  { say: '見張り番の完成です。赤ランプY1の様子は、正面の表示板にも出ます。', do: '入口の光を、手で一瞬だけさえぎる', at: 'line', look: 'X10', meter: 'Y1', ...hold((g) => g.on('Y1') && !g.on('X10'), 600) },
  { say: '手を引いても、点いたままです。だれかが手を入れたことが、あとからでも分かります。', do: '黄色のリセット X2 で消す', at: 'panel', look: 'X2', meter: 'Y1', done: (g) => !g.on('Y1') },
], end: 'SETで覚え、RSTで消す。異常が起きたことを覚えておくときに、よく使います。' },

/* ================= 実践 ================= */
{ id: 8, stage: '実践', title: 'カウンタ', sub: '回数を数える C', plant: EMPTY, steps: [
  { say: '「カウンタ」のCは、ONになった回数を数えます。K3 なら、3回でC0の接点がONになります。', do: 'カウンタ C0 を選んで差し、書き込む', at: 'board', look: 'tray', teach: ['C'], card: 'C', board: { tpl: '# 入口の光がさえぎられた回数を数える\nLD X10, OUTQ\n# 3回になったら、点く\nLD C0, OUT Y0', blocks: ['o T0 K30', 'o C0 K3'], ans: ['o C0 K3'] }, ...built, hint: HINT({ 'o T0 K30': 'それはタイマです。回数を数えるのは、カウンタのC0です' }) },
  { say: '数は、正面の表示板に出ます。', do: '入口の光を、手で3回さえぎる', at: 'line', look: 'X10', meter: 'C0', count: (g) => [g.word('C0'), 3], done: (g) => g.on('C0') },
  { say: '数は、ひとりでには消えません。ランプも、点いたままです。0に戻すのは、前の課で習ったRSTです。', do: 'RST C0 を選んで、いちばん下に差す', at: 'board', look: 'tray', board: more({ tpl: 'LD X10, OUT C0 K3\nLD C0, OUT Y0\n# リセットボタンで、0に戻す\nLD X2, OUTQ', blocks: ['r Y0', 'r C0'], ans: ['r C0'] }), ...built, hint: HINT({ 'r Y0': '消したいのは、ランプではなく数です。C0をRSTします' }) },
  { say: '黄色のボタンX2を押せば、数が0に戻って、ランプも消えるはずです。', do: '黄色のリセット X2 を押す', at: 'board', look: 'X2b', ...once((g) => g.on('X2') && !g.word('C0') && !g.on('Y0')) },
  { say: '次は、3個流れたら止まるコンベアです。C0がONになったら切れる接点を、直列に入れます。', do: 'C0 の接点を選んで差し、書き込む', at: 'board', look: 'tray', board: { tpl: '# 起動で動き、3個そろったら止まる\nLD X0, OR Y10, ANI X1, ANQ, OUT Y10\nLD X10, OUT C0 K3\nLD X2, RST C0', blocks: ['a C0', 'b C0'], ans: ['b C0'] }, ...built, hint: HINT({ 'a C0': 'a接点だと、3個そろうまで動きません。そろったら切れる接点を使います' }) },
  { say: 'コンベアを動かします。C0がOFFの間は、電気が通るはずです。', do: '手元の起動ボタンを押す', at: 'board', look: (g) => (g.on('C0') ? 'X2b' : 'X0b'), ...hold((g) => g.on('Y10') && !g.on('X0'), 500), hint: (g) => (g.on('C0') ? '回数が3になっています。黄色のリセット X2 で、0に戻しましょう' : null) },
  { say: 'ワークを流すのは、あなたです。左の台車にあります。', do: 'ワークを3個、ベルトの左はしに載せる', at: 'cart', look: (g) => (g.on('Y10') || g.on('C0') ? 'cart' : 'X0b'), meter: 'C0', count: (g) => [g.word('C0'), 3], done: (g) => g.on('C0') && Math.abs(g.sim.plant.v) < 0.01, hint: (g) => (!g.on('Y10') && !g.on('C0') ? '止まっています。起動ボタンを押しましょう' : g.sim.plant.parts.some((w) => w.where === 'belt' && at(w) > S.in + 0.1) && !g.word('C0') ? '入口センサより左に載せないと、数えられません' : null) },
  { say: '3個で止まりました。リセットするまで、もう一度は動きません。', do: '黄色のリセット X2 で、0に戻す', at: 'panel', look: 'X2', meter: 'C0', done: (g) => !g.on('C0') && !g.word('C0') },
], end: 'センサに分かるのは「光がさえぎられた」ことだけ。手もワークも、同じ1回です。覚えておきたい弱点です。' },

{ id: 9, stage: '実践', title: '立上り接点', sub: 'ONになった瞬間だけ', plant: EMPTY, steps: [
  { say: '「D0」は、数を入れておく箱です。「INC」は、その数に1を足す命令です。入口の光で、足してみましょう。', do: 'INC D0 を選んで差し、書き込む', at: 'board', look: 'tray', teach: ['D'], card: 'D', board: { tpl: 'LD X10, OUTQ', blocks: ['r D0', 'i D0'], ans: ['i D0'] }, ...built, hint: HINT({ 'r D0': 'RSTは、0に戻す命令です。1を足すのは、INCです' }) },
  { say: '箱の数は、正面の表示板に出ます。', do: '入口の光を、手で1秒さえぎる', at: 'line', look: 'X10', meter: 'D0', done: (g) => g.word('D0') >= 60 && !g.on('X10'), hint: (g) => (g.word('D0') && !g.on('X10') ? 'もう少し長く、さえぎってみましょう' : null) },
  { say: '1回のつもりが、大きく増えました。PLCは1秒に100回計算するので、ONの間、足し続けます。「立上り接点」なら、ONになった瞬間の1回だけです。', do: '上向き矢印の X10 に差し替える', at: 'board', look: 'tray', meter: 'D0', teach: ['P'], card: 'P', board: more({ tpl: 'LDQ, INC D0', blocks: ['a X10', 'b X10', 'p X10'], ans: ['p X10'], put: [0] }), ...built, hint: HINT({ 'a X10': '上向き矢印のブロックを、いまの接点の上に重ねて差します', 'b X10': 'それはb接点です。上向き矢印のブロックを差します' }) },
  { say: 'こんどは、長くさえぎっても、1回で1だけ増えるはずです。', do: '入口の光を、手で5回さえぎる', at: 'line', look: 'X10', meter: 'D0', set: (g, m) => { m.d = g.word('D0'); }, count: (g, m) => [g.word('D0') - m.d, 5], done: (g, m) => g.word('D0') - m.d >= 5 },
], end: '「ONの間ずっと」と「ONになった瞬間だけ」。カウンタは、はじめから瞬間を数えます。INCには、立上り接点を付けます。' },

{ id: 10, stage: '実践', title: '安全レーザー', sub: '止まる・勝手に動かない', main: true, steps: [
  { say: 'ロボットの前の赤い光が、安全レーザーです。その手前の床にも、見張りの範囲があります。', do: '床の黄色い枠に入る', at: 'cell', look: 'warn', done: (g) => !g.sim.plant.warn, hint: () => 'ロボットの正面へ移動します' },
  { say: 'ロボットがゆっくりになりました。近づく人を、先に見つけています。', do: '赤いレーザーに、手を入れる', at: 'cell', look: 'X6', done: (g) => !g.sim.plant.curtain },
  { say: 'すぐ止まりました。「安全リレー」という専用の部品が、PLCを通さずに、動力を直接切っています。', do: '手を引いて、2秒待つ', at: 'cell', look: 'X6', teach: ['SR'], ...hold((g) => g.sim.plant.curtain && g.sim.plant.zone, 2000) },
  { say: '手を引いても、動き出しません。人の合図なしに動く機械は、危険だからです。', do: '黄色のリセット、緑の起動の順に押す', at: 'panel', look: RUN, done: (g) => g.on('M2'), hint: (g) => (!g.sim.plant.safe ? '手や体が、まだレーザーか柵の中にあります' : g.on('M90') ? '黄色のリセットを押しましょう' : null) },
  { say: 'では、レーザーの線が切れたら、どうなるでしょう。', do: '柱の下の、赤いコネクタを引き抜く', at: 'panel', look: 'plugX6', done: (g) => g.sim.plant.cut.X6 },
  { say: '線が切れても、止まりました。正常なときに電気を流しておくと、断線に気づけます。', do: 'コネクタを差し直して、リセット、起動', at: 'panel', look: (g) => (g.sim.plant.cut.X6 ? 'plugX6' : RUN(g)), done: (g) => !g.sim.plant.cut.X6 && g.on('M2'), hint: (g) => (g.sim.plant.cut.X6 ? 'コネクタを、元の差しこみ口に近づけて離します' : g.on('M90') ? '黄色のリセット、緑の起動の順です' : null) },
], end: '壊れたら止まる。戻しても、勝手に動かない。この2つが、安全回路の約束です。' },

{ id: 11, stage: '実践', title: 'ロボットと握手', sub: '合図と返事のやり取り', plant: { ng: [], stock: 0, manual: true }, table: 4, prog: RUNFEED + '\nLD M1, ANI X11, OUT Y10\nLD M1, AND X11, AND X30, SET Y30\nLD X32, RST Y30\nLDP X32, INC D0', steps: [
  { say: 'ロボットは点検中です。しばらく、あなたが代わりをしてください。PLCからの合図は、出力Y30「ロボット起動」です。', do: '起動 X0 を押して、Y30 が点くのを待つ', at: 'panel', look: (g) => (g.on('M1') ? '' : 'X0'), meter: 'Y30', done: (g) => g.on('Y30') },
  { say: 'Y30がONになりました。「始めてください」の合図です。', do: '検査の前のワークを取って、手前の台に置く', at: 'table', look: 'table', meter: 'Y30', done: (g) => g.sim.plant.man.busy && g.sim.plant.parts.some((w) => w.where === 'free' && Math.abs(w.p.x - TABLE.x) < TABLE.w / 2 + 0.05 && Math.abs(w.p.z - TABLE.z) < TABLE.d / 2 + 0.05 && w.p.y > TABLE.y) },
  { say: '置いただけでは、PLCには分かりません。終わったことは、入力X32「完了」で知らせます。', do: '白いボタンを押して、完了 X32 を返す', at: 'panel', look: 'X3', meter: 'X32', ...pressed('X32') },
  { say: 'PLCは完了を見て、Y30を消しました。相手の返事を見てから、次へ進む。これを「ハンドシェイク」、握手と呼びます。', do: 'あと2個、続ける', at: 'table', look: (g) => (!g.sim.plant.man.busy ? 'Y30' : g.sim.plant.hands.some((h) => h.hold) ? 'table' : 'X3'), meter: 'Y30', teach: ['HS'], count: (g) => [g.word('D0'), 3], done: (g) => g.word('D0') >= 3, hint: (g) => (g.sim.plant.man.busy ? '台に置いたら、白いボタンで完了を知らせます' : null) },
  { say: 'お疲れさまでした。この役目を、ロボットにゆずりましょう。始めてよいのは、ワークが終端のセンサX12に来て、ロボットが待機中X30のときです。', do: '2つの接点を、直列に差す', at: 'board', look: 'tray', set: (g) => { g.scene({ ng: [], stock: 0 }); }, board: { tpl: '# 2つがそろったら、起動の合図を出し続ける\nLDQ, ANQ, SET Y30', blocks: ['a X12', 'a X30', 'a X32'], ans: ['a X12', 'a X30'], swap: [[0, 1]] }, ...fits, hint: FIT({ 'a X32': 'X32は「完了」です。合図を消すほうに使います' }) },
  { say: 'ロボットが動き終わると、完了X32が返ってきます。それを見て、合図を消します。', do: 'X32 の接点を選んで差し、書き込む', at: 'board', look: 'tray', board: { tpl: '# 2つがそろったら、起動の合図を出し続ける\nLD X12, AND X30, SET Y30\n# 完了を受けたら、合図を消す\nLDQ, RST Y30', base: RUNFEED + '\nLD M1, ANI X12, OUT Y10' + PALLET, more: HIDDEN, blocks: ['a X12', 'a X30', 'a X32'], ans: ['a X32'] }, ...built, hint: HINT({ 'a X12': 'X12は、ワークが来た知らせです。終わりの返事は、X32です', 'a X30': 'X30は「待機中」です。終わりの返事は、X32です' }) },
  { say: 'では、働いてもらいましょう。', do: '手元の起動ボタンを押す', at: 'board', look: 'X0b', done: (g) => g.on('M1'), hint: (g) => (!g.sim.plant.k ? 'リセットを押してから、起動します' : null) },
  { say: 'ワークが終端まで来たら、ロボットへ合図が出ます。', do: 'ロボットが1個積むのを見る', at: 'cell', look: (g) => (g.on('M1') ? '' : 'X0'), meter: 'Y30', done: (g) => g.sim.plant.n.placed >= 1, hint: (g) => (!g.sim.plant.k ? 'レーザーや柵から離れて、リセットと起動を押しましょう' : !g.on('M1') ? '起動ボタンを押しましょう' : null) },
], end: '合図、作業、完了、合図を消す。人とロボットでも、機械どうしでも、握手の形は同じです。' },

/* ================= 応用 ================= */
{ id: 12, stage: '応用', title: '不良品を追う', sub: 'メモを送る SFTL', plant: { ng: [0, 1, 0, 1, 1], stock: 5 }, steps: [
  { say: '「SFTL」は、メモの列を、となりへ1つ送る命令です。X3の状態をM100に入れて、M103まで送ります。様子は、Y0からY3のランプに出ます。', do: '白 X3 を押しながら、起動 X0 を1回押す', at: 'board', look: (g) => (g.on('X3') ? 'X0b' : 'X3b'), both: true, teach: ['SFTL'], card: 'SFTL', board: { tpl: 'LDP X0, SFTL X3 M100 K4 K1\nLD M100, OUT Y0\nLD M101, OUT Y1\nLD M102, OUT Y2\nLD M103, OUT Y3', write: true }, done: (g) => g.on('M100'), hint: (g) => (g.on('X0') && !g.on('X3') ? '白いボタンを押したままにして、起動を押します' : BOTH(g)) },
  { say: 'M100がONになり、緑のランプが点きました。このONを、右へ送っていきます。', do: 'X3 を離して、X0 を3回押す', at: 'board', look: 'X0b', done: (g) => g.on('M103') },
  { say: 'バケツリレーのようですね。この仕組みで、不良品を追いかけます。検査のX13は、背の高い不良品が来るとONになります。', do: '不良品を見つける接点を差す', at: 'board', look: 'tray', board: { tpl: '# 不良品を見つけたら、M50 に覚える\nLDQ, SET M50', blocks: ['p X10', 'p X12', 'p X13'], ans: ['p X13'] }, ...fits, hint: FIT({ 'p X10': 'X10は入口です。どのワークでもONになります', 'p X12': 'X12は終端です。検査のX13を使います' }) },
  { say: '次は、送る合図です。ベルトが5cm進むたびに、X16が1回ONになります。ベルトが止まれば、合図も止まります。', do: '送る合図の接点を差す', at: 'board', look: 'tray', board: { tpl: FIND + '\n# 合図のたびに、M100 から先へ1つ送る。送ったら、M50 は消す\nLDQ, SFTL M50 M100 K16 K1, RST M50', blocks: ['p X13', 'a X16', 'p X16'], ans: ['p X16'] }, ...fits, hint: FIT({ 'a X16': 'a接点だと、ONの間に何回も送ってしまいます。1回だけ通るのは、立上り接点です', 'p X13': 'X13は、不良品を見つけるセンサです。送る合図は、X16です' }) },
  { say: '不良品をはじく板Y12は、検査の60cm先です。5cmで1つ進むなら、板の前は、M100から何個先でしょう。', do: '板の前にあたる M を差して、書き込む', at: 'board', look: 'tray', board: { tpl: FIND + '\n' + SEND + '\n# 記憶が板の前に来たら押し出し、出きったら X14 で戻す\nLDQ, SET Y12\nLD X14, RST Y12', base: RUNFEED + '\nLD M1, ANI X12, OUT Y10\nLD M1, AND X12, AND X30, AND X35, SET Y30\nLD X32, RST Y30' + PALLET, more: HIDDEN + '、ロボットの合図', blocks: ['p M106', 'p M112', 'p M115'], ans: ['p M112'] }, ...built, hint: HINT({ 'p M106': 'M106は6個先で、30cmです。板の手前で、空振りします。60÷5は、いくつでしょう', 'p M115': 'M115は15個先で、75cmです。もう通りすぎています。60÷5は、いくつでしょう' }) },
  { say: '赤い札が、不良の記憶です。ワークと一緒に進んでいきます。', do: '起動して、不良品を2個はじく', at: 'line', look: (g) => (g.on('M1') ? 'rej' : 'X0'), memo: true, count: (g) => [g.sim.plant.n.rejNg, 2], set: (g) => { g.glass = true; g.sim.plant.n.rejNg = g.sim.plant.n.rejOk = 0; }, done: (g) => g.sim.plant.n.rejNg >= 2, hint: (g) => (!g.on('M1') ? '起動ボタンを押しましょう' : null) },
], end: '60÷5で12。時間ではなく、進んだ距離で送るので、途中で止まってもずれません。' },

{ id: 13, stage: '応用', title: '異常と復旧', sub: '記憶と現物のずれ', main: true, glass: true, memo: true, steps: [
  { say: 'このラインは、前の課と同じ仕組みで、すべてのワークの場所を覚えています。青い札が、その記憶です。', do: '入口と検査のあいだで、ワークを1つ持ち上げる', at: 'line', look: (g) => (g.on('M2') ? 'lane' : RUN(g)), ...once((g) => g.sim.plant.hands.some((h) => h.hold && h.from === 'belt' && h.s > S.in && h.s < S.insp)), hint: (g) => (g.on('M90') ? 'リセット、起動の順に押すと、また流れます' : !g.on('M2') ? '起動ボタンを押して、ラインを動かしましょう' : null) },
  { say: 'ワークがなくても、記憶の札だけが進みます。検査のセンサX11で、食い違いが見つかります。', do: '持ったまま、検査の柱を見る', at: 'line', look: 'X11', done: (g) => g.on('M90'), hint: (g) => (g.t0 > 9 ? '戻しましたね。もう一度、持ち上げてみましょう' : null) },
  { say: '「ワークが来ない」という異常で、止まりました。操作盤に、理由と直し方が出ています。', do: '黄色のリセット、緑の起動の順に押す', at: 'panel', look: RUN, done: (g) => g.on('M2'), hint: (g) => (!g.sim.plant.safe ? 'レーザーや柵の中から、手を出しましょう' : null) },
  { say: 'こんどは、見つからないように戻します。記憶の札の真下に置けば、異常になりません。', do: 'ワークを持ち上げて、札の真下に戻す', at: 'line', look: (g) => (g.on('M2') ? 'lane' : RUN(g)), ...once((g, m) => { for (const h of g.sim.plant.hands) if (h.hold && h.from === 'belt' && h.s > S.in && h.s < S.insp) m.w = h.hold; if (g.on('M90')) m.w = null; return m.w && m.w.where === 'belt' && at(m.w) > S.insp + 0.12; }), hint: (g) => (g.on('M90') ? 'ずれが10cmを超えたようです。リセット、起動で、もう一度' : !g.on('M2') ? '起動ボタンを押しましょう' : null) },
], end: '記憶と現物が合っているかを、いつも照らし合わせる。だから、抜き取りも割りこみも見つかります。' },

{ id: 14, stage: '応用', title: '卒業：ラインを直す', sub: '3つの故障を見つける', main: true, glass: false, memo: true, plant: { stock: 5 }, fault: true, steps: [
  { say: '夜勤からの引きつぎです。ラインが動きません。故障は3つ。センサ、配線、ラダーに、1つずつあります。見つけて、直してください。', do: '3つ直して、良品を2個積む', at: 'line', look: '', count: (g) => [g.fixed(), 3],
    board: { tpl: '# 運転中（M2）で、終端（X12）にワークがない間だけ、コンベアを動かす\nLD M2, ANQ, OUT Y10', cut: true, blocks: ['a X12', 'b X12', 'a X10'], ans: ['b X12'], put: [0], write: true, more: 'ふだんのラインの回路、全部' },
    set: (g) => { const P = g.sim.plant; P.tape.X10 = 1; P.cut.X11 = 1; }, done: (g) => g.fixed() === 3 && g.sim.plant.n.placed >= 2,
    hint: (g) => { const P = g.sim.plant, D = g.word('D2'); if (D === 15 && P.tape.X10) return '異常15。ワークがないのに、X10のランプが点いたままです。入口センサを見に行きましょう'; if (D === 11 && P.cut.X11) return '異常11。ワークは検査にいるのに、X11のランプが点きません。線をたどりましょう'; if (g.on('M90') || !P.k) return '直したら、黄色のリセット、緑の起動の順です'; if (!g.on('M1')) return 'まず、起動ボタンを押して、様子を見ましょう'; if (g.on('M2') && !g.on('Y10') && !g.on('X12') && g.fixed() < 3) return '運転中なのに、ベルトが動きません。ラダー盤で、電気が止まっている所を探しましょう'; return null; } },
], end: 'センサ、配線、ラダー。3種類の故障を、信号を頼りに見つけました。卒業です。おめでとうございます。' },
];

/* ことばを習う場所：id → [課, 歩]（歩は0から） */
export const WHERE = {}; for (const L of LESSONS) L.steps.forEach((s, k) => (s.teach || []).forEach((t) => { WHERE[t] = WHERE[t] || [L.id, k]; }));
