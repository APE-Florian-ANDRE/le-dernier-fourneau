"""Le fer à la marque d'Oric : une tête de pioche de Sourd, fichée dans la neige, un poinçon rond au flanc. 34 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_fer', 256, maxtri=1500)
    fe = mats.iron('fer', (.13, .125, .12), rust=.55, wear=1.0, soot=.4, edge=.004)
    ma = mats.steel('marque', (.46, .43, .38), grime=.2, rust=.05)
    bo = mats.wood('manche', (.140, .085, .045), wear=.7, soot=.6, edge=.003)
    t = np.linspace(0, 1, 18)
    a = np.radians(-62 + 124 * t)
    p = np.stack([np.sin(a) * .300, 0 * a, .010 + np.cos(a) * .300 - .040], 1)
    r = np.interp(t, [0, .12, .42, .58, .90, 1], [.003, .015, .027, .027, .014, .009])
    T = geo.M4(geo.R('Y', 34), (0, 0, .015))
    k.add(geo.xf(geo.sweep('tete', p, r, 8, (1.0, .8), up=(0, 1, 0)), T), fe)
    k.add(geo.xf(geo.box('oeil', (0, 0, .270), (.036, .031, .036), .006, 2), T), fe)
    k.add(geo.xf(geo.sweep('manche', [(0, 0, .225), (.003, 0, .290), (.0, 0, .345)], [.019, .018, .013], 8), T), bo)
    F = T @ geo.M4(geo.R('X', 90), (0, -.0312, .270))
    k.add(geo.xf(geo.lathe('cercle', [(.0165, 0), (.0215, 0), (.0215, .0028), (.0165, .0028)], 20, cap=(False, False)), F), ma)
    for x, y, w, h in ((0, .0045, .0105, .0032), (0, -.0045, .0030, .0080)):   # le marteau du poinçon
        k.add(geo.xf(geo.box('signe', (x, y, .0014), (w, h, .0014), .0004, 1), F), ma)
    finish(k, quality=76)
