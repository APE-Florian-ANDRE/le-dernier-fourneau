"""Besace d'un veilleur : cuir gonflé, rabat fermé par un cachet de cire, bandoulière tombée devant, corde lovée au flanc. 46 cm de haut."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.body import NZ
from lib.bake import Kit, finish
from lib.sdf import Solid, decimate, push

A = np.array


def build():
    k = Kit('p_besace', 512, maxtri=4000)
    cu = mats.leather('peau', (.150, .082, .042), wear=.8, soot=.3, mud=.35, edge=.004)
    fo = mats.leather('rabat', (.105, .054, .030), wear=.9, soot=.3, mud=.2, edge=.004)
    co = mats2.rope('corde', (.26, .19, .105), turns=60, soot=.3, mud=.2)
    ci = mats2.wax('cire', (.34, .035, .025), soot=.2)
    br = mats.bronze('laiton', (.42, .28, .11), patina=.3, soot=.3, edge=.002)
    so = Solid((-.27, -.18, -.02), (.27, .18, .48), .013)
    so.ell((0, 0, .165), (.205, .105, .185), 0)
    so.ell((0, .010, .300), (.185, .080, .120), .07)
    so.ell((-.120, -.020, .090), (.090, .085, .088), .05)
    so.ell((.115, -.015, .100), (.092, .085, .095), .05)
    so.cut((0, 0, .004), (0, 0, -1), .008)
    b = so.mesh('sac')
    push(b, lambda P, N: (.0070 * np.sin(P[:, 0] * 30 + P[:, 2] * 22) * np.clip((P[:, 2] - .08) / .2, 0, 1) + .0050 * NZ(P, 10, 5)).astype(np.float32))
    decimate(b, 1300)
    k.add(b, cu)
    # rabat : il part du dos, passe sur le haut et descend devant, en pointe
    spine = geo.smooth_path([(0, .070, .375), (0, .035, .428), (0, -.040, .420), (0, -.094, .345), (0, -.116, .250), (0, -.122, .165)], 12)
    u = np.linspace(-1, 1, 11)
    P = A([[(x * (.182 - .010 * q) * (1 - .30 * max(0, q - .75) / .25), y + .030 * x * x * (1 if q > .3 else .2), z - .016 * x * x + .045 * abs(x) * max(0, q - .7) / .3 + .004 * math.sin(x * 9 + q * 6)) for x in u] for q, (_, y, z) in zip(np.linspace(0, 1, 12), spine)])
    k.add(geo.outward(geo.grid('rabat', P, thick=.009)), fo, den=.9, keep=True)
    # la courroie du rabat, et le cachet qui la tient
    k.add(geo.sweep('courroie', geo.smooth_path([(0, -.100, .345), (0, -.128, .255), (0, -.134, .165), (.004, -.122, .085)], 10), .010, 6, (1.5, .4), up=(0, 1, 0)), cu)
    M = geo.M4(geo.R('X', 90), (0, -.138, .196))
    k.add(geo.xf(geo.lathe('cachet', [(.0005, -.004), (.034, -.003), (.040, .003), (.037, .009), (.027, .010), (.024, .006), (.0005, .006)], 18, wob=None), M), ci)
    k.add(geo.xf(geo.box('marque', (0, 0, .008), (.012, .003, .0025), .001, 1), M), ci)
    k.add(geo.xf(geo.box('marque', (0, 0, .008), (.003, .012, .0025), .001, 1), M), ci)
    # bandoulière : deux anneaux, et la sangle tombée devant
    for s in (-1, 1):
        a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
        k.add(geo.sweep('anneau', np.stack([s * .196 + np.cos(a) * .005, .020 + np.cos(a) * .018, .345 + np.sin(a) * .020], 1), .0042, 6, up=(1, 0, 0), closed=True), br)
    q = geo.smooth_path([(-.198, .020, .330), (-.245, -.020, .200), (-.262, -.110, .040), (-.190, -.210, .009), (-.020, -.235, .008), (.140, -.205, .009), (.232, -.110, .030), (.232, -.010, .190), (.200, .020, .330)], 34)
    k.add(geo.sweep('bandouliere', q, .013, 6, (1.4, .32), up=(0, 0, 1)), fo)
    # corde lovée, pendue au flanc
    for i, (r, x) in enumerate(((.062, .214), (.058, .226), (.064, .237))):
        a = np.linspace(0, 2 * math.pi, 20, endpoint=False) + i
        k.add(geo.sweep('corde', np.stack([x + .004 * np.sin(a * 2), .010 + np.cos(a) * r, .205 + np.sin(a) * r * 1.25], 1), .0072, 6, up=(1, 0, 0), closed=True), co)
    a = np.linspace(0, 2 * math.pi, 12, endpoint=False)
    k.add(geo.sweep('tour', np.stack([.226 + np.cos(a) * .024, .010 + np.sin(a) * .010, .280 + 0 * a], 1), .0072, 6, up=(0, 0, 1), closed=True), co)
    finish(k, quality=78)
