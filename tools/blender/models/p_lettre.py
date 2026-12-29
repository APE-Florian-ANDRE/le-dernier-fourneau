"""La lettre cachetée, posée sur la pierre plate qui cache le reste : papier plié, coin corné, cire brune frappée. 34 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_lettre', 256, maxtri=1500)
    T = geo.M4(geo.R('Z', 14) @ geo.R('X', 3), (.012, -.008, .058))
    keep = k.add

    def pose(obs, *a, **o):   # la lettre repose sur la pierre, un peu de travers
        keep([geo.xf(ob, T) for ob in (obs if isinstance(obs, list) else [obs])], *a, **o)
    pr = mats.iron('pierre', (.165, .165, .172), rust=.0, wear=.3, soot=.2, pits=1.4)
    keep(geo.warp(geo.subdiv(geo.box('pierre', (0, 0, .028), (.170, .125, .034), .020, 2, taper=.90), 1), lambda c: c * A([1, 1, 1]) + np.stack([.010 * np.sin(c[:, 1] * 31), .011 * np.sin(c[:, 0] * 27 + 1), .004 * np.sin(c[:, 0] * 23) * np.cos(c[:, 1] * 29)], 1)), pr)
    pa = mats.cloth('papier', (.560, .490, .360), weave=900, soot=.12, mud=.18, folds=.4)
    ci = mats2.wax('cire', (.170, .034, .022), soot=.1)
    fi = mats.cloth('fil', (.110, .095, .080), weave=500, soot=.2)
    P = A([[(x, y, .010 + .003 * math.sin(x * 40) * math.cos(y * 30) + .020 * max(0, x / .085 + y / .055 - 1.45)) for y in np.linspace(-.055, .055, 10)] for x in np.linspace(-.085, .085, 14)])
    pose(geo.outward(geo.grid('dos', P, thick=.0050)), pa, keep=True)
    for s in (-1, 1):
        pose(geo.xf(geo.plate('rabat', [(-.083, s * .053), (.083, s * .053), (.0, s * -.004)][::-s], .0016), geo.M4(geo.R('X', -90 + s * 1.6), (0, 0, .0160))), pa)
    pose(geo.sweep('fil', [(-.084, 0, .0160), (-.030, 0, .0188), (.030, 0, .0188), (.084, 0, .0160)], .0016, 5), fi)
    pose(geo.xf(geo.lathe('cire', [(.0005, 0), (.0190, 0), (.0205, .0022), (.0180, .0048), (.0130, .0040), (.0120, .0030), (.0005, .0030)], 18, wob=None), geo.M4(None, (.002, -.001, .0182))), ci)
    pose([geo.box('frappe', (.002 + x, -.001 + y, .0218), (w, h, .0010), .0003, 1) for x, y, w, h in ((0, 0, .0016, .0085), (0, .004, .0060, .0014))], ci, it=0)
    finish(k, quality=78)
