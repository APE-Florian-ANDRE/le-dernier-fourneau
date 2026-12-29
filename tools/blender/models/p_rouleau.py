"""Rouleau gravé : bois clair creusé d'épis et de losanges, poignées tournées, farine dans les creux. 32 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_rouleau', 256, maxtri=4600)
    bo = mats.wood('bois', (.42, .27, .145), wear=.6, soot=.1, mud=.1, edge=.002)
    fa = mats.cloth('farine', (.72, .68, .58), weave=500, soot=.05, mud=.05)
    M = geo.M4(geo.R('Y', 90), (0, 0, .034))
    k.add(geo.xf(geo.lathe('coeur', [(.0005, -.094), (.029, -.094), (.029, .094), (.0005, .094)], 20), M), fa)
    for x in (-.090, -.030, .030, .090):
        k.add(geo.xf(geo.lathe('joue', [(.026, x - .006), (.034, x - .005), (.034, x + .005), (.026, x + .006)], 22, cap=(False, False)), M), bo)
    for j in range(3):
        for i in range(10):
            a = 2 * math.pi * i / 10
            for s in (-1, 1):
                R = geo.R('X', math.degrees(a)) @ geo.R('Z', s * 34)
                k.add(geo.xf(geo.box('grain', (0, 0, 0), (.0135, .0035, .0032), .001, 1), geo.M4(R, (-.060 + .060 * j + s * .0115, -math.sin(a) * .0300, .034 + math.cos(a) * .0300))), bo)
    for s in (-1, 1):
        k.add(geo.xf(geo.lathe('poignee', [(.0005, .092), (.010, .093), (.0085, .104), (.0135, .122), (.0140, .140), (.0100, .156), (.0005, .160)], 12), geo.M4(geo.R('Y', 90 * s), (0, 0, .034))), bo)
    finish(k, quality=76)
