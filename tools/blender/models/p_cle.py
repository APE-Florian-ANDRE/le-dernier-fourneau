"""Clé sans serrure : fer forgé, anneau trilobé, panneton à trois dents, étiquette de papier au bout d'une ficelle. 24 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_cle', 256, maxtri=1500)
    fe = mats.iron('fer', (.150, .138, .125), rust=.5, wear=.9, soot=.2, edge=.002)
    pa = mats.cloth('papier', (.62, .54, .38), weave=600, soot=.2, mud=.25)
    co = mats2.rope('ficelle', (.30, .21, .12))
    k.add(geo.sweep('tige', A([(-.045, 0, .014), (.02, 0, .014), (.125, 0, .014)]), [.0085, .0072, .0085], 9), fe)
    k.add(geo.xf(geo.lathe('bague', [(.0005, -.008), (.012, -.008), (.0145, 0), (.012, .008), (.0005, .008)], 12), geo.M4(geo.R('Y', 90), (-.038, 0, .014))), fe)
    a = np.linspace(0, 2 * math.pi, 13, endpoint=False)
    for x, y in ((-.094, 0), (-.066, .030), (-.066, -.030)):
        k.add(geo.sweep('anneau', np.stack([x + np.cos(a) * .0215, y + np.sin(a) * .0215, .012 + 0 * a], 1), .0052, 6, up=(0, 0, 1), closed=True), fe)
    for x, L in ((.086, .026), (.100, .034), (.114, .022)):
        k.add(geo.box('dent', (x, L * .5 + .004, .014), (.0050, L * .5, .0045), .001, 1), fe)
    k.add(geo.sweep('ficelle', geo.smooth_path([(-.108, .010, .016), (-.125, .040, .006), (-.100, .070, .005), (-.066, .078, .006)], 10), .0022, 4), co)
    P = A([[(-.070 + .072 * u, .062 + .040 * v, .005 + .005 * math.sin(u * 4 + v) + .004 * u) for v in np.linspace(0, 1, 5)] for u in np.linspace(0, 1, 7)])
    k.add(geo.outward(geo.grid('etiquette', P, thick=.0025)), pa, den=.9, keep=True)
    finish(k, quality=76)
