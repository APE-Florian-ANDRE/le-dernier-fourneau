"""Le jalon du col : une perche ferrée, une traverse où pendent quatre grelots de fer, un pan de drap rouge raidi par le gel. 2 m, face vers -Y."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def grelot(p, s):
    """Une clochette de tôle pliée et son battant."""
    o = [geo.lathe('grelot', [(.0005, 0), (.018, -.002), (.026, -.020), (.030, -.060), (.040, -.088), (.036, -.088), (.026, -.058), (.0005, -.012)], 12), geo.sweep('battant', [(0, 0, -.030), (.003, 0, -.104)], [.003, .008], 6)]
    b = np.linspace(0, 2 * math.pi, 10, endpoint=False)
    o.append(geo.sweep('anneau', np.stack([np.cos(b) * .014, 0 * b, .012 + np.sin(b) * .014], 1), .0034, 5, up=(0, 1, 0), closed=True))
    return [geo.xf(x, geo.M4(geo.R('Y', s * 6) * 1.25, p)) for x in o]


def build():
    k = Kit('p_jalon', 512, maxtri=4600)
    bo = mats.wood('perche', (.135, .092, .056), wear=.6, soot=.15, mud=.3, edge=.004)
    fe = mats.iron('fer', (.125, .118, .112), rust=.5, wear=1.0, soot=.25, edge=.003)
    dr = mats.cloth('drap', (.260, .042, .030), weave=300, soot=.2, mud=.25)
    co = mats2.rope('corde', turns=30)
    p, q = A([0, 0, -.05]), A([.018, 0, 1.98])
    k.add(geo.axisuv(geo.sweep('perche', geo.smooth_path([p, (.010, .006, .7), (-.006, 0, 1.3), q], 12), np.linspace(.030, .020, 12), 9), p, q), bo)
    k.add(geo.xf(geo.lathe('virole', [(.0215, 1.900), (.025, 1.905), (.025, 1.955), (.0205, 1.965)], 12), geo.M4(np.eye(3), (.0168, 0, 0))), fe)
    k.add(geo.xf(geo.lathe('pointe', [(.022, 0), (.017, .05), (.0005, .15)], 8), geo.M4(np.eye(3), (.018, 0, 1.955))), fe)
    # la traverse, ligaturée
    a, b = A([-.36, -.024, 1.645]), A([.36, -.022, 1.675])
    k.add(geo.axisuv(geo.sweep('traverse', np.linspace(a, b, 5), [.014, .016, .017, .016, .014], 8), a, b), bo)
    t = np.linspace(0, 2 * math.pi, 12, endpoint=False)
    for d in (-1, 1):
        for j in range(3):
            k.add(geo.sweep('ligature', [(.0 + math.cos(u) * .032 + d * (j - 1) * .006, -.010 + math.sin(u) * .036, 1.660 + d * math.cos(u) * .030 + (j - 1) * .010) for u in t], .0056, 5, closed=True), co, it=0)
    for x, L in ((-.31, .055), (-.17, .085), (.17, .070), (.31, .050)):
        z = 1.660 + x * .042
        k.add(geo.sweep('fil', [(x, -.024, z + .004), (x, -.026, z - L)], .0036, 5), co)
        k.add(grelot((x, -.026, z - L - .032), 1 if x > 0 else -1), fe)
    # le drap, noué sous la traverse, raide de givre, tiré par le vent
    g = np.zeros((14, 9, 3))
    for i, u in enumerate(np.linspace(0, 1, 14)):
        for j, v in enumerate(np.linspace(0, 1, 9)):
            w = .16 - .05 * u + .012 * math.sin(u * 23)
            g[i, j] = (.026 + u * .50, -.004 + .035 * math.sin(u * 7 + v * 1.4) * (.3 + u), 1.46 - v * w - u * .10 - .02 * math.sin(u * 5))
    k.add(geo.grid('drap', g, thick=.004), dr)
    k.add(geo.sweep('noeud', [(.0 + math.cos(u) * .034, math.sin(u) * .034, 1.40 + .01 * math.sin(u)) for u in t], .013, 6, closed=True), dr)
    finish(k, quality=78)
