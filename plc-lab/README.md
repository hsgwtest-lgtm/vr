# PLC実験室 VR

実寸の工場に入り、動いているラインに手を出しながら、PLCとラダーを体で学ぶVR。
[PLC実験室](https://hsgwtest-lgtm.github.io/information/plc-lab/)（スマホ版）と同じPLCを、10ミリ秒ごとに動かしている。

公開先: https://hsgwtest-lgtm.github.io/vr/plc-lab/

## できること

- **ラインが目の前で動く**：供給 → 入口センサ → 検査 → 不良品の排出 → ロボットがパレットへ
- **ワークを持ち上げられる**：抜き取る・割りこませる・手でせき止める・浮いた蓋を押しこんで直す、など
- **食い違いは異常になる**：PLCの記憶（シフトレジスタ）と現物が合わないと、ブザーが鳴って止まる。操作盤に、理由と直し方が出る
- **安全レーザー**：手・体・ワークがさえぎると、安全リレーが動力を切る。手前の床では減速。扉・非常停止・断線でも止まる
- **復旧**：操作盤で「黄色のリセット → 緑の起動」
- **全リセット**：操作盤の青いボタンを2秒押す、またはメニューから。ワーク・設備・PLC・故障・学習の途中が、はじめに戻る
- **学習モード**：10課。センサに手をかざす、ブロックを差して回路を作る、レバーで書き込む、ロボットの代わりをする、故障を探す

## 操作

| やること | Quest 2 | 素手 | スマホ・PC |
| --- | --- | --- | --- |
| つかむ・押す・選ぶ | トリガー（ボタンは指でも押せる） | つまむ・指でふれる | タップ・ドラッグ |
| 移動 | スティックを前に倒し、床をねらって戻す | 床へ向けてつまみ、はなす | 床をタップ |
| 向き | スティック左右、または体ごと | 体ごと | ドラッグ（2本指で拡大） |
| メニュー | A・X、または左の手首にさわる | 左の手首にさわる | 画面のボタン |

## 異常の番号

| 番号 | 起きること | 番号 | 起きること |
| --- | --- | --- | --- |
| 11・13 | ワークが来ない | 21 | ロボット異常 |
| 12・14 | 予定にないワーク | 31 | 非常停止 |
| 15 | センサがふさがれた | 32 | 扉が開いた |
| 16・17 | 排出の異常 | 33・34 | 安全レーザー・柵の中に人 |

## ファイル

| 場所 | 中身 |
| --- | --- |
| `js/layout.js` | 工場の寸法と配置。計算と表示が、どちらもここを見る |
| `js/plc.js`・`js/programs.js` | PLC本体（PLC実験室と同じ物）と、ラインのラダー |
| `js/plant.js`・`js/phys.js`・`js/sim.js` | ライン・ロボット・安全の計算（描画なし） |
| `js/lessons.js`・`js/game.js`・`js/ladder.js` | 学習10課、進行と全リセット、差しこみ式のラダー |
| `js/main.js` ほか | 描画、手の操作、音、スマホ・PC版 |
| `voice/` | 案内の声 |

ビルドは不要。直したあとは、次を流す。

```
node plc-lab/tools/check.mjs                      # 自動検証（異常・安全・復旧・全10課）
python3 plc-lab/tools/build-fonts.py <@fontsource>  # 画面の文字を変えたとき
python3 plc-lab/tools/build-voice.py              # 学習で話す文を変えたとき
```

`sw.js` の `FILES` は、`js/` にファイルを足したら1行足す（忘れると自動検証が知らせる）。

## 使っているもの

- [Three.js](https://threejs.org/) r188、[cannon-es](https://github.com/pmndrs/cannon-es)（MIT、`vendor/`）
- Kosugi Maru（Apache License 2.0、`fonts/`）
- 案内の声：HTS Voice "Mei" released by MMDAgent Project Team, Copyright (c) 2009-2013 Nagoya Institute of Technology, Department of Computer Science（[CC BY 3.0](http://creativecommons.org/licenses/by/3.0/)、`voice/`）。読み上げは Open JTalk
