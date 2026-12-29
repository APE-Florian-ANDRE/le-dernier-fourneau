"""Flaque de fonte versée : nappe bombée à lobes, croûte noire fendue sur le métal encore blanc. Rayon 1 m ; le bord plonge sous le sol."""
import math
import numpy as np
from lib import geo, mats, sourd
from lib.bake import Kit, finish
from lib.body import NZ
from lib.sdf import Solid, decimate, push

A = np.array


def build():
    k = Kit('p_coulee', 1024, maxtri=5200)
    em = sourd.lueur(scale=.30)
    cr = mats.iron('croute', (.050, .044, .041), rust=.45, wear=.4, soot=1.0, edge=.006)
    lob = lambda a: .86 + .07 * math.sin(3 * a + .6) + .05 * math.sin(5 * a + 2.1) + .02 * math.sin(11 * a)
    rows = []
    for t in np.linspace(0, 1, 15):
        r, z = t * 1.0, .052 * (1 - t ** 3.2) - .085 * max(0, (t - .86) / .14) ** 1.6
        rows.append([(math.cos(a) * lob(a) * max(r, .001) * 1.02, math.sin(a) * lob(a) * max(r, .001) * 1.02, z) for a in np.linspace(0, 2 * math.pi, 57)])
    ob = geo.outward(geo.grid('nappe', A(rows)))
    push(ob, lambda P, N: .012 * NZ(P, 6, 3) * (P[:, 2] > .0))
    k.add(ob, em, den=1.3, keep=True, sharp=60)
    # plaques de croûte qui flottent et se chevauchent, plus serrées au bord
    rg = np.random.default_rng(11)
    for i in range(17):
        a, t = rg.uniform(0, 6.28), rg.uniform(.30, .92) ** .7
        s = rg.uniform(.06, .15)
        so = Solid((-.26, -.26, -.03), (.26, .26, .03), .011)
        so.box((0, 0, 0), (s, s * rg.uniform(.5, .95), .007), .007, .004)
        pl = so.mesh('plaque'); push(pl, lambda P, N, q=i: .020 * NZ(P + q * 3.1, 9, 2)); decimate(pl, 56)
        k.add(geo.xf(pl, geo.M4(geo.R('Z', math.degrees(a) + rg.uniform(-30, 30)) @ geo.R('X', rg.uniform(-4, 4)), (math.cos(a) * lob(a) * t, math.sin(a) * lob(a) * t, .058 * (1 - t ** 4) + .001))), cr)
    finish(k)
