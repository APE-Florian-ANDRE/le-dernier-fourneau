"""Le ruban bleu de Tobin : quatre nœuds serrés autour d'un mât de 15 cm, deux longs pans pris dans le vent. 1,5 m."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish

A = np.array


def tail(x0, L, seed, z0=1.36):
    """Pan de ruban : il part du nœud et flotte vers +X en retombant."""
    t = np.linspace(0, 1, 26)
    c = np.stack([x0 + L * .62 * t ** .9, -.095 - .05 * np.sin(t * 7 + seed) * t, z0 - L * .80 * t ** 1.25 + .05 * np.sin(t * 9 + seed) * t], 1)
    P = []
    for i, q in enumerate(t):
        w = .052 * (1 - .15 * q)
        tw = .9 * math.sin(q * 5 + seed) * q
        d = A([.55 * math.cos(tw), math.sin(tw), .83 * math.cos(tw)]) * w
        notch = .05 if i == 25 else 0
        P.append([c[i] - d, c[i] - d * .35 + A([-notch, 0, notch * .8]), c[i] + d * .35 + A([-notch, 0, notch * .8]), c[i] + d])
    return geo.outward(geo.grid('pan', A(P), thick=.005))


def build():
    k = Kit('p_ruban', 512, maxtri=2600)
    bl = mats.cloth('ruban', (.030, .120, .420), weave=260, soot=.04, mud=.0, var=.35, rough=.70)
    a = np.linspace(0, 2 * math.pi, 22, endpoint=False)
    for i in range(4):
        z = 1.30 + i * .052
        rows = [np.stack([np.cos(a) * r, np.sin(a) * r, z + dz + .012 * np.sin(a + i)], 1) for r, dz in ((.090, -.030), (.097, -.012), (.097, .012), (.090, .030))]
        k.add(geo.outward(geo.grid('tour', A(rows), True, thick=.004)), bl)
    for i in range(4):
        k.add(geo.xf(geo.box('noeud', (0, 0, 0), (.028, .020, .024), .010, 2), geo.M4(geo.R('Y', 25 * i - 40), (.012 * (i % 2), -.108, 1.30 + i * .052))), bl)
    for s in (-1, 1):                    # les deux boucles
        t = np.linspace(0, 1, 15)
        c = np.stack([s * .17 * np.sin(t * math.pi), -.115 - .035 * np.sin(t * math.pi * 2), 1.40 + .085 * np.sin(t * 2 * math.pi) + .02 * np.sin(t * math.pi)], 1)
        k.add(geo.outward(geo.grid('boucle', A([[p + A([0, -.030, 0]), p + A([0, .030, 0])] for p in c]), thick=.005)), bl)
    k.add([tail(.02, 1.55, .4), tail(-.01, 1.25, 2.3, 1.33)], bl, keep=True, sharp=70)
    finish(k, quality=80)
