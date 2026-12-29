# 画面に出る文字だけを集めて、フォントを太さごとに1ファイルにまとめる
#   python3 heya/tools/build-fonts.py <@fontsource の場所>　（pip install fonttools brotli ／ npm i @fontsource/biz-udgothic）
import glob, os, re, sys, tempfile
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
app, root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'), sys.argv[1]
text = ''.join(open(f, encoding='utf-8').read() for f in glob.glob(app + '/js/*.js') + [app + '/index.html'])
used = {ord(c) for c in text if ord(c) > 0x7e}; base = {c for a, b in [(0x20, 0x7f), (0x3000, 0x3011), (0x3041, 0x3094), (0x30a1, 0x30fd)] for c in range(a, b)}
for w in ('400', '700'):
    left, parts, tmp = used | base, [], tempfile.mkdtemp()
    for f in sorted(glob.glob(f'{root}/biz-udgothic/files/biz-udgothic-*-{w}-normal.woff2'), key=lambda f: (not re.search(r'-\d+-\d+-normal', f), f)):
        font = TTFont(f); hit = left & set(font.getBestCmap())
        if not hit: continue
        o = subset.Options(); o.layout_features = []; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'BASE', 'vhea', 'vmtx', 'VORG', 'STAT', 'DSIG', 'meta']; o.hinting = False; o.notdef_outline = True
        s = subset.Subsetter(o); s.populate(unicodes=hit); s.subset(font); font.flavor = None; p = f'{tmp}/{len(parts)}.ttf'; font.save(p); parts.append(p); left -= hit
    m = Merger().merge(parts); m.flavor = 'woff2'; p = f'{app}/fonts/ud-{w}.woff2'; m.save(p); print(w, os.path.getsize(p) // 1024, 'KB  ない文字:', ''.join(map(chr, sorted(left & used))))
