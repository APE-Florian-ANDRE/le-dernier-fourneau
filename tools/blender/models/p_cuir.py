"""Cuir tanné : une peau roulée serrée, une autre pliée dessous, deux sangles. 44 cm de long, axe X."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_cuir', 256, maxtri=3400)
    cu = mats.leather('peau', (.205, .110, .056), wear=.7, soot=.15, mud=.2, edge=.003)
    so = mats.leather('sangle', (.085, .046, .028), wear=.9, soot=.3, mud=.2, edge=.002)
    fe = mats.iron('boucle', (.150, .140, .130), rust=.4, wear=.9, soot=.2, edge=.002)
    # rouleau en spirale
    t = np.linspace(0, 2 * math.pi * 2.6, 32)
    r = .022 + .0040 * t
    xs = np.linspace(-.20, .20, 5)
    P = A([[(x + .007 * math.sin(a * 1.7 + x * 9), -math.cos(a) * q, .100 + math.sin(a) * q * .96) for a, q in zip(t, r)] for x in xs])
    k.add(geo.outward(geo.grid('rouleau', P, thick=.006)), cu, den=.9, keep=True)
    # peau pliée dessous
    u = np.linspace(-1, 1, 11)
    for i, z in enumerate((.010, .024)):
        G = A([[(x * (1.06 - .05 * i), v * (.135 - .010 * i), z + .004 * math.sin(v * 5 + x * 12) - .007 * abs(v) ** 3) for v in u] for x in np.linspace(-.215, .215, 9)])
        k.add(geo.outward(geo.grid('pli', G, thick=.007)), cu, den=.9, keep=True)
    a = np.linspace(0, 2 * math.pi, 22, endpoint=False)
    for x in (-.105, .110):
        Q = np.stack([x + 0 * a, np.cos(a) * .082, .098 + np.sin(a) * .080], 1)
        k.add(geo.sweep('sangle', Q, .0065, 5, up=(1, 0, 0), closed=True), so)
        k.add(geo.box('boucle', (x, -.080, .118), (.015, .006, .013), .002, 1), fe)
    finish(k, quality=76)
