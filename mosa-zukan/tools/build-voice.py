#!/usr/bin/env python3
"""図鑑の読み上げの声を作る。使い方: python3 mosa-zukan/tools/build-voice.py [--kana]

js/text.js のせりふを Open JTalk の声「Mei」で読み、voice/pack.bin（mp3をつないだもの）と
voice/index.json（せりふの名前 → [始まり, 長さ]）を書き出す。せりふを変えたら作り直す。--kana は読みの一覧だけを出す。
必要なもの: node、ffmpeg、pip install pyopenjtalk
"""
import json, os, re, subprocess, sys
import numpy as np, pyopenjtalk

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'voice')
WORDS = [('尾の骨', 'おのほね'), ('血を', 'ちを'), ('1メートル半', 'いちメートルはん'), ('7個', 'ななこ'), ('もう1組', 'もうひとくみ'), ('肺', 'はい'), ('粒', 'つぶ'), ('壁', 'かべ'), ('獲物', 'えもの'), ('海辺', 'うみべ'), ('1本の管', 'いっぽんのくだ'), ('左右に2つ', 'さゆうにふたつ'), ('獲物', 'えもの'), ('1つ', 'ひとつ'), ('総排泄腔', 'そうはいせつくう'), ('他人', 'たにん'), ('長く議論', 'ながく議論'), ('何の', 'なんの'), ('この筋肉で尾を', 'この筋肉でおを'), ('尾', 'お'), ('……', '。'), ('！', '。')]

def reading(t):
    t = t.replace('|', '')
    for a, b in WORDS: t = t.replace(a, b)
    return re.sub('。+', '。', t).lstrip('。')

def speech(t):
    """声にして、前後の無音を切り、大きさをそろえる。図鑑なので、ゆっくりめ"""
    x, sr = pyopenjtalk.tts(reading(t), speed=1.0, half_tone=0.0); x = x.astype(np.float64) / 32768
    loud = np.flatnonzero(np.abs(x) > 0.006); a = max(0, loud[0] - int(sr * .02)); b = min(len(x), loud[-1] + int(sr * .12)); x = x[a:b]
    x *= 0.13 / max(1e-6, np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2))); x = np.tanh(x * 1.2) / 1.2; n = int(sr * .008); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return (x * 32767).astype('<i2').tobytes(), sr, len(x) / sr

def mp3(raw, sr):
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=raw, stdout=subprocess.PIPE, check=True).stdout

src = 'file://' + os.path.realpath(os.path.join(HERE, '../js/text.js'))
lines = json.loads(subprocess.run(['node', '--input-type=module', '-e', "import fs from 'fs';const t=fs.readFileSync(new URL(process.argv[1]),'utf8');const m=await import('data:text/javascript,'+encodeURIComponent(t));console.log(JSON.stringify(Object.fromEntries(Object.entries(m.TEXT).map(([k,t])=>[k,t[1]]))))", src], stdout=subprocess.PIPE, check=True).stdout)
if '--kana' in sys.argv:
    for k, t in lines.items(): print(f'{k:9}{t.replace("|", "")}\n         {pyopenjtalk.g2p(reading(t), kana=True)}')
    sys.exit()
os.makedirs(OUT, exist_ok=True); index, pack, total = {}, bytearray(), 0
for k, t in lines.items():
    raw, sr, sec = speech(t); b = mp3(raw, sr); index[k] = [len(pack), len(b)]; pack += b; total += sec
open(os.path.join(OUT, 'pack.bin'), 'wb').write(pack); json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8'), separators=(',', ':'))
print(f'{len(lines)}文　{total:.0f}秒　{len(pack) / 1e6:.2f}MB')
