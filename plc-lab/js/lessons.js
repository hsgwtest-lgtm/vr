// 学習モード：VRで体を使って学ぶ10課。1歩ごとに「聞く → やる → できたら次へ」
//   say：話すこと　do：やること　at：案内ロボットの立つ所　look：光らせる場所
//   set：始めるときの準備　tick：10msごとの見張り（m はその歩だけの覚え書き）　done：できたか　hint：困ったときの一言
import { EYES, S, BELT, TABLE, FIX } from './layout.js';

const at = (w) => w.p.x - BELT.x0;
const near = (g, x, z, r) => Math.hypot(g.body.x - x, g.body.z - z) < r;
const pressed = (n) => ({ tick: (g, m) => { if (g.on(n)) m.ok = 1; }, done: (g, m) => m.ok });
const built = { done: (g) => g.board.written && g.board.right };
const HINT = (o) => (g) => { const b = g.board; if (b.msg) return b.msg; const k = b.wrong(); if (k < 0) return b.written ? null : 'レバーを下げて、PLCに書き込みましょう'; const s = b.sockets[k]; if (s.has < 0) return null; const id = b.blocks[s.has].id; return b.written || b.full ? o[id] || 'ちがうブロックのようです。ほかのブロックを試しましょう' : null; };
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
const EMPTY = { ng: [], stock: 5 };

export const LESSONS = [
{ id: 1, stage: '基礎', title: '信号を見る', sub: '入力Xと出力Y', prog: 'LD X0, OUT Y0\nLD X10, OUT Y6, OUT Y3', plant: EMPTY, steps: [
  { say: 'PLCは、設備の頭脳です。まず、目に見えない信号を、見えるようにしましょう。', do: '信号メガネを取って、顔に近づける', at: 'line', look: 'glass', set: (g) => { g.glass = false; }, done: (g) => g.glass, hint: (g) => (g.t0 > 14 ? 'メガネは、私のトレイの上です。ねらってトリガーを引くと、手元に来ます' : null) },
  { say: '光る札は、PLCにつながる信号です。Xは入力。機械からPLCへ届く知らせです。', do: '入口センサ X10 の光を、手でさえぎる', at: 'line', look: 'X10', ...pressed('X10') },
  { say: '青い光が、PLCへ走りました。ボタンも入力です。', do: '操作盤の、緑の起動ボタン X0 を押す', at: 'panel', look: 'X0', ...pressed('X0') },
  { say: 'PLCがX0を見て、緑のランプY0を点けました。Yは出力。PLCから機械への命令です。', do: 'Yの札を1つ、指でさわる', at: 'panel', look: 'Y0', set: (g) => { g.touch = ''; }, done: (g) => /^Y/.test(g.touch), hint: (g) => (/^X/.test(g.touch) ? 'それは入力です。頭文字がYの札を探しましょう' : null) },
  { say: '信号は、この制御盤の中のPLCに集まります。番号の小さなランプで、入り切りが分かります。', do: '制御盤の前まで行く', at: 'cabinet', look: 'plc', done: (g) => near(g, -4.1, -1.5, 1.15), hint: () => 'スティックを前に倒して、行きたい床をねらい、指をはなします' },
], end: '入力を見て、計算して、出力を出す。PLCはこれを、1秒に100回くり返しています。' },

{ id: 2, stage: '基礎', title: 'はじめてのラダー', sub: 'a接点とb接点', plant: EMPTY, steps: [
  { say: 'ラダーは、左の線から右の線へ、電気を通す図です。ブロックを差して作ります。', do: 'a接点X0と、コイルY0を差す', at: 'board', look: 'tray', board: { tpl: 'LDQ, OUTQ', blocks: ['a X0', 'b X0', 'o Y0'], ans: ['a X0', 'o Y0'] }, done: (g) => g.board.right, hint: (g) => (g.board.full && g.board.wrong() >= 0 ? '斜線があるほうは、b接点です。斜線のないほうを使います' : null) },
  { say: 'できました。では、この回路をPLCに送ります。', do: '赤いレバーを下げて、書き込む', at: 'board', look: 'lever', ...built },
  { say: 'a接点は、ONのときに通ります。', do: '手元の起動ボタンを押して、Y0を点ける', at: 'board', look: 'X0b', tick: (g, m) => { if (g.on('Y0')) m.ok = 1; }, done: (g, m) => m.ok },
  { say: '次は、斜線の入ったb接点に替えてみましょう。', do: 'a接点を抜いて、b接点X0を差し、書き込む', at: 'board', look: 'tray', set: (g) => { g.board.ans = ['b X0', 'o Y0']; g.board.written = false; }, ...built, hint: (g) => (g.board.right ? 'レバーを下げて、書き込みましょう' : null) },
  { say: '何も押していないのに、点きました。b接点は、OFFのときに通ります。', do: '起動ボタンを押して、消えるのを見る', at: 'board', look: 'X0b', tick: (g, m) => { if (g.on('X0') && !g.on('Y0')) m.ok = 1; }, done: (g, m) => m.ok },
], end: 'a接点はONで通る。b接点はOFFで通る。ラダーは、この2つの組み合わせです。' },

{ id: 3, stage: '基礎', title: '自己保持', sub: '離しても動き続ける', plant: EMPTY, steps: [
  { say: '起動ボタンで、コンベアを動かします。', do: '起動ボタンを押して、離す', at: 'board', look: 'X0b', board: { tpl: 'LD X0, OUT Y10', write: true }, tick: (g, m) => { if (g.on('X0') && g.on('Y10')) m.a = 1; if (m.a && !g.on('X0')) m.t = (m.t || 0) + 10; }, done: (g, m) => m.t > 700 },
  { say: '離すと止まります。ボタンは、押している間しかONになりません。Y10自身の接点を、並列に足しましょう。', do: '下の段に差して、書き込む', at: 'board', look: 'tray', board: { tpl: 'LD X0, ORQ, OUT Y10', blocks: ['a Y10', 'b Y10', 'a X1'], ans: ['a Y10'] }, ...built, hint: HINT({ 'b Y10': 'b接点だと、止まっているときに通って、すぐ動き出します', 'a X1': 'X1は停止ボタンです。動き続ける役目は、Y10自身の接点です' }) },
  { say: 'もう一度、起動してみましょう。', do: '起動ボタンを押して、離す', at: 'board', look: 'X0b', tick: (g, m) => { m.t = g.on('Y10') && !g.on('X0') ? (m.t || 0) + 10 : 0; }, done: (g, m) => m.t > 1500 },
  { say: '離しても動き続けます。自分の接点で、自分を保つ。これが自己保持です。', do: '停止ボタンを押してみる', at: 'board', look: 'X1b', ...pressed('X1') },
  { say: '止まりません！止める条件を、まだ書いていないからです。', do: '非常停止を押して、止める', at: 'board', look: 'X7b', done: (g) => !g.sim.plant.k },
  { say: '押したら切れる接点を、直列に入れます。停止ボタンX1の、どちらの接点でしょう。', do: 'ブロックを選んで差し、書き込む', at: 'board', look: 'tray', board: { tpl: 'LD X0, OR Y10, ANQ, OUT Y10', blocks: ['a X1', 'b X1', 'b X0'], ans: ['b X1'] }, ...built, hint: HINT({ 'a X1': 'a接点だと、停止を押している間しか動きません。押したら切れるのは、b接点です', 'b X0': 'X0は起動ボタンです。止めるのは、停止ボタンX1です' }) },
  { say: '非常停止を戻します。戻しただけでは動きません。', do: '非常停止をつかんで回し、黄色のリセットを押す', at: 'board', look: 'X7b', done: (g) => g.sim.plant.k && !g.sim.plant.es, hint: (g) => (g.sim.plant.es ? null : '黄色のリセットボタンを押しましょう') },
  { say: '仕上げです。起動で動き、停止で止まるか、確かめましょう。', do: '起動 → 停止の順に押す', at: 'board', look: 'X0b', tick: (g, m) => { if (g.on('Y10') && !g.on('X0')) m.a = 1; if (m.a && g.on('X1') && !g.on('Y10')) m.ok = 1; }, done: (g, m) => m.ok },
], end: '起動は並列、停止はb接点で直列。どの機械にも入っている、いちばん大事な形です。' },

{ id: 4, stage: '基礎', title: 'タイマ', sub: '3秒知らせてから動かす', plant: EMPTY, steps: [
  { say: '大きな機械は、動く前に音で知らせます。3秒鳴らしてから、動く回路にしましょう。', do: '3つの空きに差して、書き込む', at: 'board', look: 'tray', board: { tpl: '# 起動を M0 が覚える\nLD X0, OR M0, ANI X1, OUT M0\n# M0 がONの時間を測る\nLD M0, OUTQ\n# 測っている間だけ、ブザー\nLD M0, ANQ, OUT Y4\n# 3秒たったら、コンベア\nLDQ, OUT Y10', blocks: ['a T0', 'b T0', 'o T0 K30', 'a X0'], ans: ['o T0 K30', 'b T0', 'a T0'] }, ...built, hint: HINT({ 'a T0': '3秒たったら入るのがa接点、たったら切れるのがb接点です', 'b T0': '3秒たったら入るのがa接点、たったら切れるのがb接点です', 'a X0': '起動ボタンは、離すと切れてしまいます。T0の接点を使います' }) },
  { say: 'K30は、0.1秒が30個で3秒です。', do: '起動ボタンを押して、3秒待つ', at: 'board', look: 'X0b', tick: (g, m) => { if (g.on('Y4')) m.a = 1; if (m.a && g.on('Y10') && !g.on('Y4')) m.ok = 1; }, done: (g, m) => m.ok },
  { say: '音がやんで、動き出しました。条件が切れると、タイマは0に戻ります。', do: '停止ボタンで止める', at: 'board', look: 'X1b', done: (g) => !g.on('M0') },
], end: '覚えるのはM0、測るのはT0、動かすのはY。役目を分けると、読みやすくなります。' },

{ id: 5, stage: '実践', title: 'カウンタ', sub: '手で載せて、3個で止める', plant: EMPTY, steps: [
  { say: '入口センサで数えて、3個でコンベアを止めます。', do: '2つの空きに差して、書き込む', at: 'board', look: 'tray', board: { tpl: '# 起動で動き、数がそろったら止まる\nLD X0, OR Y10, ANI X1, ANQ, OUT Y10\n# 通るたびに1つ数える\nLDQ, OUT C0 K3\n# そろったら、緑ランプ\nLD C0, OUT Y0\nLD X2, RST C0', blocks: ['a C0', 'b C0', 'a X10', 'a X12'], ans: ['b C0', 'a X10'] }, ...built, hint: HINT({ 'a C0': 'a接点だと、3個そろうまで動きません。そろったら切れる接点を使います', 'a X12': 'X12は終端のセンサです。数えるのは、入口のX10です', 'b C0': '数えるきっかけは、入口センサX10です' }) },
  { say: 'では、あなたがワークを流してください。左の台車にあります。', do: '起動して、ワークを3個、ベルトの左はしに載せる', at: 'cart', look: 'cart', count: (g) => [g.word('C0'), 3], done: (g) => g.on('C0') && Math.abs(g.sim.plant.v) < 0.01, hint: (g) => (!g.on('Y10') && !g.on('C0') ? 'まず、起動ボタンを押しましょう' : g.sim.plant.parts.some((w) => w.where === 'belt' && at(w) > S.in + 0.1) && !g.word('C0') ? '入口センサより左に載せないと、数えられません' : null) },
  { say: '3個で止まりました。カウンタは、リセットするまで数を忘れません。', do: '黄色のリセットで、0に戻す', at: 'panel', look: 'X2', done: (g) => !g.on('C0') && !g.word('C0') },
  { say: 'ところで、センサは、ワークと手を見分けられるでしょうか。', do: '起動して、入口の光を手で3回さえぎる', at: 'line', look: 'X10', count: (g) => [g.word('C0'), 3], done: (g) => g.on('C0'), hint: (g) => (!g.on('Y10') && !g.on('C0') ? 'まず、起動ボタンを押しましょう' : null) },
], end: '手も1個に数えました。センサに分かるのは「光がさえぎられた」ことだけ。覚えておきたい弱点です。' },

{ id: 6, stage: '実践', title: '安全レーザー', sub: '止まる・勝手に動かない', main: true, steps: [
  { say: 'ロボットの前の赤い光が、安全レーザーです。その手前の床にも、見張りの範囲があります。', do: '床の黄色い枠に入る', at: 'cell', look: 'warn', done: (g) => !g.sim.plant.warn, hint: () => 'ロボットの正面へ移動します' },
  { say: 'ロボットがゆっくりになりました。近づく人を、先に見つけています。', do: '赤いレーザーに、手を入れる', at: 'cell', look: 'X6', done: (g) => !g.sim.plant.curtain },
  { say: 'すぐ止まりました。PLCを通さず、安全リレーが直接、動力を切っています。', do: '手を引いて、2秒待つ', at: 'cell', look: 'X6', tick: (g, m) => { m.t = g.sim.plant.curtain && g.sim.plant.zone ? (m.t || 0) + 10 : 0; }, done: (g, m) => m.t > 2000 },
  { say: '手を引いても、動き出しません。人の合図なしに動く機械は、危険だからです。', do: '黄色のリセット、緑の起動の順に押す', at: 'panel', look: 'X2', done: (g) => g.on('M2'), hint: (g) => (!g.sim.plant.safe ? '手や体が、まだレーザーか柵の中にあります' : g.on('M90') ? '黄色のリセットを押しましょう' : null) },
  { say: 'では、レーザーの線が切れたら、どうなるでしょう。', do: '柱の下の、赤いコネクタを引き抜く', at: 'panel', look: 'plugX6', done: (g) => g.sim.plant.cut.X6 },
  { say: '線が切れても、止まりました。正常なときに電気を流しておくと、断線に気づけます。', do: 'コネクタを差し直して、リセット、起動', at: 'panel', look: 'plugX6', done: (g) => !g.sim.plant.cut.X6 && g.on('M2'), hint: (g) => (g.sim.plant.cut.X6 ? 'コネクタを、元の差しこみ口に近づけて離します' : g.on('M90') ? '黄色のリセット、緑の起動の順です' : null) },
], end: '壊れたら止まる。戻しても、勝手に動かない。この2つが、安全回路の約束です。' },

{ id: 7, stage: '実践', title: '異常と復旧', sub: 'PLCの記憶をだましてみる', main: true, glass: true, steps: [
  { say: 'ベルトの上の青い札は、PLCの記憶です。入口を通ったワークの場所を、追いかけています。', do: '入口と検査のあいだで、ワークを1つ持ち上げる', at: 'line', look: 'lane', tick: (g, m) => { for (const h of g.sim.plant.hands) if (h.hold && h.from === 'belt' && h.s > S.in && h.s < S.insp) m.ok = 1; }, done: (g, m) => m.ok, hint: (g) => (g.on('M90') ? 'リセット、起動の順に押すと、また流れます' : !g.on('M2') ? '起動ボタンを押して、ラインを動かしましょう' : null) },
  { say: 'ワークがなくても、記憶の札だけが進みます。検査のセンサで、食い違いが見つかります。', do: '持ったまま、検査の柱を見る', at: 'line', look: 'X11', done: (g) => g.on('M90'), hint: (g, m) => (g.t0 > 9 ? '戻しましたね。もう一度、持ち上げてみましょう' : null) },
  { say: 'ワークが来ない、という異常で止まりました。操作盤に、理由と直し方が出ています。', do: '黄色のリセット、緑の起動の順に押す', at: 'panel', look: 'X2', done: (g) => g.on('M2'), hint: (g) => (!g.sim.plant.safe ? 'レーザーや柵の中から、手を出しましょう' : null) },
  { say: 'こんどは、見つからないように戻します。記憶の札の真下に置けば、異常になりません。', do: 'ワークを持ち上げて、札の真下に戻す', at: 'line', look: 'lane', tick: (g, m) => { const P = g.sim.plant; for (const h of P.hands) if (h.hold && h.from === 'belt' && h.s > S.in && h.s < S.insp) m.w = h.hold; if (m.w && m.w.where === 'belt' && at(m.w) > S.insp + 0.12 && !g.on('M90')) m.ok = 1; if (g.on('M90')) m.w = null; }, done: (g, m) => m.ok, hint: (g) => (g.on('M90') ? 'ずれが10cmを超えたようです。リセット、起動で、もう一度' : !g.on('M2') ? '起動ボタンを押しましょう' : null) },
], end: '記憶と現物が合っているかを、いつも照らし合わせる。だから、抜き取りも割りこみも見つかります。' },

{ id: 8, stage: '応用', title: '不良品を追いかける', sub: 'シフトレジスタ', glass: true, plant: { ng: [0, 1, 0, 1, 1], stock: 5 }, steps: [
  { say: '検査は、背の高い不良品を見つけます。でも、はじく板は60cm先です。ベルトが5cm進むたびに、記憶も1つ進みます。', do: '板まで何個ぶんか考えて、差して書き込む', at: 'board', look: 'tray', board: { tpl: '# 背の高い不良品を記憶\nLDP X13, SET M50\n# 5cm進むたびに、1つ先へ送る\nLDP X16, SFTL M50 M100 K16 K1, RST M50\n# 記憶が板の前に来たら、押し出す\nLDQ, OR Y12, ANI X14, OUT Y12', base: RUNFEED + '\nLD M1, ANI X12, OUT Y10\nLD M1, AND X12, AND X30, AND X35, SET Y30\nLD X32, RST Y30' + PALLET, blocks: ['p M106', 'p M112', 'p M115'], ans: ['p M112'] }, ...built, hint: HINT({ 'p M106': 'M106は6個先で30cm。板の手前で、空振りします。60÷5は、いくつでしょう', 'p M115': 'M115は15個先で75cm。もう通りすぎています。60÷5は、いくつでしょう' }) },
  { say: '赤い札が、不良の記憶です。ワークと一緒に進んでいきます。', do: '起動して、不良品が2個はじかれるのを見る', at: 'line', look: 'rej', count: (g) => [g.sim.plant.n.rejNg, 2], set: (g) => { g.sim.plant.n.rejNg = g.sim.plant.n.rejOk = 0; }, done: (g) => g.sim.plant.n.rejNg >= 2, hint: (g) => (!g.on('M1') ? '起動ボタンを押しましょう' : null) },
], end: '60÷5で12。時間ではなく、進んだ距離で送るので、途中で止まってもずれません。' },

{ id: 9, stage: '応用', title: 'ロボットと握手', sub: 'あなたがロボット役', plant: { ng: [], stock: 0, manual: true }, table: true, prog: RUNFEED + '\nLD M1, ANI X11, OUT Y10\nLD M1, AND X11, AND X30, SET Y30\nLD X32, RST Y30\nLDP X32, INC D0', steps: [
  { say: 'ロボットは点検中です。しばらく、あなたが代わりをしてください。PLCの合図を待ちましょう。', do: '起動を押して、Y30が点くのを待つ', at: 'panel', look: 'X0', done: (g) => g.on('Y30') },
  { say: 'Y30が点きました。「始めて」の合図です。', do: '検査の前のワークを取って、手前の台に置く', at: 'table', look: 'table', done: (g) => g.sim.plant.man.busy && g.sim.plant.parts.some((w) => w.where === 'free' && Math.abs(w.p.x - TABLE.x) < TABLE.w / 2 + 0.05 && Math.abs(w.p.z - TABLE.z) < TABLE.d / 2 + 0.05 && w.p.y > TABLE.y) },
  { say: '置いただけでは、PLCには分かりません。', do: '白いボタンで「完了 X32」を知らせる', at: 'panel', look: 'X3', tick: (g, m) => { if (g.on('X32')) m.ok = 1; }, done: (g, m) => m.ok },
  { say: 'PLCは完了を見て、Y30を消しました。相手の返事を見てから、次へ進む。これがハンドシェイク、握手です。', do: 'あと2個、続ける', at: 'table', look: 'Y30', count: (g) => [g.word('D0'), 3], done: (g) => g.word('D0') >= 3, hint: (g) => (g.sim.plant.man.busy ? '台に置いたら、白いボタンで完了を知らせます' : null) },
  { say: 'お疲れさまでした。この役目を、ロボットにゆずりましょう。', do: '3つの空きに差して、書き込む', at: 'board', look: 'tray', set: (g) => g.scene({ ng: [], stock: 0 }), board: { tpl: '# 終端にワークがあり、ロボットが待機中なら、起動\nLD M1, ANQ, ANQ, AND X35, SET Y30\n# 完了を受けたら、起動を落とす\nLDQ, RST Y30', base: RUNFEED + '\nLD M1, ANI X12, OUT Y10' + PALLET, blocks: ['a X12', 'a X30', 'a X31', 'a X32'], ans: ['a X12', 'a X30', 'a X32'], swap: [[0, 1]] }, ...built, hint: HINT({ 'a X31': 'X31は「動作中」です。始める条件は「待機中」のX30、終わりは「完了」のX32です', 'a X32': 'X32は「完了」です。起動を落とすほうに使います', 'a X12': 'X12は、始める条件のほうに使います', 'a X30': 'X30は、始める条件のほうに使います' }) },
  { say: 'では、働いてもらいましょう。', do: '起動して、ロボットが1個積むのを見る', at: 'cell', look: 'X0', done: (g) => g.sim.plant.n.placed >= 1, hint: (g) => (!g.sim.plant.k ? 'リセットを押してから、起動します' : !g.on('M1') ? '起動ボタンを押しましょう' : null) },
], end: '合図、作業、完了、合図を戻す。人とロボットでも、機械どうしでも、握手の形は同じです。' },

{ id: 10, stage: '応用', title: '卒業：ラインを直す', sub: '3つの故障を見つける', main: true, glass: false, plant: { stock: 5 }, fault: true, steps: [
  { say: '夜勤からの引きつぎです。ラインが動きません。故障は3つ。原因を見つけて、直してください。', do: '3つ直して、良品を2個積む', at: 'line', look: '', count: (g) => [g.fixed(), 3],
    board: { tpl: '# 運転中で、終端にワークがない間だけ、コンベアを動かす\nLD M2, ANQ, OUT Y10', cut: true, blocks: ['a X12', 'b X12', 'a X10'], ans: ['b X12'], put: [0], write: true },
    set: (g) => { const P = g.sim.plant; P.tape.X10 = 1; P.cut.X11 = 1; }, done: (g) => g.fixed() === 3 && g.sim.plant.n.placed >= 2,
    hint: (g) => { const P = g.sim.plant, D = g.word('D2'); if (D === 15 && P.tape.X10) return '異常15。ワークがないのに、X10のランプが点いたままです。入口センサを見に行きましょう'; if (D === 11 && P.cut.X11) return '異常11。ワークは検査にいるのに、X11のランプが点きません。線をたどりましょう'; if (g.on('M90') || !P.k) return '直したら、黄色のリセット、緑の起動の順です'; if (!g.on('M1')) return 'まず、起動ボタンを押して、様子を見ましょう'; if (g.on('M2') && !g.on('Y10') && !g.on('X12') && g.fixed() < 3) return g.board.right ? '直したら、レバーで書き込みます' : '運転中なのに、ベルトが動きません。ラダー盤で、電気が止まっている所を探しましょう'; return null; } },
], end: 'センサ、配線、プログラム。3種類の故障を、信号を頼りに見つけました。卒業です。おめでとうございます。' },
];
