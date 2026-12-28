#!/usr/bin/env python3
"""図鑑の形を作る。使い方: python3 mosa-zukan/tools/build-models.py
体の輪郭は gaburi/tools/build-beast.py（三面図から読んだもの）を使い、その内側に骨格と内臓を組む。
骨の数：首7・胴32・腰10・尾68（Mosasaurus 属の化石にもとづく）。前ヒレ5本指、後ろヒレ4本指。
書き出し: model/zukan.bin, model/zukan.json。必要なもの: numpy scipy opencv-python
"""
import importlib.util, json, os, shutil
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'model')
sp = importlib.util.spec_from_file_location('bb', os.path.join(HERE, '../../gaburi/tools/build-beast.py')); bb = importlib.util.module_from_spec(sp); sp.loader.exec_module(bb)
Mesh, grid, hexc, Pch, sm, spineW, section, displaced, TOP, BOT, WID, MID, JAW, FIN = [getattr(bb, n) for n in 'Mesh grid hexc Pch sm spineW section displaced TOP BOT WID MID JAW FIN'.split()]
BONE, BONE2 = hexc('#e6dcc0'), hexc('#c9b98f'); rng = np.random.default_rng(3)
def tag(w, i): w[0][:, 3] = i; return w
def one(b, n): return np.tile([b, 0, 0, 0.], (n, 1)), np.tile([1., 0, 0, 0], (n, 1))
AUX = [.25, 1, 0, 0]
def tube(m, P, R, col, wf, n=8, aux=AUX, sy=1, cap=True):
    """点の列にそった管。R は太さ（1つか、点ごと）"""
    P = np.asarray(P, float); K = len(P); R = np.broadcast_to(R, K).astype(float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; ref = np.array([0, 1, 0.]) if abs(T[0][1]) < .8 else np.array([1., 0, 0]); u = np.cross(ref, T[0]); a = np.linspace(0, 2 * np.pi, n + 1); V = []
    for i in range(K):
        u = u - T[i] * u.dot(T[i]); u /= np.linalg.norm(u) + 1e-9; v = np.cross(T[i], u); V.append(P[i] + R[i] * (np.outer(np.cos(a), u) + sy * np.outer(np.sin(a), v)))
    V = np.array(V); z = V.reshape(-1, 3); m.add(z, grid(K, n + 1, False), np.repeat(np.broadcast_to(col, (K, 3)), n + 1, 0), aux, wf(np.repeat(P[:, 2], n + 1), len(z)))
    if cap:
        for e, f in ((0, 1), (-1, 0)):
            q = np.r_[V[e][:-1], [P[e]]]; F = [[n, j, (j + 1) % n] if f else [n, (j + 1) % n, j] for j in range(n)]; m.add(q, F, np.broadcast_to(col, (K, 3))[e], aux, wf(np.full(n + 1, P[e][2]), n + 1))
def blob(m, c, r, col, wf, n=14, k=10, aux=AUX, f=None, shift=None):
    a, b = np.meshgrid(np.linspace(0, np.pi, k), np.linspace(0, 2 * np.pi, n + 1), indexing='ij'); d = np.stack([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)], -1); s = 1 if f is None else f(d)[..., None]; P = (np.array(c) + d * np.array(r) * s); P = P if shift is None else shift(P); P = P.reshape(-1, 3); m.add(P, grid(k, n + 1, False), col, aux, wf(P[:, 2], len(P)))
SW = lambda i: lambda z, n: tag(spineW(z), i)
HW = lambda i, b=0: lambda z, n: tag(one(b, n), i)
sy = lambda z: float(MID(z) + (TOP(z) - MID(z)) * (.50 if z < 11 else .50 - .32 * min(1, (z - 11) / 5)))      # 背骨の高さ
def ins(z, t, k): x, y, _ = section(np.array([z]), np.array([t])); return float(x[0]) * k, float(MID(z) + (y[0] - MID(z)) * k)

def skeleton():
    m = Mesh()
    # 頭骨：目・こめかみ・鼻の穴は、描くときにくりぬく（aux.w=.3 が目印）
    zs = np.linspace(.03, 3.25, 44); T = np.linspace(0, .5, 13)
    for s in (1, -1):
        Z, TT = np.meshgrid(zs, T, indexing='ij'); P = displaced(Z, TT); c = np.stack([0 * Z, MID(Z), Z], -1); P = c + (P - c) * [.92, .93, 1]; P[..., 1] -= .02; P = P.reshape(-1, 3) * [s, 1, 1]; m.add(P, grid(44, 13, s < 0), BONE * (1 - .10 * sm(.4, .1, P[:, 1]))[:, None], [.25, 1, 0, .3], tag(one(0, len(P)), 1))
        zj = np.linspace(.05, 3.2, 34); tj = np.linspace(.502, .76, 7); Z, TT = np.meshgrid(zj, tj, indexing='ij'); P = displaced(Z, TT); P = P * [.90, 1, 1]; P[..., 1] = np.where(Z > 2.6, P[..., 1] + .10 * sm(2.4, 2.8, Z) * (TT < .56), P[..., 1]); P[..., 1] = np.where(Z > 1.9, P[..., 1] + (-.05 - P[..., 1]) * .48 * sm(1.9, 3.2, Z) * (TT > .53), P[..., 1]); P = P.reshape(-1, 3) * [s, 1, 1]; seam = (abs(P[:, 2] - 1.82 - P[:, 1] * .3) < .05)[:, None]; m.add(P, grid(34, 7, s < 0), np.where(seam, BONE2 * .55, BONE * .95), AUX, tag(one(JAW, len(P)), 2))
        tube(m, [[s * .80, .28, 2.95], [s * .86, .02, 3.04], [s * .84, -.16, 3.02]], [.13, .09, .12], BONE2, HW(1), 7); tube(m, [[s * .10, .20, 1.1], [s * .20, .20, 1.8], [s * .36, .14, 2.5], [s * .70, .02, 3.0]], [.05, .07, .08, .06], BONE2, HW(3), 6)
    # 歯（体の歯と同じ並び）
    r = np.random.default_rng(5)
    def tooth(p, h, w, jaw, i, lean=0):
        tube(m, [p, [p[0] + lean * h * .1, p[1] + (h if jaw else -h) * .55, p[2] + h * .08], [p[0] + lean * h * .2, p[1] + (h if jaw else -h), p[2] + h * .28]], [w, w * .72, .004], hexc('#f4ecd4'), HW(i, JAW if jaw else 0), 6, [.7, 1, 0, 0], cap=False)
    for s in (1, -1):
        for k in range(15): z = .09 + k * .158; q = displaced(np.array([z]), np.array([.5]))[0]; b = .7 + .5 * np.sin(np.pi * min(1, (k + 1.5) / 11)); tooth([s * max(.03, q[0] * .92 - .03), q[1] + .02, z], .21 * b, .046 * b, False, 11, s)
        for k in range(15): z = .13 + k * .158; q = displaced(np.array([z]), np.array([.5 + 1e-7]))[0]; b = .7 + .45 * np.sin(np.pi * min(1, (k + 1.5) / 11)); tooth([s * max(.03, q[0] * .9 - .03), q[1] - .02, z], .19 * b, .044 * b, True, 11, s)
        for k in range(8): z = 1.25 + k * .15; tooth([s * (.12 + .10 * (z - 1.25)), .20, z], .15, .034, False, 3)
    # 背骨
    zc = np.r_[np.linspace(3.45, 4.75, 7), np.linspace(4.95, 10.85, 32), np.linspace(11.05, 13.0, 10), 13.18 + (20.95 - 13.18) * (np.linspace(0, 1, 68) ** .92)]; kind = np.r_[[4] * 7, [5] * 32, [7] * 10, [8] * 68]; Y = np.array([sy(z) for z in zc]); D = np.gradient(zc); info = []
    for i, (z, k, y, d) in enumerate(zip(zc, kind, Y, D)):
        t = np.array([0, Y[min(i + 1, 116)] - Y[max(i - 1, 0)], zc[min(i + 1, 116)] - zc[max(i - 1, 0)]]); t /= np.linalg.norm(t); up = np.array([0, t[2], -t[1]]); R = float(np.interp(z, [3.4, 5, 8, 11.5, 14, 17, 19, 21], [.135, .155, .17, .17, .13, .08, .05, .02])); c = np.array([0, y, z]); W = SW(k); h = d * .43
        tube(m, [c - t * h, c, c + t * h], [R, R * .84, R], BONE, W, 9)
        H = max(.05, (float(TOP(z)) - y) * (.74 if z < 17.3 else .62)); H = H if not 17.1 < z < 18.9 else H + .55 * np.sin((z - 17.1) / 1.8 * np.pi)
        lean = t * (.10 if z < 14 else .22) * H; tube(m, [c + up * R * .7, c + up * (R + H * .5) + lean * .5, c + up * (R + H) + lean], [d * .30, d * .34, d * .30], BONE * .97, W, 6, sy=1)
        if k in (4, 5, 7) or (k == 8 and z < 15): L = .30 if k == 4 else .20 if k == 5 else .62 if k == 7 else .5 * (15 - z) / 1.8; [tube(m, [c + [s * R * .7, 0, 0], c + [s * (R + L), -.04, .02]], [d * .22, d * .17], BONE * .95, W, 5) for s in (1, -1)]
        if k == 8 and z < 20.2: g = max(.05, (y - float(BOT(z))) * .60); [tube(m, [c - up * R * .8 + [s * R * .5, 0, 0], c - up * (R + g) + t * g * .30], [.028, .02], BONE * .93, W, 5) for s in (1, -1)]
        if k == 5:
            n = i - 7; e = float(np.interp(n, [0, 4, 12, 20, 31], [.72, .84, .82, .62, .30])); tt = np.linspace(.16, e, 9); back = np.linspace(0, .42, 9) * (1 if n < 22 else .6)
            for s in (1, -1): Q = [[s * R * .8, y, z]] + [[s * ins(z, a, .88)[0], ins(z, a, .88)[1], z + b] for a, b in zip(tt, back)]; tube(m, Q, np.linspace(.05, .028, 10), BONE * (.95 + .05 * (n % 2)), SW(6), 5)
    # ヒレの骨
    for name, rz, ry, sp, k, bone, down, ident in (('front', 5.55, -.82, 2.55, 1.0, FIN, .74, 9), ('hind', 11.05, -.62, 1.95, .80, FIN + 4, .66, 10)):
        for si, s in enumerate((1, -1)):
            ex = np.array([s * np.cos(down), -np.sin(down), .12]); ex /= np.linalg.norm(ex); ey = np.array([s * np.sin(down), np.cos(down), 0]); ez = np.cross(ex, ey) * s; x = float(section(np.array([rz]), np.array([.78]))[0][0]) - .42; r0 = np.array([s * x, ry + .16, rz]); zz = Pch([0, .15, .35, .6, .82, .94, 1], [0, .13, .36, .76, 1.18, 1.42, 1.56]); at = lambda a, b: r0 + ex * a * sp + ez * (b + float(zz(a))) * k
            def fw(a): b = float(sm(.25, .7, a)); return lambda z, n, b=b: tag((np.tile([bone + si * 2, bone + si * 2 + 1, 0, 0.], (n, 1)), np.tile([1 - b, b, 0, 0], (n, 1))), ident)
            tube(m, [at(.02, .02), at(.10, .0), at(.20, .02)], [.17 * k, .11 * k, .21 * k], BONE, fw(.1), 9, sy=.6)
            for b0, b1 in ((-.16, -.20), (.18, .22)): tube(m, [at(.215, b0), at(.27, (b0 + b1) / 2), at(.33, b1)], [.13 * k, .09 * k, .14 * k], BONE * .96, fw(.27), 8, sy=.5)
            for a, b in ((.37, -.26), (.36, -.06), (.36, .14), (.37, .32), (.41, -.14), (.41, .06), (.42, .24)): blob(m, at(a, b), [.075 * k] * 3, BONE2, fw(a), 8, 6)
            digits = 5 if name == 'front' else 4
            for g in range(digits):
                n = [8, 9, 9, 7, 4][g]; b0 = -.27 + g * (.145 if digits == 5 else .17); a = .445; end = [.90, .97, .93, .80, .62][g]; st = np.diff(np.linspace(0, 1, n + 1) ** .86) * (end - a); sw = [.62, .66, .60, .50, .42][g]
                for q in range(n): a1 = a + st[q]; f = lambda v: b0 * (1.15 - .55 * (v - .445) / .5); w = .055 * k * (1 - q / n * .62); tube(m, [at(a + st[q] * .08, f(a)), at((a + a1) / 2, f((a + a1) / 2)), at(a1 - st[q] * .08, f(a1))], [w, w * .6, w], BONE, fw(a), 6, sy=.7); a = a1
            pose = SW(ident)
            if name == 'front': y = sy(rz); q = [[s * (x + .30), .15, rz - .15], [s * (x + .30), -.30, rz - .05], r0 + [0, .12, 0]]; tube(m, q, [.30, .15, .12], BONE2, pose, 9, sy=.22); tube(m, [r0 + [0, .06, 0], [s * .42, float(BOT(rz)) + .34, rz + .05], [s * .10, float(BOT(rz)) + .24, rz + .1]], [.12, .24, .32], BONE2, pose, 9, sy=.22)
            else: tube(m, [[s * .22, sy(rz) - .05, rz + .30], [s * .52, -.2, rz + .12], r0 + [0, .06, 0]], [.06, .065, .10], BONE2, pose, 7); tube(m, [r0, [s * .12, float(BOT(rz)) + .24, rz - .30]], [.09, .11], BONE2, pose, 7, sy=.5)
    return m

GUT = [[0, -.02, 2.2], [0, -.05, 3.0], [0, -.02, 3.8], [0, .02, 4.8], [.02, .06, 5.8], [.06, .02, 6.6], [.14, -.12, 7.2], [.24, -.30, 7.9], [.16, -.46, 8.6], [-.05, -.50, 8.95]]      # 口→食道→胃
def coil():      # 小腸のとぐろ
    t = np.linspace(0, 1, 90); z = 9.0 + 1.35 * t; a = t * 6 * 2 * np.pi; r = .10 + np.interp(t, [0, .1, .85, 1], [.0, 1, 1, .4]) * .52; return np.stack([r * np.sin(a) * 1.05, -.42 + r * np.cos(a) * .62, z], -1)
COLON = [[-.2, -.2, 10.35], [-.05, .10, 10.2], [.05, .16, 10.45], [.05, .02, 10.9], [0, -.25, 11.2], [0, -.60, 11.45], [0, float(BOT(11.6)) - .02, 11.6]]
def smooth(P, n): P = np.array(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; return Pch(d, P)(np.linspace(0, d[-1], n))
def organs():
    m = Mesh(); A = [.55, 1, 0, 0]; pk, rd, br = hexc('#d9857c'), hexc('#c23a32'), hexc('#8c3b2a')
    g = smooth(GUT, 60); zz = g[:, 2]; r = np.interp(zz, [2.2, 3.2, 6.4, 7.0, 7.7, 8.4, 8.95], [.20, .12, .13, .24, .47, .33, .11]); cut = int(np.argmax(zz > 6.6)); es = slice(12, cut + 1); tube(m, g[es], r[es] * (1 + .06 * np.sin(np.arange(60)[es] * 2.2)), pk, SW(25), 12, A); tube(m, g[cut:], r[cut:], hexc('#e0705f'), SW(26), 18, A)
    c = coil(); tube(m, c, .092 + .008 * np.sin(np.arange(90) * 2.4), hexc('#eaa183'), SW(27), 9, A); k = smooth(np.r_[[c[-1]], COLON[:]], 40); s = np.linspace(0, 1, 40); tube(m, k[:33], (.15 + .025 * np.sin(np.arange(40) * 1.9))[:33], hexc('#b0674a'), SW(28), 12, A); tube(m, k[32:], np.linspace(.15, .11, 8), hexc('#d08a6a'), SW(30), 12, A)
    t = smooth([[0, -.16, 3.2], [0, -.24, 4.0], [0, -.20, 4.9], [0, -.08, 5.25]], 34); tube(m, t, .085 + .012 * (np.arange(34) % 2), hexc('#dfe3dc'), SW(21), 10, A)
    for e in (1, -1):
        tube(m, smooth([[0, -.08, 5.22], [e * .16, .10, 5.5], [e * .34, .32, 5.95]], 14), .062 + .008 * (np.arange(14) % 2), hexc('#dfe3dc'), SW(21), 9, A); blob(m, [e * .47, .42, 6.95], [.40, .40, 1.45], hexc('#e8a7a4'), SW(22), 18, 18, A, lambda d: 1 + .03 * np.sin(d[..., 2] * 16) * np.sin(d[..., 1] * 11), lambda P: P + np.stack([0 * P[..., 0], -.10 * (P[..., 2] - 6.95) / 1.45, 0 * P[..., 0]], -1)); blob(m, [e * .36, .46, 9.75], [.15, .13, .52], hexc('#7d2f2c'), SW(29), 12, 12, A)
    blob(m, [.0, -.62, 6.15], [.30, .30, .40], rd, SW(23), 16, 14, A, lambda d: 1 - .18 * np.maximum(0, d[..., 2]) + .05 * np.sin(np.arctan2(d[..., 1], d[..., 0]) * 2)); [tube(m, smooth(q, 14), .07, c, SW(23), 8, A) for q, c in (([[.05, -.4, 5.95], [.08, -.1, 5.85], [.02, .20, 6.1], [0, .30, 7.2], [0, .24, 9.6]], hexc('#d8433a')), ([[-.08, -.4, 6.0], [-.14, -.15, 5.75], [-.06, -.02, 5.4]], hexc('#5668a8')))]
    blob(m, [-.12, -.70, 7.35], [.66, .34, .92], br, SW(24), 18, 14, A, lambda d: 1 + .10 * np.sin(np.arctan2(d[..., 1], d[..., 0]) * 3 + d[..., 2] * 2)); blob(m, [.30, -.74, 8.0], [.13, .13, .20], hexc('#4f8a45'), SW(24), 10, 8, A)
    return m, np.r_[g, c[4:-2], k[1:]]
def muscle():
    m = Mesh(); zs = np.linspace(10.6, 19.4, 60)
    for s in (1, -1):
        for a, b in ((.05, .47), (.53, .93)):
            T = np.linspace(a, b, 10); Z, TT = np.meshgrid(zs, T, indexing='ij'); x, y, _ = section(Z, TT, False); bul = np.sin((TT - a) / (b - a) * np.pi); k = .62 + .27 * bul ** .5; P = np.stack([x * k * s, MID(Z) + (y - MID(Z)) * k, Z], -1).reshape(-1, 3); ch = np.sin((Z + abs(TT - .5) * 2.2 * (1 if a < .3 else 1)) * 13).ravel(); m.add(P, grid(60, 10, s < 0), hexc('#c2413a') + np.clip(ch, .75, 1)[:, None] * (hexc('#f1d9cc') - hexc('#c2413a')) * (ch > .75)[:, None], [.4, 1, 0, 0], tag(spineW(P[:, 2]), 31))
    return m

# ---------- くらべる動物（頭が z=0、下が y-） ----------
def loft(m, Z, top, bot, wid, col, n=24, seg=40, aux=(.35, 1, 0, 0), p=2.):
    t, b, w = Pch(Z, top), Pch(Z, bot), Pch(Z, wid); L = Z[-1]; zs = L * (1 - np.cos(np.linspace(0, np.pi, seg))) / 2; A = np.linspace(0, 2 * np.pi, n + 1); q = lambda v: np.sign(v) * abs(v) ** (2 / p); P = np.array([[[w(z) * q(np.sin(a)), (t(z) + b(z)) / 2 + (t(z) - b(z)) / 2 * q(np.cos(a)), z] for a in A] for z in zs]).reshape(-1, 3); h = (P[:, 1] - b(P[:, 2])) / np.maximum(1e-3, t(P[:, 2]) - b(P[:, 2])); m.add(P, grid(seg, n + 1, False), np.array([col(a, h1) for a, h1 in zip(P, h)]), list(aux), one(0, len(P)))
def pfin(m, r, ex, ey, ez, sp, c0, c1, sw, th, col, bend=0):
    S = np.linspace(0, 1, 8); K = np.array([0, .06, .2, .45, .75, 1]); ex, ey, ez = map(np.array, (ex, ey, ez))
    for g in (1, -1): P = np.array([np.array(r) + ex * s * sp + ez * (sw * s ** 1.4 + (k - .3) * (c0 + (c1 - c0) * s) * (1 - .75 * max(0, s - .85) / .15)) + ey * (g * th * (1 - s * .85) * np.sin(np.pi * k ** .6) + bend * s * s) for s in S for k in K]); m.add(P, grid(8, 6, g * np.dot(np.cross(ex, ey), ez) < 0), hexc(col) if isinstance(col, str) else col, [.3, 1, 0, 0], one(0, len(P)))
def eye(m, x, y, z, r): [blob(m, [s * x, y, z], [r] * 3, hexc('#0a0a0a'), HW(0), 10, 8, [1, 1, 0, 0]) for s in (1, -1)]
def orca():
    m = Mesh(); bk, wt = hexc('#15181c'), hexc('#eceee8'); loft(m, [0, .3, 1, 2.2, 3.6, 5, 6.4, 7.4, 7.8], [.05, .45, .78, 1.0, 1.02, .8, .42, .2, .12], [-.1, -.38, -.7, -.98, -1.0, -.75, -.36, -.14, -.06], [.05, .42, .72, .95, .98, .72, .32, .12, .05], lambda p, h: wt if h < .26 + .10 * np.sin(p[2] * 1.3 + .6) and p[2] < 5.6 or ((p[2] - 1.35) / .42) ** 2 + ((p[1] - .30) / .15) ** 2 < 1 or (4.0 < p[2] < 5.4 and h < .45 - abs(p[2] - 4.9) * .25) else hexc('#6d757c') if 3.6 < p[2] < 4.4 and h > .86 else bk, 60, 150, p=2.1)
    pfin(m, [0, .9, 3.2], [0, 1, 0], [1, 0, 0], [0, 0, 1], 1.5, 1.0, .25, .65, .08, bk)
    for s in (1, -1): pfin(m, [s * .75, -.5, 2.1], [s * .8, -.6, 0], [s * .6, .8, 0], [0, 0, 1], 1.35, .7, .5, .45, .08, bk); pfin(m, [0, .02, 7.35], [s, 0, 0], [0, 1, 0], [0, 0, 1], 1.15, .75, .15, .5, .06, bk)
    eye(m, .62, .02, .95, .05); return m
def blue():
    m = Mesh(); a, b = hexc('#6d8796'), hexc('#a9b8ba'); loft(m, [0, .8, 3, 6, 10, 15, 20, 23.6, 24.6], [.10, .55, 1.0, 1.45, 1.6, 1.35, .75, .3, .15], [-.15, -.9, -1.75, -2.1, -1.9, -1.35, -.7, -.25, -.1], [.12, .95, 1.55, 1.85, 1.8, 1.4, .65, .2, .08], lambda p, h: (b if h < .34 else a) * (.92 + .16 * np.sin(p[2] * 5.1 + p[0] * 7) * np.sin(p[1] * 6 + p[2] * 2.3)) * (.82 if h < .36 and p[2] < 12 and np.sin(np.arctan2(p[0], -p[1]) * 34) > .3 else 1), 48, 80, p=2.3)
    pfin(m, [0, 1.15, 18.0], [0, 1, 0], [1, 0, 0], [0, 0, 1], .45, .9, .2, .5, .06, a * .85)
    for s in (1, -1): pfin(m, [s * 1.55, -1.0, 5.2], [s * .85, -.5, .16], [s * .5, .85, 0], [0, 0, 1], 3.1, 1.1, .4, 1.5, .14, a); pfin(m, [0, .02, 23.5], [s, 0, 0], [0, 1, 0], [0, 0, 1], 3.1, 1.9, .3, 1.4, .10, a * .9)
    eye(m, 1.52, -.55, 3.6, .08); return m
def komodo():
    m = Mesh(); c = lambda p, h: hexc('#6f6550') * (.82 + .3 * h * .4 + .12 * np.sin(p[2] * 47 + p[0] * 31) * np.sin(p[1] * 53)); loft(m, [0, .05, .16, .28, .36, .55, .8, 1.15, 1.42, 1.7, 2.2, 2.7, 3.0], [.40, .435, .475, .50, .48, .47, .50, .50, .45, .37, .25, .15, .10], [.375, .355, .345, .335, .335, .28, .185, .17, .22, .22, .16, .11, .09], [.015, .045, .062, .078, .068, .085, .155, .165, .12, .08, .045, .02, .004], c, 20, 70, (.15, 1, 0, 0), 2.2); eye(m, .062, .445, .20, .013)
    for z, k in ((.68, 1), (1.42, 1.12)):
        for s in (1, -1):
            tube(m, [[s * .10, .33, z], [s * .27 * k, .31, z + .05], [s * .30 * k, .06, z - .02]], [.062 * k, .05 * k, .035 * k], hexc('#665c48'), HW(0), 9, [.15, 1, 0, 0]); tube(m, [[s * .30 * k, .05, z - .02], [s * .32 * k, .022, z - .13]], [.036, .03], hexc('#665c48'), HW(0), 8, sy=.7)
            for f in range(5): a = -.75 + f * .36; q = np.array([s * .32 * k, .02, z - .12]); d = np.array([np.sin(a) * s, 0, -np.cos(a)]); tube(m, [q, q + d * .075, q + d * .11 + [0, -.012, 0]], [.012, .010, .002], hexc('#574e3c'), HW(0), 5)
    tube(m, [[0, .385, .03], [0, .37, -.05], [.0, .355, -.09]], [.009, .007, .005], hexc('#d9b04a'), HW(0), 5, sy=.4); [tube(m, [[0, .355, -.09], [s * .022, .345, -.14]], [.004, .001], hexc('#d9b04a'), HW(0), 4) for s in (1, -1)]; return m
def snake():
    m = Mesh(); t = np.linspace(0, 1, 130); r = .22 + .34 * t; a = -1.2 + t * 4.6 * np.pi; P = np.stack([r * np.cos(a), .055 + .13 * np.maximum(0, .30 - t) / .30 * 0 + 0 * t, r * np.sin(a)], -1); P = P[::-1]; u = np.linspace(0, 1, 130); P[:, 1] = .05 + .10 * np.clip((u - .72) / .28, 0, 1) ** 1.3; R = np.interp(u, [0, .08, .4, .85, .94, .965, .985, 1], [.004, .022, .052, .045, .030, .038, .034, .012]); base, dk = hexc('#a98b56'), hexc('#4a3622'); C = np.array([dk if np.sin(v * 95) > .25 else base for v in u]); tube(m, P, R, C, HW(0), 12, [.4, 1, 0, 0]); h = P[-3]; d = P[-1] - P[-4]; d /= np.linalg.norm(d); sd = np.cross([0, 1, 0], d); [blob(m, h + sd * s * .026 + [0, .014, 0], [.007] * 3, hexc('#0a0a0a'), HW(0), 8, 6, [1, 1, 0, 0]) for s in (1, -1)]; return m
def small():      # 祖先（ダラサウルスを参考にした、小さなトカゲ）
    m = komodo(); return m
def turtle():
    m = Mesh(); blob(m, [0, 0, .75], [.62, .26, .80], hexc('#6b6a45'), HW(0), 22, 14, [.3, 1, 0, 0], lambda d: np.where(d[..., 1] < 0, .75, 1) * (1 + .03 * np.sin(d[..., 2] * 14) * np.sin(d[..., 0] * 12))); blob(m, [0, .02, -.16], [.13, .12, .19], hexc('#8c8a5e'), HW(0), 12, 10); eye(m, .11, .05, -.24, .02)
    for s in (1, -1): pfin(m, [s * .42, -.05, .30], [s * .9, -.15, .4], [s * .15, .98, 0], [0, 0, 1], .95, .32, .12, .35, .035, '#77764c'); pfin(m, [s * .35, -.06, 1.30], [s * .7, -.1, .7], [0, 1, 0], [-s * .7, 0, .7], .42, .24, .12, .05, .025, '#77764c')
    return m
if __name__ == '__main__':
    blob_ = bytearray(); o, gut = organs(); mm, pose = bb.mosa(); base = json.load(open(os.path.join(HERE, '../../gaburi/model/beasts.json'))); meta = {k: base[k] for k in ('pose', 'hinge', 'eye', 'spine', 'rad')}
    for n, m in dict(mosa=mm, bones=skeleton(), organs=o, muscle=muscle(), shark=bb.shark(), orca=orca(), blue=blue(), komodo=komodo(), snake=snake(), turtle=turtle()).items(): print(n, end=' '); meta[n] = bb.pack(m, blob_)
    meta['gut'] = gut.round(3).tolist(); open(f'{OUT}/zukan.bin', 'wb').write(blob_); json.dump(meta, open(f'{OUT}/zukan.json', 'w'), separators=(',', ':')); print(len(blob_) // 1024, 'KB', len(gut))
