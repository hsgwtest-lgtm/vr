#!/usr/bin/env python3
"""案内の声を作る。使い方: python3 plc-lab/tools/build-voice.py [--kana]

話す文（voice-texts.mjs が集める）を Open JTalk の声「Mei」で読み、voice/pack.bin（mp3をつないだもの）と
voice/index.json（文 → [始まり, 長さ]）を書き出す。文を変えたら作り直す。--kana は読みの一覧だけを出す。
必要なもの: node、ffmpeg、pip install pyopenjtalk
"""
import json, os, re, subprocess, sys
import numpy as np, pyopenjtalk

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'voice')
LETTER = {'X': 'エックス', 'Y': 'ワイ', 'M': 'エム', 'T': 'ティー', 'C': 'シー', 'D': 'ディー', 'K': 'ケー'}
DIGIT = 'ゼロ イチ ニー サン ヨン ゴー ロク ナナ ハチ キュー'.split()

def number(n):
    """0〜199 を、ふつうの数として読む"""
    ten = ['', 'ジュウ', 'ニジュウ', 'サンジュウ', 'ヨンジュウ', 'ゴジュウ', 'ロクジュウ', 'ナナジュウ', 'ハチジュウ', 'キュウジュウ']
    return ('ヒャク' if n > 99 else '') + ten[n // 10 % 10] + (DIGIT[n % 10] if n % 10 or not n else '')

def device(m):
    """X10 → エックス イチゼロ（8進なので1けたずつ）、M112 → エム ヒャクジュウニ"""
    k, n = m.group(1), m.group(2)
    return LETTER[k] + (''.join(DIGIT[int(c)] for c in n) if k in 'XY' else number(int(n)))

WORDS = [  # 読みまちがえる言葉
    ('PLC', 'ピーエルシー'), ('a接点', 'エー接点'), ('b接点', 'ビー接点'), ('ON', 'オン'), ('OFF', 'オフ'), ('60÷5', 'ロクジュウ割るゴ'), ('5cm', 'ゴセンチ'), ('10cm', 'ジュッセンチ'), ('30cm', 'サンジュッセンチ'), ('60cm', 'ロクジュッセンチ'), ('75cm', 'ナナジュウゴセンチ'), ('0.1秒', 'レイテンイチ秒'),
    ('→', '、'), ('。「', '。'), ('「', '、'), ('」', ''), ('！', '。'), ('SET', 'セット'), ('RST', 'アールエスティー'), ('INC', 'アイエヌシー'), ('SFTL', 'エスエフティーエル'), ('黄色の', 'きいろの'), ('柵', 'さく'), ('通って', 'とおって'), ('差しこみ口', 'さしこみぐち'), ('入り切り', 'いりきり'), ('札', 'ふだ'), ('点け', 'つけ'), ('点き', 'つき'), ('点く', 'つく'), ('空き', 'あき'), ('空い', 'あい'), ('空振り', 'からぶり'), ('ラダー盤', 'ラダーバン'), ('操作盤', '操作バン'), ('制御盤', '制御バン'),
]

def reading(t):
    t = re.sub(r'\s+', '', t).replace('OFF', 'オフ')
    for a, b in sorted(WORDS, key=lambda w: -len(w[0])): t = t.replace(a, b)
    t = re.sub(r'([XYMTCDK])(\d+)', device, t)
    return re.sub(r'(?<![A-Za-z])[XYMTCDK](?![A-Za-z0-9])', lambda m: LETTER[m.group(0)], t).lstrip('、')

def speech(t):
    """声にして、前後の無音を切り、大きさをそろえる"""
    x, sr = pyopenjtalk.tts(reading(t), speed=1.06, half_tone=0.6)
    x = x.astype(np.float64) / 32768
    loud = np.flatnonzero(np.abs(x) > 0.006); a = max(0, loud[0] - int(sr * .03)); b = min(len(x), loud[-1] + int(sr * .16)); x = x[a:b]
    x *= 0.115 / max(1e-6, np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2))); x = np.tanh(x * 1.15) / 1.15
    n = int(sr * .008); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return (x * 32767).astype('<i2').tobytes(), sr, len(x) / sr

def mp3(raw, sr):
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=raw, stdout=subprocess.PIPE, check=True).stdout

texts = json.loads(subprocess.run(['node', os.path.join(HERE, 'voice-texts.mjs')], stdout=subprocess.PIPE, check=True).stdout)
if '--kana' in sys.argv:
    for t in texts: print(t, '\n    ', pyopenjtalk.g2p(reading(t), kana=True))
    sys.exit()
os.makedirs(OUT, exist_ok=True); index, pack, total = {}, bytearray(), 0
for t in texts:
    raw, sr, sec = speech(t); b = mp3(raw, sr); index[t] = [len(pack), len(b)]; pack += b; total += sec
open(os.path.join(OUT, 'pack.bin'), 'wb').write(pack)
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(f'{len(texts)}文　{total:.0f}秒　{len(pack) / 1e6:.2f}MB')
