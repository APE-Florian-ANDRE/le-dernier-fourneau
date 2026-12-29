"""La fournée d'Odile : une maie sur tréteaux, linge rabattu, miches empilées. 1,3 m de long, façade vers -Y Blender."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.bois import nails, plank
from lib.sdf import push
from models.p_etal import loaf
from models.p_miche import crust

A = np.array
L, Z = .62, .62


def build():
    k = Kit('p_fournee', 512, maxtri=5200)
    bo = mats.wood('maie', (.205, .135, .080), wear=.8, soot=.2, mud=.1, edge=.005)
    pi = mats.wood('treteau', (.155, .098, .056), wear=.7, soot=.25, mud=.6, edge=.006)
    fe = mats.iron('clou', (.125, .116, .108), rust=.6, wear=.8, soot=.3, edge=.004)
    li = mats.cloth('linge', (.400, .375, .325), weave=150, soot=.10, mud=.0, var=.5)
    # tréteaux en X et traverse
    for i, sx in enumerate((-1, 1)):
        for j, s in enumerate((-1, 1)):
            k.add(plank((sx * .44, 0, Z / 2 - .005), (.022, .030, .345), 2, geo.R('X', s * 27), seed=4 * i + j, bev=.006), pi)
    k.add(plank((0, 0, .305), (.46, .018, .024), 0, seed=9, bev=.005), pi)
    # caisse évasée
    k.add(plank((0, 0, Z), (L, .185, .014), 0, seed=11, wob=.004, cuts=4), bo)
    for s in (-1, 1):
        k.add(plank((0, s * .225, Z + .105), (L + .03, .013, .115), 0, geo.R('X', -s * 20), seed=13 + s, wob=.004, cuts=4), bo)
        k.add(plank((s * L, 0, Z + .100), (.013, .215, .108), 1, seed=17 + s), bo)
        k.add(nails([(s * (L + .016), y, Z + z) for y in (-.15, .15) for z in (.04, .15)], (s, 0, 0), .008), fe)
    # linge : garnit le fond et retombe devant
    x = np.linspace(-.50, .34, 22)
    rows = []
    for y, z in ((.17, .10), (.05, .085), (-.10, .095), (-.20, .175), (-.262, .238), (-.300, .200), (-.300, .110), (-.292, .010)):
        w = max(0, (.238 - z)) * (1 if y < -.27 else .2)
        rows.append(np.stack([x + .02 * np.sin(z * 14), y - .035 * np.abs(np.sin(x * 11 + 1)) * w * 3 - .004, Z + z + .010 * np.sin(x * 15 + y * 9)], 1))
    k.add(geo.outward(geo.grid('linge', A(rows), thick=.006)), li, den=.9, keep=True)
    pa = crust()
    for i, (px, py, pz, a, r) in enumerate(((-.42, .03, .105, 84, 0), (-.23, .02, .105, 97, 0), (-.04, .04, .105, 82, 0), (.15, .02, .105, 95, 0), (.34, .03, .085, 88, 0), (-.33, .02, .195, 12, 5), (-.05, .03, .197, -9, -4), (.21, .02, .190, 20, 3))):
        o = loaf(i, .135, .074)
        k.add(geo.xf(o, geo.M4(geo.R('Z', a) @ geo.R('X', r), (px, py, Z + pz))), pa)
    finish(k)
