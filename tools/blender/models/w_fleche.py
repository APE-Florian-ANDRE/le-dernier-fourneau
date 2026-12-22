"""Flèche-braise de Sifa : pointe barbelée, fût de frêne, ligatures, trois plumes rognées, encoche de corne. Encoche à l'origine."""
import math
import numpy as np
from lib import geo, mats, mats2, mats3
from lib.bake import Kit, finish
from models.w_dague import leaf

A = np.array


def vane(a, seed):
    """Plume rognée : profil bas à l'avant, haut vers l'encoche, bord effrangé."""
    rg = np.random.default_rng(seed)
    n = 44
    v = np.linspace(0, 1, n)
    h = .0125 * np.interp(v, [0, .05, .22, .7, 1], [.25, .80, 1, .55, .02])
    cut = np.ones(n)
    for c in rg.uniform(.15, .9, 3):
        cut -= .45 * np.exp(-((v - c) / .012) ** 2)
    P = []
    for u in np.linspace(0, 1, 6):
        r = .0040 + h * u * np.where(u > .5, cut, 1)
        tw = a + .10 * (v - .5) + .10 * u * np.sin(v * 5)
        P.append(np.stack([np.cos(tw) * r, np.sin(tw) * r, .032 + v * .125 - u * .010], 1))
    ob = geo.grid('plume', np.swapaxes(A(P), 0, 1), thick=.0007)
    me = ob.data
    li, _, _ = geo.loops(ob)
    c = geo.coords(ob)[li]
    return geo._setuv(ob, np.stack([np.hypot(c[:, 0], c[:, 1]) - .004, c[:, 2]], 1))


def build():
    k = Kit('w_fleche', 1024, maxtri=5000)
    st = mats3.blade('pointe', (.30, .30, .31), stain=.4, rust=.25)
    ir = mats.iron('douille', (.14, .133, .127), rust=.35, wear=1.1, soot=.5, edge=.0008, rough=.45)
    bo = mats.wood('fut', (.24, .150, .080), wear=.5, soot=.45, edge=.001)
    pl = mats2.feather('plume', (.34, .115, .065))
    co = mats2.horn('encoche', (.22, .17, .12), soot=.2, mud=0)
    fi = mats2.rope('fil', (.30, .22, .13), turns=420)
    z = np.linspace(.012, .705, 30)
    k.add(geo.axisuv(geo.sweep('fut', np.stack([0 * z, 0 * z, z], 1), .0040, 12), (0, 0, 0), (0, 0, .7), .004), bo)
    k.add(geo.lathe('encoche', [(.0044, .000), (.0050, .004), (.0050, .014), (.0043, .020)], 14), co)
    for sx in (-1, 1):  # lèvres de l'encoche, corde selon X du jeu
        k.add(geo.box('levre', (0, sx * .0034, -.004), (.0042, .0012, .0065), .0008, 2), co)
    for i in range(3):
        k.add(vane(math.radians(90 + 120 * i), i + 1), pl, den=1.3)
    for q, L in ((.026, .010), (.158, .012), (.692, .016)):
        P = [(math.cos(t) * .0046, math.sin(t) * .0046, q + L * t / (14 * math.pi)) for t in np.linspace(0, 14 * math.pi, 100)]
        k.add(geo.sweep('fil', P, .0009, 5, up=(0, 0, 1)), fi)
    k.add(geo.lathe('douille', [(.0054, .700), (.0060, .703), (.0056, .712), (.0040, .738), (.0042, .744)], 16), ir)
    w = lambda q: .0135 * (min(q / .10, 1) * .5 + .5) * (1 - q) ** .85 + .0002
    k.add(leaf(.738, .812, w, lambda q: .0030 * (1 - .7 * q), 50, nick=.0004), st, den=1.6, sharp=20)
    for sx in (-1, 1):
        k.add(geo.sweep('barbe', geo.smooth_path([(sx * .009, 0, .746), (sx * .0135, 0, .735), (sx * .0150, 0, .722)], 8), np.linspace(.0024, .0004, 8), 6, (1, .5), up=(0, 1, 0)), ir)
    finish(k)
