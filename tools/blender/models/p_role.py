"""Le rôle de garde de Brenna : une planche dressée contre un pieu, douze lattes à nom, trois manquent. 62 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_role', 512, maxtri=2600)
    bo = mats.wood('planche', (.150, .092, .050), wear=.7, soot=.35, mud=.4, plank=.0, edge=.003)
    la = mats.wood('latte', (.330, .230, .135), wear=.6, soot=.2, mud=.1, edge=.002)
    fe = mats.iron('clou', (.14, .135, .13), rust=.5, wear=.8)
    cu = mats.leather('lien', (.090, .050, .028), wear=.7, soot=.3, mud=.3, edge=.002)
    L = geo.R('X', -14)
    M = geo.M4(L, (0, 0, .0))
    # deux planches jointes, le haut taillé en pente
    for s, h in ((-1, .600), (1, .570)):
        k.add(geo.xf(geo.plate('planche', [(s * .002, .0), (s * .185, .0), (s * .185, h - .040), (s * .002, h)][::s], .022, .003, 1), M), bo)
    k.add(geo.xf(geo.box('traverse', (0, .022, .500), (.170, .010, .022), .003, 1), M), bo)
    k.add(geo.sweep('pieu', [(.01, .150, -.04), (.0, .140, .30), (-.004, .130, .640)], [.026, .024, .020], 8), bo)
    miss = {4, 7, 9}
    for i in range(12):
        x, z = -.092 + .184 * (i % 2), .080 + .072 * (i // 2)
        for q in (-1, 1):
            k.add([geo.xf(geo.rivet(A([x + q * .066, -.013, z]), (0, -1, 0), .0045), M)], fe, it=0)
        if i in miss:
            continue
        k.add(geo.xf(geo.box('latte', (x, -.0165, z), (.074, .0045, .022), .0015, 1), M @ geo.M4(geo.R('Y', (i * 37 % 5 - 2) * .9))), la)
        for j in range(4):   # entailles du nom
            k.add(geo.xf(geo.box('entaille', (x - .040 + j * .024, -.0212, z + (.003 if j % 2 else -.002)), (.0085 - .002 * (j % 3), .0006, .0045), 0, 1), M), fe)
    k.add(geo.sweep('lien', geo.smooth_path([(-.10, -.02 + .125, .560), (-.03, .165, .575), (.05, .165, .570), (.10, .105, .555)], 14), .005, 6), cu)
    finish(k, quality=76)
