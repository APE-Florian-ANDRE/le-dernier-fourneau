"""Lanterne de guet : poteau de bois, potence de fer forgé, cage à quatre vitres et sa flamme. 2,3 m."""
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.bois import plank
from lib.nodes import G

A = np.array


def flame(name='flamme'):
    """Lueur unie, plus claire au cœur."""
    g = G(name)
    n = g.noise(14, 3)
    return g.finish((.30, .16, .05), .6, 0.0, n * .001, emit=g.mix((1.0, .36, .06), (1.0, .62, .20), n.step(.3, .7)), bevel=0)


def build():
    k = Kit('p_lanterne', 512, maxtri=2600)
    bo = mats.wood('poteau', (.155, .100, .060), wear=.7, soot=.3, mud=.6, edge=.006)
    fe = mats.iron('potence', (.115, .108, .102), rust=.5, wear=1.0, soot=.4, edge=.004)
    k.add(plank((0, 0, 1.12), (.052, .052, 1.12), 2, seed=5, bev=.011, wob=.010, cuts=7), bo)
    k.add(geo.box('chapeau', (0, 0, 2.25), (.070, .070, .018), .008, 1), bo)
    for z in (1.70, 2.12):
        k.add(geo.box('bride', (0, 0, z), (.060, .060, .018), .003, 1), fe)
    k.add(geo.sweep('potence', geo.smooth_path([(0, -.055, 2.12), (0, -.24, 2.14), (0, -.42, 2.10), (0, -.45, 2.04)], 12), .012, 7), fe)
    k.add(geo.sweep('jambe', geo.smooth_path([(0, -.055, 1.70), (0, -.13, 1.86), (0, -.27, 2.12)], 9), .010, 6), fe)
    C = (0, -.45, 1.80)
    k.add(geo.xf(geo.lathe('toit', [(.125, .150), (.118, .162), (.040, .225), (.020, .235), (.016, .255), (.0005, .260)], 4), geo.M4(geo.R('Z', 45), C)), fe)
    k.add(geo.box('fond', (0, -.45, 1.665), (.085, .085, .010), .003, 1), fe)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.add(geo.sweep('montant', [(sx * .074, -.45 + sy * .074, 1.665), (sx * .080, -.45 + sy * .080, 1.962)], .0075, 5), fe)
    k.add(geo.box('flamme', (0, -.45, 1.805), (.058, .058, .118), .02, 2), flame('lueur'), sharp=60)
    for z in (1.76, 1.88):
        for s in (-1, 1):
            k.add(geo.sweep('barreau', [(-.080, -.45 + s * .080, z), (.080, -.45 + s * .080, z)], .005, 5), fe)
            k.add(geo.sweep('barreau', [(s * .080, -.53, z), (s * .080, -.37, z)], .005, 5), fe)
    finish(k, quality=78)
