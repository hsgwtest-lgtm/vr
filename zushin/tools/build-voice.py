#!/usr/bin/env python3
"""ひよこ隊長の声を作る。使い方: python3 zushin/tools/build-voice.py [--kana]

js/lines.js のせりふを Open JTalk の声「Mei」で読み、voice/pack.bin（mp3をつないだもの）と
voice/index.json（せりふの名前 → [始まり, 長さ]）を書き出す。せりふを変えたら作り直す。--kana は読みの一覧だけを出す。
必要なもの: node、ffmpeg、pip install pyopenjtalk
"""
import json, os, re, subprocess, sys
import numpy as np, pyopenjtalk

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'voice')
WORDS = [('は、はなして', 'ハ、はなして'), ('〜', 'ー'), ('元気が出た', 'げんきがでた'), ('振りおろす', 'ふりおろす'), ('振って', 'ふって'), ('2体', 'ニたい'), ('1体', 'イッたい'), ('3つ', 'みっつ'), ('4つ', 'よっつ'), ('3回', 'サンかい'), ('甲羅', 'こうら'), ('連続', 'れんぞく'), ('町', 'まち'), ('海が', 'うみが'), ('海', 'うみ'), ('殻', 'から'), ('！？', '。'), ('！', '。'), ('…', '。'), ('、。', '。'), ('ー。', 'ー。')]

def reading(t):
    t = t.replace('|', '')
    for a, b in WORDS: t = t.replace(a, b)
    return re.sub('。+', '。', t)

def speech(t):
    """声にして、前後の無音を切り、大きさをそろえる。隊長は小さなひよこなので、高めで少し早口"""
    x, sr = pyopenjtalk.tts(reading(t), speed=1.12, half_tone=5.6); x = x.astype(np.float64) / 32768
    loud = np.flatnonzero(np.abs(x) > 0.006); a = max(0, loud[0] - int(sr * .02)); b = min(len(x), loud[-1] + int(sr * .12)); x = x[a:b]
    x *= 0.13 / max(1e-6, np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2))); x = np.tanh(x * 1.2) / 1.2; n = int(sr * .008); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return (x * 32767).astype('<i2').tobytes(), sr, len(x) / sr

def mp3(raw, sr):
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=raw, stdout=subprocess.PIPE, check=True).stdout

src = 'file://' + os.path.realpath(os.path.join(HERE, '../js/lines.js'))
lines = json.loads(subprocess.run(['node', '--input-type=module', '-e', "import fs from 'fs';const t=fs.readFileSync(new URL(process.argv[1]),'utf8');const m=await import('data:text/javascript,'+encodeURIComponent(t));console.log(JSON.stringify(m.LINES))", src], stdout=subprocess.PIPE, check=True).stdout)
if '--kana' in sys.argv:
    for k, t in lines.items(): print(f'{k:9}{t.replace("|", "")}\n         {pyopenjtalk.g2p(reading(t), kana=True)}')
    sys.exit()
os.makedirs(OUT, exist_ok=True); index, pack, total = {}, bytearray(), 0
for k, t in lines.items():
    raw, sr, sec = speech(t); b = mp3(raw, sr); index[k] = [len(pack), len(b)]; pack += b; total += sec
open(os.path.join(OUT, 'pack.bin'), 'wb').write(pack); json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8'), separators=(',', ':'))
print(f'{len(lines)}文　{total:.0f}秒　{len(pack) / 1e6:.2f}MB')
