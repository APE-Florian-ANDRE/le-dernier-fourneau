"""Cloche de portage : le petit bronze qu'un Sourd emmène sur le dos. Cerveau à anse de fer, battant, deux sangles de cuir. 0,52 m, face vers -Y."""
import math
import os
import sys
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from p_cloche import LIP, OUT, whole

K = .70                               # échelle de la cloche de relève


def ring(z):
    """Rayon de la robe à cette hauteur au-dessus du bord, à l'échelle."""
    zs, rs = [b for _, b in OUT], [a for a, _ in OUT]
    return float(np.interp(z / K, zs, rs)) * K


def build():
    k = Kit('p_clarine', 512, maxtri=4200)
    br = mats.bronze('bronze', (.60, .35, .13), patina=.22, wear=1.2, soot=.25, edge=.005)
    fe = mats.iron('fer', (.125, .116, .108), rust=.45, wear=1.1, soot=.4, edge=.003)
    cu = mats.leather('sangle', (.110, .058, .032), wear=.9, soot=.3, mud=.3, edge=.003)
    for o in whole():
        k.add(geo.xf(o, geo.M4(np.eye(3) * K, (0, 0, .012 - LIP * K))), br, sharp=35)
    top = .012 + .652 * K
    k.add(geo.sweep('anse', geo.smooth_path([(-.055, 0, top - .012), (-.058, 0, top + .030), (0, 0, top + .058), (.058, 0, top + .030), (.055, 0, top - .012)], 14), .011, 8), fe)
    # battant : tige pendue au cerveau, boule au ras du bord
    k.add(geo.sweep('tige', [(0, 0, top - .05), (.006, 0, .10)], .008, 6), fe)
    k.add(geo.lathe('boule', [(.0005, .030), (.022, .036), (.034, .058), (.028, .084), (.010, .100), (.0005, .102)], 14), fe)
    # deux sangles à plat sur la robe, du bord au cerveau, et une ceinture
    for an in (-.62, .62):
        for s in (-1, 1):
            p = [(math.sin(an) * (ring(z) + .007), s * math.cos(an) * (ring(z) + .007), .012 + z) for z in np.linspace(.075, .640 * K, 12)]
            k.add(geo.sweep('sangle', p, .0105, 6, power=4), cu)
    z = .29 * K
    a = np.linspace(0, 2 * math.pi, 30, endpoint=False)
    k.add(geo.sweep('ceinture', np.stack([np.cos(a) * (ring(z) + .008), np.sin(a) * (ring(z) + .008), .012 + z + 0 * a], 1), .012, 6, closed=True), cu)
    k.add(geo.box('boucle', (0, -(ring(z) + .020), .012 + z), (.022, .006, .020), .002, 1), fe)
    finish(k, quality=76)
