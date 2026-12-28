#!/usr/bin/env python3
"""モササウルスとサメの形・皮膚の絵を作る。使い方: python3 gaburi/tools/build-beast.py
三面図（1m = 44.8px、鼻先 x=336、口の高さ y=520）から読んだ輪郭を断面でつないで体にする。
書き出し: model/beasts.bin, model/beasts.json, model/skin.webp, model/bump.webp, model/scale.webp
座標は 鼻先が z=0、尾の先が z=21.2、上が +y。必要なもの: numpy scipy opencv-python
"""
import json, os, sys
import cv2, numpy as np
from scipy.interpolate import PchipInterpolator as Pch
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'model'); PX = 44.8
rng = np.random.default_rng(5)
def prof(pts, yaxis=False):
    p = np.array(pts, float); return Pch((p[:, 0] - 336) / PX, (520 - p[:, 1]) / PX if yaxis else p[:, 1] / PX)
TOP = prof([(336, 516), (338, 511), (345, 504), (360, 499), (390, 491), (420, 484), (450, 478), (480, 473), (510, 469), (555, 467), (585, 461), (615, 456), (660, 453), (705, 455), (750, 460), (795, 466), (840, 472), (885, 477), (930, 481), (975, 484), (1050, 486), (1095, 487), (1130, 494), (1165, 499), (1185, 509), (1200, 520), (1215, 535), (1230, 550), (1245, 563), (1260, 574), (1275, 583), (1286, 590)], True)
BOT = prof([(336, 524), (338, 531), (345, 538), (360, 542), (390, 544), (420, 547), (450, 554), (470, 561), (490, 566), (525, 568), (555, 576), (585, 586), (620, 591), (675, 592), (720, 589), (765, 579), (810, 569), (855, 559), (900, 551), (945, 546), (990, 540), (1035, 533), (1080, 528), (1110, 530), (1140, 545), (1170, 564), (1200, 581), (1230, 590), (1260, 595), (1286, 594)], True)
WID = prof([(336, 4), (338, 8), (345, 13), (360, 18), (390, 25), (420, 32), (450, 43), (470, 46), (495, 46.5), (525, 48), (555, 57), (585, 65), (620, 69), (660, 69.5), (705, 67.5), (750, 60), (795, 51), (840, 42), (885, 34), (930, 29.5), (975, 24.5), (1050, 17.5), (1095, 13.5), (1125, 11.5), (1170, 8.5), (1215, 6), (1260, 3), (1286, 1)])
MID = prof([(336, 520), (380, 521), (420, 521.5), (450, 519), (477, 518), (520, 522), (600, 531), (660, 533), (750, 530), (840, 520), (950, 514), (1080, 507), (1130, 519), (1180, 540), (1230, 572), (1286, 592)], True)
LEN, CORNER, HINGE = 21.2, 3.02, (2.98, 0.02)      # 口の角、あごの軸 (z, y)
EYE = np.array([0, 0.50, 2.04]); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); g2 = lambda x, s: np.exp(-(x / s) ** 2)

def section(z, t, gap=True):
    """体の表面。t: 0=背中の中心 .5=口（体の横） 1=腹の中心"""
    z = np.asarray(z, float); t = np.asarray(t, float); a = np.clip(t * 2, 0, 1) * np.pi / 2; b = np.clip(t * 2 - 1, 0, 1) * np.pi / 2; up = t <= 0.5
    w, yt, yb, ym = WID(z), TOP(z), BOT(z), MID(z); head = 1 - sm(3.0, 4.4, z); tail = sm(9, 17, z)
    nu, nl = 2.05 + head * .55 - tail * .35, 2.15 + head * .35 - tail * .45
    x = np.where(up, w * np.sin(a) ** (2 / nu), w * (1 - .05 * head * (z < CORNER)) * np.maximum(np.cos(b), 0) ** (2 / nl)); lipU = ym; lipL = ym - (.115 * (1 - sm(1.5, 2.9, z)) if gap else 0)
    y = np.where(up, lipU + (yt - lipU) * np.maximum(np.cos(a), 0) ** (2 / nu), lipL + (yb - lipL) * np.sin(b) ** (2 / nl))
    return x, y, z * np.ones_like(x)
def relief(x, y, z):
    """大きめのでこぼこ（法線の向きにずらす量）"""
    d = 0.15 * g2(z - 2.2, .72) * g2(y - (.66 + .10 * (z - 2.04)), .085) * sm(.2, .45, x)              # まゆの骨
    d += -.11 * g2(z - EYE[2], .22) * g2(y - EYE[1] + .02, .14) * sm(.3, .5, x) - .12 * g2(z - 2.80, .25) * g2(y - .48, .15) * sm(.3, .5, x)   # 目のくぼみ、こめかみのくぼみ
    d += .07 * g2(z - 2.75, .5) * g2(y + .50, .26) * sm(.2, .5, x) - .07 * g2(z - 3.52, .10) * sm(.35, -.1, y) + .03 * g2(z - 3.30, .13)   # あごの筋肉と、首との境
    d += .03 * np.maximum(0, np.sin(z * 7.2)) * g2(x, .13) * sm(3.6, 5, z) * sm(16, 11, z) * (y > 0)    # 背すじの山
    d += -.035 * g2(z - .95, .45) * g2(y - .27, .07) * (x > .12) + .02 * np.sin(z * 9.5) ** 2 * sm(3.5, 4, z) * sm(5.6, 4.8, z)
    return d + .10 * g2(z - 5.6, .7) * g2(y + .7, .5) + .07 * g2(z - 11, .6) * g2(y + .55, .45)          # ヒレのつけ根の盛り上がり
def udens(z): return np.where(z < 3.6, z * 2.6, 3.6 * 2.6 + (z - 3.6))
UT = float(udens(np.array(LEN))); TW, TH, BH = 4096, 1536, 1024
texU = lambda z: udens(z) / UT * .998 + .001; texV = lambda t: (t * (BH - 8) + 4) / TH

class Mesh:
    def __init__(s): s.P, s.C, s.X, s.UV, s.U2, s.SI, s.SW, s.F, s.n = [], [], [], [], [], [], [], [], 0
    def add(s, P, F, col, aux, w, uv=None, u2=None, tex=0):
        P = np.asarray(P, float).reshape(-1, 3); n = len(P); full = lambda v, k: np.broadcast_to(np.asarray(v, float), (n, k)).copy()
        s.P.append(P); s.C.append(np.c_[full(col, 3), np.full(n, tex)]); s.X.append(full(aux, 4)); s.UV.append(np.zeros((n, 2)) if uv is None else uv); s.U2.append(P[:, [2, 1]] if u2 is None else u2)
        s.SI.append(w[0]); s.SW.append(w[1]); s.F.append(np.asarray(F).reshape(-1, 3) + s.n); s.n += n
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
# 骨: 0=頭 1..18=背骨（z=3.5から0.95mおき） 19=あご 20,21=前右 22,23=前左 24,25=後右 26,27=後左
J0, JS, NS = 3.5, .95, 18; JAW, FIN = 19, 20
def spineW(z):
    z = np.atleast_1d(np.asarray(z, float)); f = np.clip((z - (J0 - .35)) / JS + .13, 0, NS); f = np.where(z < 3.0, 0, f); i = np.minimum(np.floor(f), NS - 1); k = f - i
    return np.c_[i, i + 1, np.zeros((len(z), 2))], np.c_[1 - k, k, np.zeros((len(z), 2))]
def jawmix(z, wj):
    i, w = spineW(z); wj = np.asarray(wj); i[:, 2] = JAW; w[:, :2] *= (1 - wj)[:, None]; w[:, 2] = wj; return i, w
def grid(nu, nv, flip=False):
    i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); a = (i * nv + j).ravel(); b = a + 1; c = a + nv; d = c + 1
    f = np.c_[np.r_[a, b], np.r_[c, c], np.r_[b, d]]; return f[:, ::-1] if flip else f

def displaced(z, t):
    e = 1e-3; p = np.stack(section(z, t, True), -1)
    a = np.stack(section(np.clip(z + .02, 0, LEN), t), -1) - np.stack(section(np.clip(z - .02, 0, LEN), t), -1); half = np.where(t <= .5, 0, .5); q = np.clip(t, half, half + .5)
    lo, hi = np.maximum(q - .004, half + (t > .5) * 1e-6), np.minimum(q + .004, half + .5); b = np.stack(section(z, hi), -1) - np.stack(section(z, lo), -1)
    n = np.cross(b, a); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9; n = np.where((n[..., :1] < 0) & (p[..., :1] > .02), -n, n)
    d = relief(*np.moveaxis(p, -1, 0)); d = d * np.minimum(1, p[..., 0] / .06 + .4); edge = 1 - g2(t - .5, .02) * (z < CORNER + .2); return p + n * (d * edge)[..., None]
def mosa():
    m = Mesh(); zs = np.r_[0, .02, .06, .13, np.arange(.22, 5.0, .115), np.arange(5.0, 16.6, .27), np.arange(16.7, LEN - .1, .2), LEN]; zs[np.argmin(abs(zs - CORNER))] = CORNER; Ku = Kl = 15
    tu = np.linspace(0, .5, Ku + 1); tu = tu + .02 * np.sin(tu * 4 * np.pi) * 0; tl = np.linspace(.5, 1, Kl + 1); t1 = tl + 0; t1[0] = .5 + 1e-7
    for side in (1, -1):
        for part, T in (('u', tu), ('l', t1)):
            Z, TT = np.meshgrid(zs, T, indexing='ij'); P = displaced(Z, TT); z, t = Z.ravel(), TT.ravel()
            if part == 'l':
                k = zs >= CORNER - 1e-6; P[k, 0] = displaced(zs[k], np.full(k.sum(), .5))     # 口の角より後ろは、上下をぴったりつなぐ
                wj = np.where(z <= CORNER, 1, (1 - sm(3.05, 4.35, z)) * (1 - (1 - .5) * (1 - sm(.5, .72, t)) * sm(CORNER, CORNER + .25, z)))
                wj = np.where((abs(t - .5) < 1e-4) & (z >= CORNER - 1e-6), .5 * (1 - sm(3.05, 4.0, z)), wj)
            else: wj = .5 * sm(CORNER - .28, CORNER, z) * (1 - sm(3.05, 4.0, z)) * sm(.33, .5, t)
            P[0] = [0, P[0, :, 1].mean(), 0]                 # 鼻先・あご先をとじる
            P = P.reshape(-1, 3) * [side, 1, 1]; ao = np.where(part == 'l', .92, 1.) * (1 - .3 * g2(z - 5.6, .8) * g2(P[:, 1] + .9, .5))
            arc = np.cumsum(np.r_[np.zeros((1, len(zs))), np.linalg.norm(np.diff(P.reshape(len(zs), -1, 3), axis=1), axis=2).T], 0).T.ravel() + (0 if part == 'u' else 2.3)
            m.add(P, grid(len(zs), len(T), side < 0), [1, 1, 1], np.c_[np.full(len(z), .30), ao, z * 0, z * 0], jawmix(z, wj), np.c_[texU(z), texV(np.where(t > .5, t, t))], np.c_[z, arc], 1)
    # 口の中：くちびるの内側から、のどへ
    zm = np.r_[.0, .05, .14, np.arange(.28, CORNER, .13), CORNER]; pink, deep, gum = hexc('#b9716c'), hexc('#4a1518'), hexc('#8d4a4a')
    for side in (1, -1):
        for part in ('u', 'l'):
            s = np.linspace(0, 1, 9); Z, S = np.meshgrid(zm, s, indexing='ij'); lp = displaced(np.maximum(zm, .0), np.full(len(zm), .5 if part == 'u' else .5 + 1e-7)); x0, y0 = lp[:, 0:1], lp[:, 1:2]
            v = np.sin(S * np.pi / 2) ** .8; th = .055 * np.minimum(1, zm / .3)[:, None]; xi = (x0 - th * np.minimum(S * 8, 1)) * (1 - S); room = np.minimum((TOP(zm) - lp[:, 1]) * .42, .40)[:, None] if part == 'u' else np.minimum((lp[:, 1] - BOT(zm)) * .55, .34)[:, None]
            rib = .018 * np.sin(Z * 26) * np.sin(S * np.pi) * (part == 'u'); y = y0 + (room * v - rib) * (1 if part == 'u' else -1); y = np.where(S == 0, y0, y); P = np.stack([xi * side, y, Z], -1); P[0] = [0, (.02 if part == 'u' else -.17), .012]; z = Z.ravel(); wj = (np.zeros_like(z) if part == 'u' else np.ones_like(z)); back = sm(CORNER - .28, CORNER, z) * .5; edge = 1 - sm(0, .5, S.ravel())
            wj = wj + back * edge * (1 if part == 'u' else -1); c = gum + (pink - gum) * sm(0, .3, S.ravel())[:, None]; c = c * (1 - .15 * (np.sin(z * 26) > .5))[:, None] if part == 'u' else c; dk = sm(1.4, 3.0, z)[:, None]; c = c * (1 - dk) + (c * .75 + deep * .25) * dk
            m.add(P, grid(len(zm), 9, (side > 0) != (part == 'u')) , c, np.c_[np.full(len(z), .75), 1 - .45 * sm(.8, 3.0, z), z * 0, np.ones(len(z)) ], jawmix(z, wj))
    # のど：口の奥の輪から暗い穴へ
    lp = displaced(np.array([CORNER]), np.array([.5]))[0]; hu, hl = min((TOP(CORNER) - lp[1]) * .42, .40), min((lp[1] - BOT(CORNER)) * .55, .34); A = np.linspace(0, 2 * np.pi, 33); rings = []
    for q, (z, r) in enumerate([(CORNER, 1), (3.25, .93), (3.5, .78), (3.8, .62), (4.2, .5), (4.7, .42), (5.3, .38), (5.6, .02)]):
        ca, sa = np.cos(A), np.sin(A); vy = np.where(sa > 0, hu, hl) * np.sign(sa) * abs(sa) ** .8; W = (lp[0] - .055) * r; rings.append(np.stack([W * np.sign(ca) * (1 - (1 - abs(ca)) ** 1.0) if q == 0 else W * ca, lp[1] - .1 * q * .4 + vy * r * (1 if q < 2 else 1.1), np.full(33, z)], -1))
    P = np.array(rings); z = P[..., 2].ravel(); sa = np.tile(np.sin(A), 8); wj = np.where(sa < 0, .5 + .5 * np.minimum(1, -sa * 2.2), .5 - .5 * np.minimum(1, sa * 2.2)) * (1 - sm(3.05, 4.35, z)); k = sm(CORNER, 4.4, z)[:, None]
    m.add(P, grid(8, 33, False), (pink * .75 + deep * .25) * (1 - k) + deep * .35 * k, np.c_[np.full(len(z), .8), .5 - .42 * sm(CORNER, 4.4, z), z * 0, np.ones(len(z))], jawmix(z, wj))
    # 歯
    def tooth(p, h, r, lean, jaw, c=hexc('#e9dcbc')):
        n = 7; a = np.arange(n) / n * 2 * np.pi; L = [(-.12, 1.05, 0), (.25, .92, .02), (.6, .6, .10), (.85, .3, .2)]; P = [[p[0] + r * R * np.cos(q) + lean * b * h, p[1] + (-1 if not jaw else 1) * h * v, p[2] + r * 1.15 * R * np.sin(q) + b * h * 1.1] for v, R, b in L for q in a]; P.append([p[0] + lean * .3 * h, p[1] + (-1 if not jaw else 1) * h, p[2] + .30 * h])
        F = [[i * n + j, (i + 1) * n + j, i * n + (j + 1) % n] for i in range(3) for j in range(n)] + [[i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n] for i in range(3) for j in range(n)] + [[3 * n + j, 4 * n, 3 * n + (j + 1) % n] for j in range(n)]; F = np.array(F); F = F[:, ::-1] if not jaw else F
        C = np.array([c * .52 + hexc('#6d3a30') * .2] * n + [c * .9] * n + [c] * (2 * n + 1)); k = len(P); m.add(P, F, C, [.75, 1, 0, 0], (np.tile([JAW if jaw else 0, 0, 0, 0], (k, 1)).astype(float), np.tile([1., 0, 0, 0], (k, 1))))
    for side in (1, -1):
        for i in range(15):
            z = .07 + i * .158 + rng.uniform(-.015, .015); q = displaced(np.array([z]), np.array([.5]))[0]; big = .7 + .5 * np.sin(np.pi * min(1, (i + 1.5) / 11)); tooth([side * max(.03, q[0] - .045), q[1] + .02, z], .205 * big * rng.uniform(.85, 1.12), .046 * big, side * .12, False)
        for i in range(14):
            z = .12 + i * .158 + rng.uniform(-.015, .015); q = displaced(np.array([z]), np.array([.5 + 1e-7]))[0]; big = .7 + .45 * np.sin(np.pi * min(1, (i + 1.5) / 11)); tooth([side * max(.03, q[0] - .06), q[1] - .02, z], .185 * big * rng.uniform(.85, 1.12), .044 * big, side * .05, True)
        for i in range(9):
            z = 1.25 + i * .15; q = displaced(np.array([z]), np.array([.5]))[0]; hh = min((TOP(z) - q[1]) * .42, .40) * .93; tooth([side * (.12 + .10 * (z - 1.25)), q[1] + hh, z], .125, .030, side * .1, False)      # 上あごの奥の、2列目
    # 二股の舌
    N = 15; zt = np.linspace(2.95, .75, N); ti = np.linspace(0, 1, N)
    for side in (1, -1):
        P, w0 = [], .17 * (1 - ti) + .055
        for z, k, w in zip(zt, ti, w0):
            sp = .11 * max(0, (k - .68) / .32) * side; fl = MID(z) - .115 * (1 - sm(1.5, 2.9, z)) - min((MID(z) - BOT(z)) * .55, .34) * .92 + .10 * np.sin(k * 3.1) + .05 * k; w = w * (1 if k < .7 else 1 - .8 * (k - .7) / .3)
            P += [[sp, fl + .05 * (1 - k * .6), z], [sp + side * w * .6, fl + .042 * (1 - k * .6), z], [sp + side * w, fl, z], [sp + side * w * .6, fl - .04, z], [sp, fl - .045, z]]
        n = len(P); m.add(P, grid(N, 5, side > 0), hexc('#a8484f'), [.9, .8, 0, 1], (np.tile([JAW, 0, 0, 0.], (n, 1)), np.tile([1., 0, 0, 0], (n, 1))))
    # 目
    for side in (1, -1):
        q = displaced(np.array([EYE[2]]), np.array([.30]))[0]; T = np.linspace(.05, .5, 80); s = displaced(np.full(80, EYE[2]), T); q = s[np.argmin(abs(s[:, 1] - EYE[1]))]; c = np.array([side * (q[0] - .035), EYE[1], EYE[2]]); ax = np.array([side * .93, .16, -.33]); ax /= np.linalg.norm(ax); u = np.cross([0, 1, 0], ax); u /= np.linalg.norm(u); v = np.cross(ax, u)
        th = np.array([0, .16, .30, .34, .5, .68, .74, .95, 1.25, 1.7]); ph = np.linspace(0, 2 * np.pi, 19); R = .125; P = np.array([[c + R * (ax * np.cos(a) + (u * np.cos(b) + v * np.sin(b)) * np.sin(a)) for b in ph] for a in th]); cc = [hexc(h) for h in ('#050403', '#050403', '#0a0604', '#d99a34', '#b8701c', '#6a3810', '#1c120c', '#26241f', '#3a4142', '#3a4142')]
        glow = np.repeat([.0, .0, .0, 1, .9, .5, 0, 0, 0, 0], 19); n = P.shape[0] * 19; m.add(P, grid(len(th), 19, False), np.repeat(cc, 19, 0), np.c_[np.ones(n), np.ones(n), glow, np.zeros(n)], (np.zeros((n, 4)), np.tile([1., 0, 0, 0], (n, 1))))
        # まぶた
        P = np.array([[c + (R + .022 + .02 * np.sin(k)) * (ax * np.cos(a) + (u * np.cos(b) + v * np.sin(b) * (.60 if np.sin(b) > 0 else .84)) * np.sin(a)) for b in ph] for a, k in ((.88, 0), (1.05, 1.5), (1.35, 1.2), (1.8, -.6))]); n = P.shape[0] * 19; m.add(P, grid(4, 19, False), hexc('#46504f'), [.35, .8, 0, 0], (np.zeros((n, 4)), np.tile([1., 0, 0, 0], (n, 1))))
    # ヒレ
    def fin(root, ex, ey, ez, span, spec, slot, bones, zb=None):
        sk, ck, zk, hk = [Pch(spec[0], q) for q in (spec[1], spec[1], spec[2], spec[3])]; S = np.r_[np.linspace(0, .9, 14), .95, .985, 1]; M = 11; a = np.linspace(0, 1, M); foil = lambda q: 5 * (.2969 * np.sqrt(q) - .126 * q - .3516 * q ** 2 + .2843 * q ** 3 - .1036 * q ** 4); q = (1 - np.cos(a * np.pi)) / 2
        for sg in (1, -1):
            P, uv = [], []
            for s in S:
                c = ck(s)
                for k in q: P.append(np.array(root) + np.array(ex) * s * span + np.array(ez) * (zk(s) + (k - .38) * c) + np.array(ey) * sg * foil(k) * hk(s)); uv.append(((slot + .02 + .96 * s) / 4, (BH + 12 + k * (TH - BH - 24)) / TH))
            P = np.array(P); n = len(P); s = np.repeat(S, M); det = np.dot(np.cross(ex, ey), ez)
            if zb is None: b = sm(.25, .7, s); w = (np.tile([bones, bones + 1, 0, 0.], (n, 1)), np.c_[1 - b, b, 0 * b, 0 * b])
            else: w = spineW(P[:, 2])
            m.add(P, grid(len(S), M, (sg * det) < 0), [1, 1, 1], np.c_[np.full(n, .3), .72 + .28 * sm(0, .3, s), s * 0, s * 0], w, np.array(uv), np.c_[s * span, np.tile(q, len(S)) + 20], 1)
    F1 = ([0, .15, .35, .6, .82, .94, 1], [1.25, 1.02, 1.08, 1.10, .82, .50, .10], [0, .10, .30, .68, 1.10, 1.36, 1.52], [.52, .36, .27, .17, .09, .06, .02])
    pose = {}
    for name, slot, rz, ry, sp, k, bone, down in (('front', 0, 5.55, -.82, 2.55, 1.0, FIN, .74), ('hind', 1, 11.05, -.62, 1.95, .80, FIN + 4, .66)):
        for si, side in enumerate((1, -1)):
            ex = np.array([side * np.cos(down), -np.sin(down), .12]); ex /= np.linalg.norm(ex); ey = np.array([side * np.sin(down), np.cos(down), 0]); ez = np.cross(ex, ey) * side; x = float(section(np.array([rz]), np.array([.78]))[0][0]) - .42; r = np.array([side * x, ry + .16, rz])
            fin(r, ex, ey, ez, sp, (F1[0], np.array(F1[1]) * k, np.array(F1[2]) * k, np.array(F1[3]) * k), slot, bone + si * 2); pose[f'{name}{si}'] = [r.tolist(), (r + ex * sp * .42).tolist()]
    fin([0, .45, 17.55], [0, 1, 0], [1, 0, 0], [0, 0, 1], 1.36, ([0, .2, .5, .8, 1], [2.0, 1.72, 1.12, .62, .12], [0, .10, .52, 1.02, 1.42], [.34, .26, .15, .08, .02]), 2, 0, True)
    return m, pose

# ---------- サメ（体長3.4m。頭が z=0） ----------
def shark():
    m = Mesh(); L = 3.4; top = Pch([0, .1, .4, .9, 1.4, 2.2, 2.9, 3.2], [.02, .11, .23, .33, .34, .2, .08, .07]); bot = Pch([0, .1, .4, .9, 1.4, 2.2, 2.9, 3.2], [-.02, -.09, -.2, -.29, -.27, -.14, -.05, -.05]); wid = Pch([0, .1, .4, .9, 1.4, 2.2, 2.9, 3.2], [.02, .11, .22, .28, .26, .13, .05, .03]); zs = np.r_[0, .04, np.linspace(.12, 3.2, 26)]; A = np.linspace(0, 2 * np.pi, 21); P = np.array([[[wid(z) * np.sin(a), (top(z) if np.cos(a) > 0 else -bot(z)) * np.cos(a), z] for a in A] for z in zs]); n = P.shape[0] * 21; nz = lambda n: (np.zeros((n, 4)), np.tile([1., 0, 0, 0], (n, 1)))
    k = sm(-.10, .02, P[..., 1].ravel())[:, None]; gill = ((abs(((P[..., 2].ravel() - .78) / .06) % 1 - .5) < .12) & (abs(P[..., 2].ravel() - .92) < .15) & (abs(P[..., 1].ravel()) < .1))[:, None]; C = hexc('#c9ccc4') * (1 - k) + hexc('#56676f') * k; m.add(P, grid(len(zs), 21, False), np.where(gill, C * .4, C), [.35, 1, 0, 0], nz(n))
    def fin(r, ex, ey, ez, span, c0, c1, sw, th):
        for sg in (1, -1):
            P = [np.array(r) + np.array(ex) * s * span + np.array(ez) * (sw * s + (k - .3) * (c0 + (c1 - c0) * s)) + np.array(ey) * sg * th * (1 - s * .85) * np.sin(np.pi * k ** .6) for s in (0, .35, .7, 1) for k in (0, .12, .35, .7, 1)]; m.add(P, grid(4, 5, sg * np.dot(np.cross(ex, ey), ez) < 0), hexc('#4b5b63'), [.3, 1, 0, 0], nz(20))
    fin([0, .28, 1.25], [0, 1, 0], [1, 0, 0], [0, 0, 1], .5, .5, .1, .4, .03); fin([0, .02, 3.12], [0, 1, 0], [1, 0, 0], [0, 0, 1], .72, .34, .08, .5, .025); fin([0, -.02, 3.12], [0, -1, 0], [1, 0, 0], [0, 0, 1], .42, .3, .07, .28, .025)
    for s in (1, -1): fin([s * .18, -.12, 1.05], [s * .9, -.43, 0], [s * .43, .9, 0], [0, 0, 1], .72, .4, .08, .45, .03); m.add(*(lambda P: (P, [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1]]))([[s * .215, .06, .33], [s * .19, .09, .33], [s * .19, .06, .30], [s * .19, .03, .33], [s * .19, .06, .36]]), hexc('#050505'), [1, 1, 0, 0], nz(5))
    return m

def pack(m, blob):
    P = np.concatenate(m.P); F = np.concatenate(m.F); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ok = np.linalg.norm(fn, axis=1) > 1e-9; F, fn = F[ok], fn[ok]; X = np.concatenate(m.X); tx = np.concatenate(m.C)[:, 3]
    key = np.unique(np.c_[np.round(P * 2000), X[:, 3] * 9, tx], axis=0, return_inverse=True)[1].ravel(); N = np.zeros((key.max() + 1, 3)); [np.add.at(N, key[F[:, i]], fn) for i in range(3)]; N = N[key]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    out = {'count': len(P), 'index': len(F) * 3, 'attr': {}}; clip = lambda a: np.clip(np.round(a), 0, 255).astype(np.uint8)
    SW = np.concatenate(m.SW); SW = clip(SW * 255)
    for n, a, k in (('position', P.astype('<f4'), 3), ('normal', np.clip(np.c_[N, N[:, 0] * 0] * 127, -127, 127).round().astype(np.int8), 4), ('uv', np.concatenate(m.UV).astype('<f4'), 2), ('uv2', np.concatenate(m.U2).astype('<f4'), 2), ('tint', clip(np.concatenate(m.C) * 255), 4), ('aux', clip(X * 255), 4), ('bi', np.concatenate(m.SI).astype(np.uint8), 4), ('bw', SW, 4), ('index', F.astype('<u2'), 1)):
        while len(blob) % 4: blob.append(0)
        out['attr'][n] = [len(blob), a.size, k, a.dtype.str]; blob += a.tobytes()
    assert len(P) < 65536; print(len(P), 'verts', len(F), 'tris', P.min(0).round(2), P.max(0).round(2)); return out

# ---------- 皮膚の絵 ----------
def noise(p, seed):
    p = p.astype(np.float32); i = np.floor(p).astype(np.int32); f = p - i; f = f * f * (3 - 2 * f); tab = np.random.default_rng(seed).random(1 << 16).astype(np.float32); r = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); q = i + o; h = (q[..., 0] * 7919 + q[..., 1] * 104729 + q[..., 2] * 1299709) & 65535; w = np.prod(np.where(o, f, 1 - f), -1); r = r + tab[h] * w
    return r
def fbm(p, s, seed, n=4): return sum(noise(p * s * 2 ** k, seed + k) * .5 ** (k + 1) for k in range(n)) / (1 - .5 ** n)
def cells(p, dens, seed):
    """うろこ：いちばん近い点と2番目の点の距離の差"""
    lo, hi = p.min(0), p.max(0); n = int(np.prod((hi - lo) * dens)); r = np.random.default_rng(seed); g = np.stack(np.meshgrid(*[np.arange(a, b, 1 / d) for a, b, d in zip(lo, hi, np.broadcast_to(dens, 2))]), -1).reshape(-1, 2); g = g + r.uniform(-.38, .38, g.shape) / dens
    d, i = cKDTree(g).query(p, k=2, workers=-1); return ((d[:, 1] - d[:, 0]) * np.mean(dens)).astype(np.float32), r.random(len(g)).astype(np.float32)[i[:, 0]]
def paint():
    u = (np.arange(TW) + .5) / TW; ud = (u - .001) / .998 * UT; z = np.where(ud < 3.6 * 2.6, ud / 2.6, ud - 3.6 * 2.6 + 3.6).clip(0, LEN).astype(np.float32); t = ((np.arange(BH) + .5 - 4) / (BH - 8)).clip(0, 1).astype(np.float32); Z, T = np.meshgrid(z, t); x, y, _ = section(Z, T); p = np.stack([x, y, Z], -1).astype(np.float32)
    n1, n2, n3 = fbm(p, 1.1, 1), fbm(p, 3.2, 20), fbm(p, 9, 40, 3); rel = (y - BOT(Z)) / (TOP(Z) - BOT(Z)); H = np.zeros_like(n1)
    back, mid, belly, dark, pale = [hexc(h) for h in ('#4c6064', '#62766f', '#c3beaa', '#26353a', '#aeb296')]; mixc = lambda a, b, k: a * (1 - k[..., None]) + b * k[..., None]
    c = np.broadcast_to(back, (*Z.shape, 3)).astype(np.float32); c = mixc(c, mid, sm(.95, .45, rel + (n1 - .5) * .4) * .8)
    band = np.sin(Z * 8.4 + (n1 - .5) * 9 + rel * 1.2) * .5 + .5; c = mixc(c, dark, sm(.52, .86, band + (n2 - .5) * .6) * sm(.18, .4, rel) * sm(.98, .7, rel) * sm(4.4, 5.8, Z) * sm(18, 14, Z) * .72); c = mixc(c, dark, sm(.72, .97, rel + (n2 - .5) * .25) * .72)
    c = mixc(c, pale, sm(.56, .66, n2 * .6 + n1 * .4) * sm(.75, .4, rel) * sm(.1, .25, rel) * .55); line = np.interp(Z, [0, 1.5, 3.2, 4.5, 6, 11, 15, 18, 21], [.42, .40, .40, .30, .26, .27, .36, .30, .28]); c = mixc(c, belly, sm(.07, -.05, rel - line + (n1 - .5) * .32 + (n2 - .5) * .16))
    jaw = ((T > .5) & (Z < 3.1)); c = np.where(jaw[..., None], mixc(c, belly * [.98, 1, .97], sm(.52, .62, T + (n2 - .5) * .1) * .85), c)
    hd = sm(3.7, 2.9, Z); c = mixc(c, dark, hd * (T < .5) * sm(.62, .2, abs(T - .27) * 6 + (n2 - .5)) * .6 * sm(.4, 1.0, Z)); c = mixc(c, pale, hd * sm(.40, .49, T) * (T <= .5) * .75 * sm(.3, .6, n3))
    # しわ
    ph = Z * 27 + (n1 - .5) * 26 + (n2 - .5) * 5 + rel * 3; wr = (np.sin(ph) * .5 + .5) ** 3 * sm(.15, .6, n2 + .15) * sm(3.35, 3.7, Z) * sm(6.0, 4.4, Z); H -= wr * .017; ph2 = rel * 46 + (n1 - .5) * 10; H -= (np.sin(ph2) * .5 + .5) ** 4 * .014 * sm(.42, .15, rel) * sm(3.6, 4.6, Z) * sm(13, 9, Z)
    for zz in (5.6, 11.05): r = np.hypot(Z - zz, (y + .85) * 1.1); H -= (np.sin(r * 38 + n2 * 5) * .5 + .5) ** 3 * .016 * g2(r - .75, .42)
    H += (n2 - .5) * .05 + (n3 - .5) * .016
    # 顔のうろこ：あごは大きい多角形、上は細かい
    arc = np.cumsum(np.r_[np.zeros((1, TW)), np.hypot(np.diff(x, axis=0), np.diff(y, axis=0))], 0); q = np.stack([Z, arc], -1).reshape(-1, 2); hm = (Z < 3.9).ravel(); e, idc = cells(q[hm], np.array([13., 13.]), 3); ef = np.zeros(Z.size, np.float32); ic = np.full(Z.size, .5, np.float32); ef[hm] = sm(0, .22, e); ic[hm] = idc; ef, ic = ef.reshape(Z.shape), ic.reshape(Z.shape); big = hd * np.maximum(sm(.50, .60, T) * 1.0, sm(.41, .47, T) * (T <= .5)); H += ef * .008 * big; c = c * (1 - (1 - ef) * .16 * big + (ic - .5) * .12 * big)[..., None]
    e, idc = cells(q, np.array([20., 20.]), 7); e = sm(0, .3, e).reshape(Z.shape); idc = idc.reshape(Z.shape); H += e * .004 * (1 - big * .7); c = c * (.93 + .09 * e + (idc - .5) * .13)[..., None]
    # 鼻の穴、耳、口のふち、古傷
    nos = np.hypot((Z - .62) * 1.0 - (y - .32) * .8, (y - .30) * 2.6); k = sm(.10, .055, nos) * (T < .5); c = mixc(c, dark * .25, k); H -= k * .04; ear = np.hypot((Z - 3.30) * 2.8, y - .38); k = sm(.17, .09, ear) * (T < .5); c = mixc(c, dark * .2, k); H -= k * .05
    lip = g2(T - .5, .018) * (Z < CORNER + .1); c = mixc(c, hexc('#5b4a44'), lip * .55); r = np.random.default_rng(11)
    for _ in range(34):
        z0, t0, a, l = r.uniform(.5, 15), r.uniform(.1, .62), r.uniform(-.7, .7), r.uniform(.25, 1.0)
        for off in (range(3) if r.random() < .4 else [0]): dz, da = Z - z0, arc - np.interp(z0, z, arc[int(t0 * (BH - 1))]) - off * .09; s, q1 = dz * np.cos(a) + da * np.sin(a), -dz * np.sin(a) + da * np.cos(a) + .06 * np.sin(dz * 5); k = sm(.018, .004, abs(q1)) * sm(l * .5, l * .3, abs(s)); c = mixc(c, hexc('#a9ab9c'), k * .6); H -= k * .008
    cav = H - cv2.GaussianBlur(H, (0, 0), 9); c = c * np.clip(1 + cav * 26, .5, 1.25)[..., None] * (.9 + .2 * n3)[..., None]
    # ヒレ
    fh = TH - BH; S, K = np.meshgrid((np.arange(TW) + .5) / TW * 4, (np.arange(fh) + .5 - 12) / (fh - 24)); sl = np.floor(S); s = S - sl; q = np.stack([s * 2.4, K * 1.1, sl * 7], -1).astype(np.float32); a, b = fbm(q, 2.2, 60), fbm(q, 7, 70, 3); f = mixc(np.broadcast_to(back * .9, (*S.shape, 3)).astype(np.float32), pale, sm(.52, .72, a) * .45); f = mixc(f, dark, sm(.35, 0, K) * .5 + sm(.3, .0, s) * .25); fan = np.sin((K - .5) * (30 - 10 * s) + a * 3) * .5 + .5; hf = -fan ** 3 * .016 * sm(.25, .6, s) * sm(.3, .6, K) - (np.sin(s * 75 + a * 8) * .5 + .5) ** 3 * .014 * sm(.4, .12, s) + (b - .5) * .02; f = mixc(f, pale, sm(.86, 1.0, K + (b - .5) * .1) * .35)
    e, idc = cells(np.stack([S * 2.4, K * 1.1], -1).reshape(-1, 2), np.array([17., 17.]), 9); e = sm(0, .3, e).reshape(S.shape); hf += e * .006; f = f * np.clip(1 + (hf - cv2.GaussianBlur(hf, (0, 0), 7)) * 24, .55, 1.2)[..., None] * (.9 + .1 * e)[..., None]
    C = np.r_[c, f].clip(0, 1); cv2.imwrite(f'{OUT}/skin.webp', (C[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
    # 高さ→傾き（画面の横・たて方向の、1mあたりの変化）
    du = np.r_[np.tile(np.gradient(z)[None], (BH, 1)), np.full((fh, TW), 2.4 * 4 / TW)]; dv = np.r_[np.maximum(np.gradient(arc, axis=0), 5e-4), np.full((fh, TW), 1.1 / fh)]; hh = np.r_[H, hf]; hh = cv2.GaussianBlur(hh.astype(np.float32), (0, 0), .8); gx, gy = np.gradient(hh, axis=1) / np.maximum(du, 1e-3), np.gradient(hh, axis=0) / dv; gx[BH - 2:BH + 2] = 0; gy[BH - 2:BH + 2] = 0; N = np.stack([np.zeros_like(gx), gy * .5 + .5, gx * .5 + .5], -1).clip(0, 1); cv2.imwrite(f'{OUT}/bump.webp', (N * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
    # くり返しの細かいうろこ
    D, n = 512, 15; r = np.random.default_rng(2); g = np.stack(np.meshgrid(np.arange(n), np.arange(n)), -1).reshape(-1, 2).astype(float); g[:, 0] += .5 * (g[:, 1] % 2); g = (g + r.uniform(-.2, .2, g.shape)) / n; gg = np.concatenate([g + [a, b] for a in (-1, 0, 1) for b in (-1, 0, 1)]); X = np.stack(np.meshgrid((np.arange(D) + .5) / D, (np.arange(D) + .5) / D), -1).reshape(-1, 2); d, _ = cKDTree(gg).query(X, k=2, workers=-1); h = (np.sqrt(np.clip((d[:, 1] - d[:, 0]) * n, 0, 1)) * .6 + (1 - d[:, 0] * n) * .4).reshape(D, D); w = lambda a: (np.roll(h, -1, a) - np.roll(h, 1, a)) * 2.6; N = np.stack([(h - h.min()) / (h.max() - h.min()), w(0) * .5 + .5, w(1) * .5 + .5], -1).clip(0, 1); cv2.imwrite(f'{OUT}/scale.webp', (N * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])

if __name__ == '__main__':
    blob = bytearray(); m, pose = mosa(); meta = {'mosa': pack(m, blob), 'shark': pack(shark(), blob), 'pose': pose, 'hinge': [0, HINGE[1], HINGE[0]], 'eye': EYE.tolist(), 'spine': [J0, JS, NS], 'rad': [[round(float(z), 2), round(float(max(WID(z), (TOP(z) - BOT(z)) / 2)), 2), round(float((TOP(z) + BOT(z)) / 2), 2)] for z in np.linspace(.5, 20.5, 21)]}
    open(f'{OUT}/beasts.bin', 'wb').write(blob); json.dump(meta, open(f'{OUT}/beasts.json', 'w'), separators=(',', ':'))
    if '--shape' not in sys.argv: paint()
    print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT)})
