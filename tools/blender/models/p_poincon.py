"""Poinçon de forge : trois poinçons d'acier dans un étui de cuir ouvert, l'un sorti, sa marque à l'envers. 20 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_poincon', 256, maxtri=1700)
    ac = mats.steel('acier', (.40, .385, .36), grime=.45, rust=.3)
    cu = mats.leather('etui', (.150, .078, .040), wear=.8, soot=.3, mud=.2, edge=.002)
    br = mats.bronze('bague', (.45, .29, .11), patina=.35, soot=.3, edge=.002)
    P = A([[(x, y, .004 + .004 * math.sin(x * 26) * abs(y) * 9 + .003 * math.cos(y * 30)) for y in np.linspace(-.062, .062, 8)] for x in np.linspace(-.100, .100, 11)])
    k.add(geo.outward(geo.grid('etui', P, thick=.005)), cu, den=.9, keep=True)
    k.add(geo.strap('passant', geo.smooth_path([(-.030, -.060, .010), (-.030, -.035, .028), (-.030, .000, .018), (-.030, .035, .028), (-.030, .060, .010)], 15), .022, .004, (0, 0, 1)), cu)
    def poincon(p, rz, L):
        M = geo.M4(geo.R('Z', rz) @ geo.R('Y', 90), p)
        k.add(geo.xf(geo.lathe('corps', [(.0005, -L), (.0125, -L), (.0145, -L + .006), (.0100, -L + .016), (.0100, L - .040), (.0070, L), (.0005, L)], 8), M), ac)
        k.add(geo.xf(geo.lathe('bague', [(.0100, -.006), (.0122, -.005), (.0122, .005), (.0100, .006)], 10, cap=(False, False)), M), br)
    poincon((-.004, -.035, .020), 2, .080)
    poincon((.004, .034, .020), -3, .072)
    poincon((.030, .000, .034), 24, .078)
    k.add(geo.box('marque', (.108, .0325, .034), (.0035, .0085, .0085), .001, 1), ac)
    finish(k, quality=76)
