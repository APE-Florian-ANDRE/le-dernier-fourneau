"""Javelot : hampe de frêne, long col de fer, fer en feuille à deux ergots, ligature et fanion brûlé."""
import math
import numpy as np
from lib import geo, mats, mats2, mats3
from lib.bake import Kit, finish
from lib.body import NZ
from models.w_dague import leaf
from models.w_epee import wrap_grip

A = np.array


def build():
    k = Kit('w_javelot', 2048, maxtri=8500)
    st = mats3.blade('fer', (.34, .345, .35), stain=.3, rust=.3)
    ir = mats.iron('douille', (.14, .133, .127), rust=.42, wear=1.1, soot=.45, edge=.0014, rough=.45)
    bo = mats.wood('hampe', (.19, .115, .060), wear=.7, soot=.45, edge=.002)
    le = mats.leather('gaine', (.075, .036, .020), wear=.8, soot=.4, mud=0, crack=.6, edge=.0012, grain=.5)
    li = mats2.rope('ligature', (.26, .19, .11), turns=210)
    dr = mats.cloth('fanion', (.17, .035, .022), weave=640, soot=.7, mud=0)
    z = np.linspace(-.66, .425, 90)
    r = .0118 - .0030 * np.clip((-z - .2) / .46, 0, 1) + .0006 * NZ(np.stack([0 * z, 0 * z, z], 1).astype(np.float32), 26, 2)
    h = geo.sweep('hampe', np.stack([.003 * np.sin(z * 4), .0025 * np.sin(z * 5.5 + 1), z], 1), r, 16)
    k.add(geo.axisuv(h, (0, 0, -.66), (0, 0, .5), .0115), bo)
    k.add(wrap_grip(-.085, .085, .0138, .0138, 17, cord=.0016, rows=130, n=18), le)
    for q in (-.090, .090, .385):
        P = [(math.cos(t) * .0145, math.sin(t) * .0145, q - .009 + .018 * t / (12 * math.pi)) for t in np.linspace(0, 12 * math.pi, 110)]
        k.add(geo.sweep('ligature', P, .0021, 6, up=(0, 0, 1)), li)
    # col de fer martelé, lame en feuille et ergots
    pr = [(.0150, .400), (.0160, .404), (.0150, .412), (.0135, .450), (.0098, .520), (.0078, .600), (.0074, .660), (.0086, .690), (.0100, .702), (.0084, .714)]
    k.add(geo.lathe('douille', pr, 22), ir)
    w = lambda q: .0225 * (math.sin(min(q / .34, 1) * math.pi / 2) ** .8) * (1 - max(0, (q - .28) / .72) ** 1.55) + .003 * (1 - q)
    k.add(leaf(.700, .930, w, lambda q: .0052 * (1 - .6 * q), 90, nick=.0009, seed=8), st, den=1.4, sharp=20)
    for sx in (-1, 1):
        P = geo.smooth_path([(sx * .006, 0, .640), (sx * .017, 0, .634), (sx * .027, 0, .618), (sx * .031, 0, .592)], 16)
        k.add(geo.sweep('ergot', P, np.interp(np.linspace(0, 1, 16), [0, .4, 1], [.0060, .0045, .0008]), 9, (1, .7), up=(0, 1, 0)), ir)
    for a in (.6, 3.7):
        k.add(geo.rivet((math.cos(a) * .0150, math.sin(a) * .0150, .424), (math.cos(a), math.sin(a), 0), .0042, k=9), ir)
    k.add(geo.lathe('talon', [(.0004, -.700), (.0040, -.692), (.0078, -.672), (.0096, -.640), (.0104, -.632), (.0092, -.626)], 18), ir)
    # fanion déchiré
    rg = np.random.default_rng(2)
    for s in range(3):
        L = (.17, .13, .10)[s]
        v = np.linspace(0, 1, 16)
        c = np.stack([-.014 - .012 * v - .018 * s * v + .008 * np.sin(v * 7 + s), .006 * np.sin(v * 6 + 2 * s) + .012 * (s - 1) * v, .384 - L * v], 1)
        wd = .012 * (1 - .55 * v ** 2) * (1 + .12 * rg.normal(size=16))
        g = np.stack([c + np.stack([wd * u, .004 * np.sin(v * 9 + u * 2), 0 * v], 1) for u in np.linspace(-1, 1, 6)], 1)
        k.add(geo.outward(geo.grid('fanion', g, thick=.0010)), dr)
    finish(k)
