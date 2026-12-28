# 画面に出る文字だけを集めて、フォントを1ファイルにまとめる
#   python3 mosa-zukan/tools/build-fonts.py <@fontsource の場所>
#   必要なもの：pip install fonttools brotli ／ npm i @fontsource/biz-udgothic @fontsource/shippori-mincho-b1
import glob, os, re, sys, tempfile
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

app, root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'), sys.argv[1]
text = ''.join(open(f, encoding='utf-8').read() for f in glob.glob(app + '/js/*.js') + [app + '/index.html'])
used = {ord(c) for c in text if ord(c) > 0x7e}
base = {c for a, b in [(0x20, 0x7f), (0x3000, 0x3020), (0x3041, 0x3097), (0x309b, 0x309f), (0x30a0, 0x3100), (0xff01, 0xff5f)] for c in range(a, b)}
out = app + '/fonts'; os.makedirs(out, exist_ok=True)
for pkg, w, name, chars in (('biz-udgothic', 700, 'ud', used | base), ('shippori-mincho-b1', 800, 'mincho', used | base)):
    left, parts, tmp = set(chars), [], tempfile.mkdtemp()
    files = sorted(glob.glob(f'{root}/{pkg}/files/{pkg}-*-{w}-normal*.woff2'), key=lambda f: ('latin' in f, f))
    for f in files:                                   # 文字の範囲ごとに分かれたファイルから、使う文字だけ抜く
        font = TTFont(f); hit = left & set(font.getBestCmap())
        if not hit: continue
        o = subset.Options(); o.layout_features = []; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'BASE', 'vhea', 'vmtx', 'VORG', 'STAT', 'DSIG', 'meta']; o.hinting = False; o.notdef_outline = True; o.name_IDs = ['*']
        s = subset.Subsetter(o); s.populate(unicodes=hit); s.subset(font); font.flavor = None
        p = f'{tmp}/{len(parts)}.ttf'; font.save(p); parts.append(p); left -= hit
    m = Merger().merge(parts); m.flavor = 'woff2'; p = f'{out}/{name}.woff2'; m.save(p); n = set(TTFont(p).getBestCmap())
    print(f'{pkg}: {len(n)}文字 {os.path.getsize(p) // 1024}KB ／ ない文字: ' + ''.join(map(chr, sorted(used - n))))
