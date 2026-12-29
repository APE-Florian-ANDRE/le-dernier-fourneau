"""Un linge dénoué dans la neige : il a servi à porter des pièces, ses plis en gardent la forme et deux y sont restées. 50 cm."""
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_chiffon', 512, maxtri=4200)
    li = mats.cloth('linge', (.175, .162, .145), weave=170, soot=.95, mud=.30, var=.6, folds=.8)
    co = mats.bronze('piece', (.42, .27, .10), patina=.25, wear=1.0, soot=.2, edge=.002)
    u, v = np.meshgrid(np.linspace(-1, 1, 44), np.linspace(-1, 1, 44))
    r, a = np.hypot(u, v), np.arctan2(v, u)
    # carré affaissé : des plis partent du centre, deux coins se relèvent
    pli = .5 + .5 * np.sin(a * 7 + 1.3 * r + .8 * np.sin(a * 3))
    pull = 1 - .16 * pli * np.clip(r, 0, 1)
    x, y = u * .25 * pull + .012 * np.sin(v * 5), v * .22 * pull + .014 * np.sin(u * 4 + 1)
    z = .012 + .034 * pli * np.clip(r, 0, 1) ** 1.4 * (1.25 - .55 * r) + .030 * np.exp(-(r / .30) ** 2) + .095 * np.clip((u + v) / 2 - .52, 0, 1) + .070 * np.clip((-u - v) / 2 - .60, 0, 1)
    k.add(geo.outward(geo.grid('linge', np.stack([x, y, z], -1), thick=.004)), li)
    for px, py, t in ((.075, -.020, 12), (.110, .030, -8)):
        k.add(geo.xf(geo.lathe('piece', [(.0005, 0), (.0150, 0), (.0160, .0012), (.0150, .0026), (.0005, .0026)], 16), geo.M4(geo.R('X', t), (px, py, .048))), co)
    finish(k, quality=78)
