# スプラットルーム VR

3Dガウシアンスプラッティング（3DGS）の空間を Meta Quest 2 のブラウザで歩くPWA。描画は three.js と [Spark](https://github.com/sparkjsdev/spark)（どちらもMIT）。

- 用意した空間は20万点（軽い）と40万点（きれい）の2段階。自分の PLY / SPZ / SOG / SPLAT も開ける（同時に描くのは30万点まで）
- 空間を足すときは `splats/` に `名前-200k.compressed.ply` と `名前-400k.compressed.ply` を置き、`js/main.js` の `SCENES` に1行足す
- 間引きは `splat-transform 入力 -H 0 --decimate-adaptive 200000 中間.ply` のあと `splat-transform 中間.ply -m 出力.compressed.ply`
- `?debug` を付けると内部の値をコンソールから触れる

## スキャンデータの出典（どちらも CC BY 4.0、点を間引いて使用）

| ファイル | 作品 | 作者 |
| --- | --- | --- |
| `apartment-*` | [SA3D_R&D_XP47](https://superspl.at/view?id=cdcec084) | Stephane Agullo（https://sa3d.fr） |
| `hall-*` | [Knock Community Hall](https://superspl.at/scene/0ff2e6dc) | scbenoit |
