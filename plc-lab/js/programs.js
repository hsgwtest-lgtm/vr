// ラダー。1行が1回路（PLC実験室と同じ書き方）
const alarm = (cond, code) => `${cond}, ANI M90, MOV K${code} D2, SET M90`;
export const LINE = `
## 運転準備と自動運転
# 安全が正常で、安全リレーが入り、異常がなければ準備OK
LD X7, AND X5, AND X6, AND X22, AND X20, ANI M90, OUT M0
# 起動で自動運転。停止か、準備が切れたら解除
LD X0, OR M1, ANI X1, AND M0, AND X4, OUT M1
# 起動予告を1.5秒鳴らしてから動かす
LD M1, OUT T0 K15
LD T0, AND M1, OUT M2, OUT Y33
## 供給とコンベア
# ベルトが1.1m進むたびに1個送り出す
LD SM402, MOV K21 C1
LD X16, OUT C1 K22
LD C1, AND X17, AND M2, SET Y13
LD Y13, OUT T1 K3
LD T1, RST Y13, RST C1
# 終端にワークがない間だけ動く。手動では、白ボタンを押す間だけ
LD M2, ANI X12, LDI X4, AND X3, AND M0, ORB, OUT Y10
## 検査と排出
# 背の高い不良品を見つけたら記憶
LDP X13, SET M50
# ベルトが5cm進むたびに、記憶も1つ先へ送る
LDP X16, SFTL M50 M100 K16 K1, RST M50
# 60cm（12ピッチ）先で押し出し、前進端で戻す
LDP M112, OR Y12, ANI X14, OUT Y12
# 押し出したワークが、赤箱に落ちたかを確かめる
LDP M112, SET M27
LDP X24, RST M27
## 在荷の追跡：ワークがいるはずの場所を記憶する
# 入口を通ったら記憶
LDP X10, SET M20
LDP X16, SFTL M20 M200 K24 K1, RST M20
# 検査に来るはずの時期（前後10cm）
LD M217, OR M218, OR M219, OR M220, OR M221, OUT M21
# 記憶どおりに来た。次の区間の記憶へ
LDP X11, AND M21, ZRST M217 M221, SET M26
# リセットのあとしばらくは、記憶がなくても通す
LDP X11, ANI M21, AND M25, SET M26
LDP X16, SFTL M26 M250 K52 K1, RST M26
# 押し出した不良品は、在荷の記憶からも消す
LDP M112, ZRST M260 M264
# 終端に来るはずの時期
LD M296, OR M297, OR M298, OR M299, OR M300, OUT M31
# 記憶どおりなら良品、履歴がなければ手直し行き
LDP X12, AND M31, ZRST M296 M300, SET M32
LDP X12, ANI M31, AND M35, SET M33
LD M35, AND M2, AND X12, AND X30, ANI M32, ANI M33, SET M33
## ロボット
# 行き先の番号を先に出す（手直し行きは4）
LD M33, OR M43, OUT Y36
# ワークがあり、待機中で、行き先があれば起動
LD M32, AND X35, OR M33, AND X12, AND X30, AND M2, OUT T4 K2
LD T4, SET Y30
LDP Y30, AND M32, SET M42, RST M32
LDP Y30, AND M33, SET M43, RST M33
# 完了を受けたら起動を落とす
LD X32, OR X34, RST Y30
# 積むたびに、生産数と置き位置を進める
LDP X32, AND M42, INC D0, INC D200, RST M42
LDP X32, AND M43, INC D3, RST M43
# 6個で満杯。位置を0へ戻して、パレットを交換
LD>= D200 K6, MOV K0 D200, SET M40
LD M40, OUT Y32
LD M40, ANI X35, RST M40
# 減速エリアに人がいる間は、ロボットをゆっくり動かす
LDI X21, OUT Y37
## 異常の検出：最初に起きた1つだけを残す
${alarm('LDI X7', 31)}
${alarm('LDI X6', 33)}
${alarm('LDI X5', 32)}
${alarm('LDI X22', 34)}
# 入口は通ったのに、検査に来ない
${alarm('LD M222', 11)}
# 入口を通っていないのに、検査に来た
${alarm('LDP X11, ANI M21, ANI M25', 12)}
# 検査は通ったのに、終端に来ない
${alarm('LD M301', 13)}
# 検査を通っていないのに、終端に来た
${alarm('LDP X12, ANI M31, ANI M35', 14)}
# 動いているのに、センサが2.5秒さえぎられたまま
LD X10, OR X11, AND Y10, OUT T7 K25
${alarm('LD T7', 15)}
LD M27, OUT T3 K25
${alarm('LD T3', 16)}
LD Y12, ANI X14, OUT T9 K12
${alarm('LD T9', 17)}
${alarm('LD X34', 21)}
## リセット：安全がそろっていなければ効かない
LDP X2, AND X5, AND X6, AND X7, AND X22, OUT M91
# 食い違いのあとは、在荷の記憶を消して、照合を休む
LD M91, AND>= D2 K11, AND<= D2 K21, OUT M92
LD M92, SET M25, SET M35, ZRST M200 M223, ZRST M250 M302, ZRST M26 M27, RST M20, RST C2, RST C3
LD M92, RST M32, RST M33, RST Y12
LD M91, AND= D2 K21, RST M42, RST M43, RST Y30
LD M91, RST M90, MOV K0 D2
LD X2, OUT Y31
# RUNの直後も、ベルトに何が載っているか分からないので、照合を休む
LD SM402, SET M25, SET M35
# ベルト1本ぶん進んだら、照合を再開
LD M25, AND X16, OUT C2 K25
LD C2, RST M25, RST C2
LD M35, AND X16, OUT C3 K52
LD C3, RST M35, RST C3
## 表示：次に押すボタンが点滅する
LD M1, LD M0, ANI M1, AND SM412, ORB, OUT Y0
LD M90, OUT Y1
LD M90, AND X5, AND X6, AND X7, AND X22, AND SM412, OUT Y2
LDI X4, OUT Y3
LD M2, OUT Y7
LD M0, ANI M2, OR Y37, OUT Y6
LD M90, AND SM412, OUT Y5
# ブザー：起動予告と、異常の最初の3秒
LD M90, OUT T10 K30
LD M90, ANI T10, AND SM412, LD M1, ANI T0, ORB, OUT Y4
`;
