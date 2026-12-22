"""Brasero de fer : trépied forgé, corbeille à barreaux, vasque, lit de braises incandescentes. 1,15 m."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import hoop
from lib.sdf import Solid, decimate, push

A = np.array


def build():
    k = Kit('p_brasero', 1024, maxtri=7800)
    fe = mats.iron('fer', (.115, .106, .100), rust=.55, wear=1.1, soot=.7, edge=.004)
    va = mats.iron('vasque', (.105, .096, .090), rust=.62, wear=.7, soot=.85, edge=.004)
    em = mats2.ember('braise', 1.15)
    ce = mats.wood('buche', (.030, .024, .020), wear=.1, soot=.9, edge=.004)
    # pieds en volute
    for i in range(3):
        a = i / 3 * 2 * math.pi - math.pi / 2
        d = A([math.cos(a), math.sin(a), 0])
        q = lambda r, z: d * r + A([0, 0, z])
        P = geo.smooth_path([q(.470, .035), q(.455, .012), q(.405, .020), q(.330, .130), q(.215, .400), q(.205, .600), q(.290, .760), q(.395, .860)], 30)
        k.add(geo.sweep('pied', P, np.interp(np.linspace(0, 1, 30), [0, .08, .5, 1], [.010, .017, .0165, .013]), 8, (1.25, .85), power=3.0), fe)
        k.add(geo.rivet(q(.335, .800) + d * .010, d + A([0, 0, -.4]), .015, k=8), fe)
    k.add(hoop(.262, .300, .030, .008, 36), fe)
    k.add(hoop(.203, .520, .034, .008, 32), fe)
    # croisillon porte-cendres
    for a in (.3, 1.35, 2.4):
        d = A([math.cos(a), math.sin(a), 0]) * .262
        k.add(geo.sweep('traverse', [tuple(-d + A([0, 0, .300])), (0, 0, .306), tuple(d + A([0, 0, .300]))], .008, 6), fe)
    # vasque percée
    pr = [(.0008, .700), (.120, .706), (.240, .738), (.330, .800), (.375, .870), (.388, .925)]
    k.add(geo.lathe('vasque', [(r, z) for r, z in geo.smooth_path([(a, b, 0) for a, b in pr], 12)[:, :2]], 40, thick=.009, cap=(False, False)), va)
    k.add(hoop(.386, .925, .040, .009, 44), fe)
    # couronne de barreaux et pointes recourbées
    k.add(hoop(.418, 1.058, .026, .008, 44), fe)
    n = 15
    for i in range(n):
        a = i / n * 2 * math.pi
        d = A([math.cos(a), math.sin(a), 0])
        big = i % 5 == 0
        P = [d * .397 + A([0, 0, .905]), d * .408 + A([0, 0, .985]), d * .428 + A([0, 0, 1.070])]
        P += [d * .452 + A([0, 0, 1.118]), d * .490 + A([0, 0, 1.146]), d * .512 + A([0, 0, 1.128])] if big else [d * .434 + A([0, 0, 1.095])]
        m = 12 if big else 7
        k.add(geo.sweep('barreau', geo.smooth_path(P, m), np.interp(np.linspace(0, 1, m), [0, .7, 1], [.0095, .0090, .0035 if big else .007]), 6), fe)
    # braises
    so = Solid((-.40, -.40, .78), (.40, .40, 1.06), .0125)
    rg = np.random.default_rng(6)
    so.ell((0, 0, .885), (.355, .355, .075), 0)
    for i in range(64):
        r, a = .325 * math.sqrt(rg.random()), rg.uniform(0, 6.28)
        s = rg.uniform(.026, .050)
        so.box((math.cos(a) * r, math.sin(a) * r, .935 + .050 * (1 - (r / .33) ** 2) + rg.uniform(-.01, .015)), A([1, .8, .7]) * s, .010, .004, rot=geo.R('Z', rg.uniform(0, 180)) @ geo.R('X', rg.uniform(-40, 40)))
    ob = so.mesh('braises')
    push(ob, lambda P, N: .004 * NZ(P, 30, 2))
    decimate(ob, 2600)
    k.add(ob, em, den=1.2, keep=True, sharp=30)
    for i, (a, x, y, t) in enumerate(((20, .02, .05, 14), (75, -.05, -.04, -12), (140, .06, -.02, 20))):
        z = np.linspace(-.24, .24, 9)
        lg = geo.sweep('buche', np.stack([.010 * np.sin(z * 9 + i), .008 * np.cos(z * 11), z], 1), .036 + .006 * np.sin(z * 13 + i), 9)
        geo.axisuv(lg, (0, 0, -.25), (0, 0, .25), .036)
        k.add(geo.xf(lg, geo.M4(geo.R('Z', a) @ geo.R('X', 90 + t), (x, y, 1.030 + .012 * i))), em if i == 1 else ce)
    finish(k)
