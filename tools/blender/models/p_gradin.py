"""Travée de gradins : trois degrés de planches sur fermes de rondins, garde-corps arrière, neige oubliée. 3,40 m de large, face vers -Y.
Degrés à .42, .84 et 1.26 m, profonds de .62 : à garder d'accord avec src/world/arena/plan.ts."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import plank
from lib.sdf import push

A = np.array
W, RISE, RUN, Y0 = 1.70, .42, .62, -.93


def beam(k, p, q, r, m, seed=0):
    p, q = A(p, float), A(q, float)
    t = np.linspace(0, 1, 5)[:, None]
    P = p + (q - p) * t + .006 * np.stack([np.sin(t[:, 0] * 5 + seed), np.cos(t[:, 0] * 4 + seed), 0 * t[:, 0]], 1)
    k.add(geo.axisuv(geo.sweep('rondin', P, r * (1 + .05 * np.sin(np.arange(5) * 2 + seed)), 8), p, q, r), m, den=.8)


def build():
    k = Kit('p_gradin', 1024)
    pl = mats.wood('planche', (.200, .135, .082), wear=1.0, soot=.40, mud=.15, edge=.006)
    ro = mats.wood('rondin', (.120, .076, .046), wear=.6, soot=.55, mud=.35, edge=.006)
    fe = mats.iron('fer', (.130, .121, .113), rust=.55, wear=1.0, soot=.5, edge=.004)
    ne = mats2.snow()
    for i in range(3):
        z, y = RISE * (i + 1), Y0 + RUN * i
        # deux planches de marche, une contremarche à claire-voie
        for j in range(2):
            c = (.012 * math.sin(i * 3 + j * 5), y + .155 + j * .308, z - .022)
            k.add(plank(c, (W - .015 * ((i + j) % 2), .148, .022), 0, geo.R('X', .5 * math.sin(i * 4 + j)), seed=i * 3 + j, bev=.007, wob=.007, cuts=9), pl, den=1.15)
        k.add(plank((0, y + .040, z - .200), (W - .03, .015, .105), 0, seed=20 + i, bev=.005, wob=.006, cuts=7), pl)
    # quatre fermes : poteaux sous chaque degré, sablière, écharpe
    for n, x in enumerate((-1.52, -.52, .52, 1.52)):
        for i in range(3):
            z, y = RISE * (i + 1), Y0 + RUN * i
            beam(k, (x, y + .11, 0), (x, y + .11, z - .10), .042, ro, n + i)
            k.add(plank((x, y + .32, z - .078), (.040, .275, .034), 1, seed=n * 5 + i, bev=.006, wob=.004, cuts=3), ro)
            for sx in (.25,):
                k.add(geo.rivet((x, y + sx, z - .001), (0, 0, 1), .011, .5, 6), fe)
        beam(k, (x, .86, 0), (x, .86, 2.18), .046, ro, n * 3)
        beam(k, (x + .055, Y0 + .16, .12), (x + .055, .86, 1.02), .030, ro, n * 7)
        k.add(geo.box('patin', (x, .0, .020), (.075, .92, .020), .006, 1), ro)
    for z in (1.72, 2.10):
        beam(k, (-W, .815, z), (W, .815, z + .012), .036, ro, z * 5)
    for x in (-1.52, 1.52):
        k.add(geo.xf(geo.lathe('collier', [(.050, -.02), (.056, -.017), (.056, .017), (.050, .02)], 10, cap=(False, False)), geo.M4(p=(x, .86, 1.94))), fe)
    # neige tassée dans les angles
    for x, y, z, a, b, h in ((-1.25, .70, 1.26, .42, .15, .075), (.95, .72, 1.26, .62, .13, .060), (1.42, .10, .84, .24, .13, .05), (-1.45, -.50, .42, .22, .12, .045), (.1, .73, 1.26, .20, .09, .035)):
        o = geo.lathe('neige', [(1, -.02), (.93, .30), (.70, .68), (.38, .92), (.01, 1.0)], 14, cap=(False, False))
        geo.xf(o, np.diag([a, b, h, 1.0]))
        push(o, lambda P, N: .020 * NZ(P + x, 9, 2))
        k.add(geo.xf(o, geo.M4(p=(x, y, z))), ne, den=.7)
    finish(k, quality=74)
