"""Cheval de bois : jouet taillé au couteau, crinière de laine rouge, une patte arrière manque. 22 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


from lib.sdf import Solid, decimate


def build():
    k = Kit('p_cheval', 256, maxtri=2200)
    bo = mats.wood('bois', (.34, .205, .105), wear=.9, soot=.2, mud=.15, edge=.003)
    la = mats.cloth('laine', (.38, .055, .030), weave=160, soot=.15, mud=.1)
    no = mats.iron('clou', (.05, .045, .04), rust=.3)
    s = Solid((-.13, -.05, -.005), (.15, .05, .23), .0055)
    s.cone((-.060, 0, .108), (.055, 0, .112), .036, .034, 0)
    s.cone((.050, 0, .120), (.090, 0, .178), .028, .019, .02)
    s.cone((.086, 0, .182), (.128, 0, .158), .020, .013, .010)
    for y in (-.008, .008):
        s.cone((.080, y, .195), (.076, y * 1.5, .215), .007, .003, .004)
    for x, y in ((.050, -.022), (.058, .022), (-.058, -.022)):
        s.cone((x, y, .095), (x + .004, y * 1.15, .006), .0165, .0120, .012)
    s.cone((-.058, .022, .095), (-.058, .024, .074), .0165, .0150, .010)
    s.cut((0, 0, .002), (0, 0, -1), .002)
    b = s.mesh('cheval'); decimate(b, 1100); k.add(b, bo)
    for i in range(7):
        t = i / 6
        k.add(geo.sweep('meche', A([(.040 + .034 * t, .004, .150 + .052 * t), (.026 + .032 * t, .015, .146 + .050 * t), (.020 + .034 * t, .024, .122 + .052 * t)]), [.0065, .0060, .0030], 5), la)
    k.add(geo.sweep('queue', geo.smooth_path([(-.090, 0, .128), (-.116, .004, .110), (-.118, .008, .062)], 7), [.005, .007, .009, .009, .008, .006, .003], 6), la)
    for y in (-1, 1):
        k.add(geo.rivet((.100, y * .0172, .180), (0, y, 0), .0042, .5, 7), no)
    finish(k, quality=76)
