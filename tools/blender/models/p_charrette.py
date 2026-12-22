"""Charrette à bras : caisse à ridelles, deux roues ferrées à dix rais, brancards vers -Y Blender, chargement bâché. 1,5 m."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import bvh, folds, onto
from lib.bois import plank, hoop, grain
from lib.sdf import Solid, decimate

A = np.array
R, AX = .56, .60


def wheel(sx, seed):
    """Roue dans le plan YZ, moyeu tourné ; renvoie (bois, fer)."""
    bo, fe = [], []
    a = np.linspace(0, 2 * math.pi, 40, endpoint=False)
    sec = [(R - .062, -.026), (R - .012, -.030), (R - .012, .030), (R - .062, .026)]
    P = A([np.stack([np.full(40, x), np.cos(a) * r, np.sin(a) * r], 1) for r, x in sec + sec[:1]])
    rim = geo.outward(geo.merge(geo.grid('jante', P, True)))
    li, _, _ = geo.loops(rim)
    c = geo.coords(rim)[li]
    geo._setuv(rim, np.stack([c[:, 0] + np.hypot(c[:, 1], c[:, 2]), np.arctan2(c[:, 2], c[:, 1]) * R], 1))
    bo.append(rim)
    P = A([np.stack([np.full(40, x), np.cos(a) * r, np.sin(a) * r], 1) for r, x in ((R - .012, -.032), (R, -.031), (R, .031), (R - .012, .032))])
    fe.append(geo.outward(geo.grid('bandage', P, True)))
    for i in range(10):
        an = 36 * i + 8
        s = geo.sweep('rai', [(0, 0, .07), (.004 * sx, 0, .20), (0, 0, .36), (0, 0, R - .05)], [.026, .021, .019, .023], 7, (1.25, .8), up=(1, 0, 0))
        bo.append(geo.xf(grain(s, 2, i), geo.R('X', an)))
    hb = geo.lathe('moyeu', [(.055, -.105), (.070, -.095), (.074, -.045), (.092, -.030), (.094, .030), (.074, .045), (.066, .095), (.050, .105)], 18)
    bo.append(geo.xf(hb, geo.R('Y', 90)))
    for z in (-.080, .078):
        fe.append(geo.xf(hoop(.0715, z, .022, .005, 18), geo.R('Y', 90)))
    fe.append(geo.xf(geo.lathe('esse', [(.030, .10), (.032, .125), (.022, .140), (.0005, .143)], 10), geo.R('Y', 90 * sx)))
    M = geo.M4(geo.R('X', seed * 13), (sx * .80, .06, AX - .04))
    return [geo.xf(o, M) for o in bo], [geo.xf(o, M) for o in fe]


def build():
    k = Kit('p_charrette', 1024, maxtri=8000)
    bo = mats.wood('frene', (.170, .105, .060), wear=.6, soot=.35, mud=.7, edge=.006)
    bs = mats.wood('ridelle', (.145, .092, .056), wear=.5, soot=.35, mud=.2, edge=.005)
    fe = mats.iron('fer', (.125, .116, .108), rust=.62, wear=1.0, soot=.35, mud=.5, edge=.004)
    to = mats.cloth('bache', (.185, .160, .120), weave=110, soot=.35, mud=.25, var=.7)
    co = mats2.rope('corde', (.25, .19, .11), turns=60)
    for i, sx in enumerate((-1, 1)):
        w, f = wheel(sx, i + 1)
        k.add(w[:1], bo, keep=True); k.add(w[1:], bo); k.add(f[:1], fe, keep=True); k.add(f[1:], fe)
    k.add(geo.xf(geo.sweep('essieu', [(-.76, 0, 0), (0, 0, 0), (.76, 0, 0)], .030, 8, power=4), geo.M4(p=(0, .06, AX - .04))), fe)
    k.add(plank((0, .06, AX + .040), (.60, .055, .050), 0, seed=3, bev=.010), bo)
    # brancards
    for sx in (-1, 1):
        P = geo.smooth_path([(sx * .46, 1.13, .700), (sx * .46, .10, .700), (sx * .46, -1.05, .700), (sx * .42, -1.60, .680), (sx * .36, -2.12, .640), (sx * .35, -2.45, .645)], 16)
        o = geo.sweep('brancard', P, np.interp(np.linspace(0, 1, 16), [0, .6, .85, 1], [.044, .042, .032, .027]), 8, (1, 1.15), up=(0, 0, 1), power=3)
        k.add(grain(o, 1, sx), bo)
        k.add(geo.xf(hoop(.036, 0, .030, .005, 14), geo.look((sx * .378, -2.00, .649), (sx * .10, 1, .06))), fe)
    k.add(geo.sweep('poignee', [(-.36, -2.30, .640), (0, -2.31, .640), (.36, -2.30, .640)], .021, 8), bo)
    # plancher
    for i in range(7):
        x = (i - 3) * .176
        k.add(plank((x, -.0, .762), (.085, 1.13 + .012 * ((i * 7) % 3 - 1), .014), 1, seed=i, wob=.004, cuts=4), bs)
    for y in (-.85, .75):
        k.add(plank((0, y, .728), (.62, .036, .020), 0, seed=int(y * 9), bev=.006), bo)
    # ridelles : montants, trois lisses, une fendue
    for sx in (-1, 1):
        for y in (-1.02, -.35, .35, 1.02):
            k.add(plank((sx * (.640 + .012), y, 1.00), (.022, .032, .270), 2, geo.R('Y', sx * 5), seed=int(y * 11) + sx, bev=.005, cuts=3), bo)
            k.add([geo.rivet((sx * (.676 + (z - .85) * .09), y, z), (sx, 0, 0), .0115, k=6) for z in (.875, 1.03, 1.18)], fe)
        for j, z in enumerate((.865, 1.025, 1.185)):
            cut = sx > 0 and j == 1
            for y0, y1 in (((-1.12, .12), (.24, 1.12)) if cut else ((-1.12, 1.12),)):
                k.add(plank((sx * (.627 + (z - .85) * .09), (y0 + y1) / 2, z), (.012, (y1 - y0) / 2, .060), 1, geo.R('Y', sx * 5) @ geo.R('X', 4 if cut and y0 < 0 else 0), seed=j * 3 + sx + int(y1 * 5), wob=.005), bs)
    for j, z in enumerate((.865, 1.025, 1.185)):     # hayon arrière
        k.add(plank((0, 1.115, z), (.630 + (z - .85) * .09, .012, .060), 0, seed=30 + j, wob=.005), bs)
    for x in (-.42, .42):
        k.add(plank((x, 1.138, 1.02), (.032, .014, .235), 2, seed=33, bev=.004, cuts=3), bo)
    # béquille
    k.add(plank((0, -1.02, .36), (.024, .024, .365), 2, geo.R('X', 7), seed=36, bev=.006, cuts=3), bo)
    # chargement bâché, corde en croix
    so = Solid((-.66, -.60, .74), (.66, 1.12, 1.58), .022)
    so.box((-.12, .60, .98), (.40, .42, .24), .05, 0)
    so.box((.28, .15, .93), (.26, .36, .17), .05, .10)
    so.ell((-.22, .10, .95), (.30, .34, .27), .12)
    so.ell((.10, .66, 1.16), (.36, .30, .29), .14)
    so.box((0, .28, .79), (.56, .76, .03), .02, .10)
    o = so.mesh('bache')
    folds(o, .020, 4.2, (1.2, 1.2, .5), 4)
    decimate(o, 1700)
    k.add(o, to, den=.9, keep=True)
    t = bvh(o)
    for a, b in (((-.60, -.30), (.60, .98)), ((.60, -.30), (-.60, .98)), ((-.62, .42), (.62, .40))):
        P = []
        for q in np.linspace(0, 1, 26):
            x, y = a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q
            h = onto(t, (x, y, 2), (0, 0, -1), .008)
            P.append(h[0] if h and h[0][2] > .80 else A([x, y, 1.00 if abs(x) > .5 else .82]))
        P = A(P)
        for _ in range(3):
            P[1:-1, 2] = np.maximum(P[1:-1, 2], (P[:-2, 2] + P[2:, 2]) / 2)
        k.add(geo.sweep('corde', P, .0115, 6), co)
    finish(k)
