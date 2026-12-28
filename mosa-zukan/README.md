# モササウルス図鑑 VR

骨格・食べもののゆくえ・生態・大きさくらべ・今の生きもの、の5章で学ぶ体験型の図鑑。全37場面、読み上げつき。各章の終わりにクイズが1問ある。

| やること | Quest 2 | スマホ・PC |
| --- | --- | --- |
| 選ぶ・調べる・撃つ | コントローラーの光でさして、人差し指のトリガー | タップ、クリック |
| 窓を動かす（説明・操作・クイズ） | 「つかんで動かす」を引き金でつかむ。中指のボタンなら、窓のどこでもつかめる | 説明の上のつまみを上下に動かす。タップで小さくする |
| 窓の大きさ | 「大きさ」を引っぱる。つかんだままスティック左右、または両手で広げる（上下は遠さ） | 「文字の大きさ」 |
| 見まわす | 頭を動かす | ドラッグ |
| 場面を進める | 手元の「次へ」 | 「次へ」、矢印キー |

- 骨格の章では、皮膚・骨・内臓を切りかえられる。部品をさすと名前が出る
- 食べもののゆくえでは、胃液をかけて魚を溶かし、アミノ酸をひだへ送り、筋肉に組みこむ
- 大きさくらべでは、動物をさすと、そのすぐ横へ移る

## 内容の確かさ

説明ごとに「化石の証拠」「近い生きものからの推定」「研究者が議論中」の印をつけている。

- 内臓の柔らかい部分は、ほとんど化石に残らない。消化の道すじは、今のオオトカゲなどからの推定
- 大きさは約12メートルに合わせた（「ガブリ VR」の21メートルは、ゲーム用の大きさ）
- 子孫は残っていない。オオトカゲは、子孫ではなく親せき
- 赤ちゃんの大きさ、体の色、体の中の景色は想像

おもな資料：

- [Mosasaurus（Wikipedia）](https://en.wikipedia.org/wiki/Mosasaurus)：全長、骨の数、歯、目と鼻
- [Lindgren ほか 2010, PLoS ONE](https://pmc.ncbi.nlm.nih.gov/articles/PMC2918493)：近縁のプラテカルプス。気管支、内臓のしみ、腸の中の魚の骨、尾ビレ
- [Mosasaurus の最後の食事（National Geographic）](https://www.nationalgeographic.com/science/article/a-mosasaurs-last-meal)、[モササウルス類の食べもの（Smithsonian）](https://ocean.si.edu/node/110281)
- [海で生まれた赤ちゃん（Yale 大学）](https://news.yale.edu/2015/04/10/new-beginning-baby-mosasaurs-thanks-yale-research)
- [オオトカゲとの近さ（ユトレヒト大学）](https://www.uu.nl/en/news/new-insights-into-the-evolution-and-paleoecology-of-mosasaurs-most-comprehensive-study-to-date)

## ファイル

| ファイル | 役割 |
| --- | --- |
| `js/text.js` | 文章・章・クイズ・部品の名前。ここを直せば内容が変わる |
| `js/stages.js` | 場面ごとの立つ場所と、起こること |
| `js/ride.js` | 体の中（消化の道と、血の道） |
| `js/ui.js` | 説明板、ボタン、名札、クイズ |
| `js/main.js` | 起動、入力、章の進行 |
| `js/beast.js` `js/sea.js` `js/kit.js` `js/fx.js` `js/school.js` `js/sound.js` | 体と透視 ／ 光 ／ 形づくり ／ あわ ／ 小魚 ／ 音 |

## 作り直すとき

- 骨格・内臓・動物の形：`python3 mosa-zukan/tools/build-models.py`（体の輪郭は `gaburi/tools/build-beast.py` を使う）
- 文章を変えたら：`python3 mosa-zukan/tools/build-voice.py` と `python3 mosa-zukan/tools/build-fonts.py <@fontsource の場所>`

## 使っているもの

- WebXR + Three.js（`vendor/` に同梱、MITライセンス）。ビルド不要
- 文字：BIZ UDGothic、Shippori Mincho B1（SIL Open Font License）
- 読み上げ：Open JTalk と HTS Voice "Mei"（CC BY 3.0、`voice/LICENSE.txt`）
