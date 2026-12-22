// 習うことばの一覧。学習で「説明してから使う」の決まりと、盤に出る「新しく習うこと」の説明、記号を指さしたときの札が、どれもここを見る
//   id：しるし　name：名前　sym：盤に大きく描く見本（ブロックの書き方か、図の名前）　text：ひとことの説明
//   say：教える歩の文に、必ず入っている言葉（tools/check.mjs が調べる）
export const WORDS = [
  { id: 'X', name: '入力 X', text: '機械からPLCへ届く知らせ', say: /「入力」/ },
  { id: 'ON', name: 'ONとOFF', text: '信号があるのがON、ないのがOFF', say: /「ON」.*「OFF」/ },
  { id: 'Y', name: '出力 Y', text: 'PLCから機械への命令', say: /「出力」/ },
  { id: 'LAD', name: 'ラダー', text: '左の線から右の線へ、電気を通す図', say: /「ラダー」は/ },
  { id: 'NO', name: 'a接点', sym: 'a X0', text: 'ONのとき、電気を通す', say: /「a接点」/ },
  { id: 'OUT', name: 'コイル', sym: 'o Y0', text: '電気が届いている間、ONになる', say: /「コイル」/ },
  { id: 'WR', name: '書き込む', text: '回路を、PLCへ送る', say: /「書き込む」/ },
  { id: 'NC', name: 'b接点', sym: 'b X0', text: 'OFFのとき、電気を通す', say: /「b接点」/ },
  { id: 'AND', name: '直列', sym: '直列', text: '両方が通ったら、電気が届く。「かつ」', say: /「直列」/ },
  { id: 'OR', name: '並列', sym: '並列', text: 'どちらかが通れば、電気が届く。「または」', say: /「並列」/ },
  { id: 'SELF', name: '自己保持', sym: '保持', text: '自分の接点で、自分をONに保つ', say: /「自己保持」/ },
  { id: 'M', name: '内部リレー M', sym: 'o M0', text: 'PLCの中だけで使う、メモ用のスイッチ', say: /「内部リレー」.*メモ用/ },
  { id: 'T', name: 'タイマ T', sym: 'o T0 K20', text: 'ONの時間を測り、設定した秒数でONになる', say: /「タイマ」/ },
  { id: 'K', name: 'K（設定の数）', text: '時間なら0.1秒きざみ、回数ならそのままの数', say: /K20 は、0\.1秒が20個/ },
  { id: 'SET', name: 'SET', sym: 's Y0', text: '一度ONにしたら、RSTまでONのまま', say: /「SET」/ },
  { id: 'RST', name: 'RST', sym: 'r Y0', text: 'OFFにする。数なら、0に戻す', say: /「RST」/ },
  { id: 'C', name: 'カウンタ C', sym: 'o C0 K3', text: 'ONになった回数を数え、設定した回数でONになる', say: /「カウンタ」/ },
  { id: 'D', name: '数の箱 D と INC', sym: 'i D0', text: 'Dは数を入れる箱。INCは、その数に1を足す', say: /「D0」.*「INC」/ },
  { id: 'P', name: '立上り接点', sym: 'p X10', text: 'ONになった瞬間の、1回だけ電気を通す', say: /「立上り接点」/ },
  { id: 'SR', name: '安全リレー', text: 'PLCを通さず、動力を直接切る部品', say: /「安全リレー」/ },
  { id: 'HS', name: 'ハンドシェイク', text: '相手の返事を見てから、次へ進むこと', say: /「ハンドシェイク」/ },
  { id: 'SFTL', name: 'SFTL', sym: '送り', text: '合図のたびに、メモの列をとなりへ1つ送る', say: /「SFTL」/ },
];
export const WORD = Object.fromEntries(WORDS.map((w) => [w.id, w]));
/* 文の中に出たら、もう習っていないといけないことば */
export const TERMS = [[/ラダー(?!盤)/, 'LAD'], [/a接点/, 'NO'], [/b接点/, 'NC'], [/接点/, 'NO'], [/コイル/, 'OUT'], [/書き込/, 'WR'], [/直列/, 'AND'], [/並列/, 'OR'], [/自己保持/, 'SELF'], [/内部リレー/, 'M'], [/タイマ/, 'T'], [/カウンタ/, 'C'], [/SET/, 'SET'], [/RST/, 'RST'], [/INC/, 'D'], [/立上り/, 'P'], [/SFTL/, 'SFTL'], [/安全リレー/, 'SR'], [/ハンドシェイク/, 'HS'], [/ON|OFF/, 'ON'], [/入力/, 'X'], [/出力/, 'Y'], [/K\d/, 'K'], [/\bX\d/, 'X'], [/\bY\d/, 'Y'], [/\bM\d/, 'M'], [/\bT\d/, 'T'], [/\bC\d/, 'C'], [/\bD\d/, 'D']];

/* ---- 盤の記号を指さしたときの説明：[見出し, くわしく] ---- */
const KIND = { X: '入力。機械からPLCへ届く知らせ', Y: '出力。PLCから機械への命令', M: '内部リレー。PLCの中だけのメモ', T: 'タイマ。設定した時間がたつとON', C: 'カウンタ。設定した回数になるとON', D: '数を入れておく箱', SM: 'PLCが自分で動かす接点' };
const CON = { NO: ['a接点', 'ONのとき、電気を通す'], NC: ['b接点', 'OFFのとき、電気を通す'], P: ['立上り接点', 'ONになった瞬間だけ、電気を通す'], F: ['立下り接点', 'OFFになった瞬間だけ、電気を通す'] };
const who = (d, nm) => { const n = nm(d), k = KIND[/^[A-Z]+/.exec(d)[0]] || ''; return `${d}${n && !k.startsWith(n) ? `（${n}）` : ''}は、${k}`; };
export function explain(q, nm = () => '') {
  if (q.t === 'Q' || q.op === 'Q') return ['空いた所', 'ここに、ブロックを差します'];
  if (CON[q.t]) return [`${CON[q.t][0]}：${CON[q.t][1]}`, who(q.d, nm)];
  if (q.t) return ['くらべる接点：式が合っている間、電気を通す', `${q.a} と ${q.b} の数をくらべています`];
  const [a, b, c] = q.a || [], k = q.k && +q.k.slice(1);
  switch (q.op) {
    case 'OUT': if (a[0] === 'T') return ['タイマ：ONになってからの時間を測る', `${q.k} は ${(k / 10).toFixed(1)}秒。途中でOFFになると、0に戻ります`]; if (a[0] === 'C') return ['カウンタ：ONになった回数を数える', `${q.k} は ${k}回。RSTするまで、数を忘れません`]; return ['コイル：電気が届いている間、ONになる', who(a, nm)];
    case 'SET': return ['SET：一度ONにしたら、RSTまでONのまま', who(a, nm)];
    case 'RST': return [`RST：${/^[CD]/.test(a) ? '数を、0に戻す' : 'OFFにする'}`, who(a, nm)];
    case 'INC': return ['INC：箱の数に、1を足す', who(a, nm)];
    case 'SFTL': return ['SFTL：メモの列を、となりへ1つ送る', `先頭の ${b} に ${a} を入れ、${+c.slice(1)}個ぶん送ります`];
    case 'MOV': return ['MOV：左の数を、右の箱へ写す', `${a} を ${b} へ`];
    case 'ZRST': return ['ZRST：まとめてRSTする', `${a} から ${b} までを、すべてOFFにします`];
  }
  return [q.op, ''];
}
