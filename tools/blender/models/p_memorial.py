"""Poteau des masques sans nom : deux montants, trois masques de fonte tous différents, jetons de descente au bout de cordelettes, une croûte de pain au pied. 2,1 m."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import nails, plank
from lib.sdf import Solid, decimate, push
from models.p_etal import loaf
from models.p_miche import crust

A = np.array


def mask(i):
    """Masque plein : large et fendu, long en soc, ou rond à grille."""
    so = Solid((-.17, -.13, -.22), (.17, .08, .22), .0078)
    w, h = ((.120, .150), (.092, .190), (.128, .128))[i]
    so.ell((0, 0, 0), (w, .085, h), 0)
    if i == 1:
        so.cone((0, -.050, -.02), (0, -.070, -.19), .050, .012, .03)
    so.cone((0, -.086, .05), (0, -.098, -.05), .013, .020, .015)
    so.box((0, -.062, .072), (w * .74, .026, .016), .010, .02)
    so.ell((0, .070, 0), (w * .98, .095, h * .98), .004, op='sub')
    for s in (-1, 1):
        so.box((s * w * .42, -.07, .028), (w * .24, .07, .0105 if i != 2 else .020), .005, .003, geo.R('Y', s * (-9 if i == 0 else 7)), op='sub')
    for q in range(4 if i == 2 else 3):
        so.box(((q - (1.5 if i == 2 else 1)) * .030, -.06, -.085), (.0062, .08, .028), .003, .002, op='sub')
    o = so.mesh('masque')
    push(o, lambda P, N: .0016 * NZ(P, 20, 3))
    return decimate(o, 1050)


def build():
    k = Kit('p_memorial', 1024, maxtri=7600)
    bo = mats.wood('poteau', (.150, .098, .060), wear=.7, soot=.3, mud=.5, edge=.006)
    fo = mats.iron('masque', (.110, .104, .100), rust=.62, wear=1.2, soot=.5, edge=.005)
    fe = mats.iron('clou', (.125, .116, .108), rust=.6, wear=.8, soot=.3, edge=.004)
    br = mats.bronze('jeton', (.42, .27, .12), patina=.45, soot=.3, edge=.002)
    co = mats2.rope('corde', (.25, .19, .11), turns=60)
    for s in (-1, 1):
        k.add(plank((s * .66, 0, 1.04), (.055, .055, 1.04), 2, geo.R('Y', s * 1.6), seed=3 + s, bev=.010, wob=.008), bo)
    for z, w, i in ((1.98, .86, 7), (1.52, .70, 8), (.62, .66, 9)):
        k.add(plank((0, .012, z), (w, .034, .060), 0, geo.R('Y', (.8, -1.2, .5)[i - 7]), seed=i, bev=.007, wob=.008), bo)
        k.add(nails([(sx * .66 + d, -.050, z + d) for sx in (-1, 1) for d in (-.025, .025)], (0, -1, 0), .010), fe)
    for i, (x, z, a) in enumerate(((-.40, 1.56, -5), (.02, 1.60, 3), (.41, 1.55, 6))):
        k.add(geo.xf(mask(i), geo.M4(geo.R('Y', a) @ geo.R('X', -4), (x, -.080, z))), fo, den=1.4, keep=True, sharp=50)
        k.add(geo.rivet((x, -.050, z + .16 + .03 * (i == 1)), (0, -1, 0), .014, k=7), fe)
    # jetons : un trou, une cordelette, jamais la même longueur
    for i in range(9):
        x, L = -.52 + i * .13, .15 + .07 * ((i * 5) % 4)
        y = -.052
        k.add(geo.sweep('cordelette', [(x, y, 1.50), (x + .006, y - .010, 1.50 - L * .5), (x, y - .006, 1.50 - L)] if abs(abs(x) - .40) > .2 and abs(x) > .2 else [(x, y, .66), (x + .004, y - .008, .66 - L * .5), (x, y - .006, .66 - L)], .0042, 5), co)
        z = (1.50 if abs(abs(x) - .40) > .2 and abs(x) > .2 else .66) - L - .034
        k.add(geo.xf(geo.lathe('jeton', [(.0005, -.004), (.031, -.004), (.034, -.002), (.034, .002), (.031, .004), (.0005, .004)], 14), geo.M4(geo.R('Z', (i * 47) % 50 - 25) @ geo.R('X', 90), (x, y - .006, z))), br, den=1.3)
    k.add(geo.xf(loaf(3, .10, .058), geo.M4(geo.R('Z', 30), (.20, -.20, .004))), crust())
    finish(k, quality=78)
