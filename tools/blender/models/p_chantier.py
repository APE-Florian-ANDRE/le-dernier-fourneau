"""Le bois de Brémond : des poutres équarries sur deux cales, des fers en botte, une corde lovée, une masse. 1,70 m de long."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_chantier', 1024, maxtri=5200)
    fresh = mats.wood('poutre', (.205, .128, .068), wear=.35, soot=.12, edge=.006)
    old = mats.wood('cale', (.120, .080, .050), wear=.6, soot=.35, mud=.4, edge=.005)
    fe = mats.iron('fers', rust=.45, wear=1.0, soot=.3, edge=.003)
    ro = mats2.rope('corde', (.30, .22, .125), turns=60, soot=.2, mud=.2)
    rg = np.random.default_rng(12)
    for x in (-.52, .50):
        k.add(geo.box('cale', (x, 0, .045), (.055, .36, .045), .010, 2), old)
    # trois poutres, puis deux, un peu de travers
    for i, (y, z, L) in enumerate(((-.23, .175, .84), (0, .172, .80), (.23, .176, .85), (-.12, .345, .78), (.115, .343, .81))):
        a = rg.uniform(-2.2, 2.2)
        c, d = A([rg.uniform(-.03, .03), y, z]), A([math.cos(math.radians(a)), math.sin(math.radians(a)), 0]) * L
        k.add(geo.axisuv(geo.box('poutre', tuple(c), (L, .098, .083), .012, 2, rot=geo.R('Z', a)), c - d, c + d), fresh)
    # les fers : une botte de barres serrée par deux liens
    for i in range(7):
        a = i / 6 * 2 * math.pi
        r = 0 if i == 6 else .030
        c = A([0, .06 + math.cos(a) * r, .462 + math.sin(a) * r])
        k.add(geo.sweep('fers', np.linspace(c + A([-.56 + rg.uniform(-.04, .04), 0, 0]), c + A([.50 + rg.uniform(-.04, .04), .01, 0]), 3), .0135, 7), fe)
    for x in (-.30, .26):
        P = [A([x, .06 + math.cos(t) * .050, .462 + math.sin(t) * .050]) for t in np.linspace(0, 2 * math.pi, 15)[:-1]]
        k.add(geo.sweep('corde', A(P), .009, 6, closed=True), ro)
    # la corde lovée au bout, à cheval sur les poutres
    T = np.linspace(0, 5 * 2 * math.pi, 100)
    P = np.stack([.50 + np.cos(T) * (.135 + .012 * np.sin(T * .37)), -.17 + np.sin(T) * (.105 + .010 * np.cos(T * .53)), .445 + T / T[-1] * .085], 1)
    k.add(geo.sweep('corde', P, .0135, 6), ro)
    # la masse, appuyée contre les poutres
    foot, top = A([-.46, -.47, .075]), A([-.30, -.335, .80])
    k.add(geo.axisuv(geo.sweep('manche', np.linspace(foot, top, 6), .018, 9), foot, top), old)
    k.add(geo.box('masse', tuple(foot), (.115, .058, .058), .010, 2, rot=geo.R('Z', -38)), fe)
    finish(k, quality=78)
