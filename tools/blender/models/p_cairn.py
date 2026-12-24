"""Cairn des masques : pierres sèches empilées, une niche où brûle une petite lampe à huile. 0,95 m."""
import math
import numpy as np
from lib import geo, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.sdf import Solid, decimate, push
from models.p_aieule import stone
from models.p_lanterne import flame

A = np.array


def rock(seed, r):
    so = Solid(tuple(-A(r) * 1.35), tuple(A(r) * 1.35), max(r) / 13)
    so.box((0, 0, 0), tuple(A(r) * .80), min(r) * .45, 0)
    o = so.mesh('pierre')
    push(o, lambda P, N: min(r) * .42 * NZ(P / max(r) + seed * 3.7, 1.1, 2) + min(r) * .07 * NZ(P / max(r) + seed, 6, 2))
    return decimate(o, 200)


def build():
    k = Kit('p_cairn', 1024, maxtri=6200)
    st = stone()
    rg = np.random.default_rng(11)
    n = 0
    for j, (R, z, m, s) in enumerate(((.46, .10, 9, .150), (.37, .30, 7, .140), (.27, .48, 6, .125), (.15, .64, 3, .115))):
        for i in range(m):
            a = i / m * 2 * math.pi + j * .37 - math.pi / 2 + math.pi / m * (j % 2)
            d = abs((a + math.pi / 2 + math.pi) % (2 * math.pi) - math.pi)
            if j == 1 and d < .42:
                continue                     # la niche, face à l'avant
            q = rg.uniform(.85, 1.15, 3) * A([s * 1.15, s, s * .72])
            k.add(geo.xf(rock(n, q), geo.M4(geo.R('Z', math.degrees(a) + 90 + rg.uniform(-14, 14)) @ geo.R('X', rg.uniform(-9, 9)), (math.cos(a) * R, math.sin(a) * R, z + rg.uniform(-.015, .015)))), st)
            n += 1
    for x, z, q in ((.0, .22, (.24, .24, .16)), (.03, .80, (.155, .13, .085)), (-.01, .915, (.085, .075, .055))):
        k.add(geo.xf(rock(n + 5, A(q)), geo.M4(geo.R('Z', n * 31), (x, .03, z))), st)
        n += 1
    k.add(geo.xf(geo.lathe('lampe', [(.0005, 0), (.040, .002), (.052, .018), (.046, .034), (.038, .030), (.0005, .020)], 16), geo.M4(p=(0, -.40, .185))), mats2.wax('terre', (.34, .15, .075), soot=.4))
    k.add(geo.xf(geo.lathe('flamme', [(.0005, 0), (.013, .012), (.015, .028), (.008, .052), (.0005, .078)], 9), geo.M4(p=(0, -.40, .208))), flame())
    finish(k, quality=76)
