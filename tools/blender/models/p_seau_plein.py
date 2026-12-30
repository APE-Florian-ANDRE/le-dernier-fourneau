"""Le seau du puits, plein : douelles et cercles de fer, l'eau à deux doigts du bord, l'anse relevée avec sa poignée de bois. 60 cm, anse dans le plan XZ."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import hoop, plank

A = np.array


def build():
    k = Kit('p_seau_plein', 512, maxtri=3600)
    bo = mats.wood('douelle', (.155, .096, .052), wear=.7, soot=.15, mud=.15, edge=.004)
    fe = mats.iron('cercle', (.125, .118, .110), rust=.55, wear=1.0, soot=.3, edge=.003)
    ea = mats2.wax('eau', (.045, .075, .090), soot=.02)
    H, R0, R1, N = .36, .150, .182, 14
    for i in range(N):
        a = 2 * math.pi * i / N
        r = (R0 + R1) / 2
        w = math.pi * r / N * .985
        rot = geo.R('Z', math.degrees(a) + 90) @ geo.R('X', math.degrees(math.atan2(R1 - R0, H)))
        k.add(plank((math.cos(a) * r, math.sin(a) * r, H / 2 + .012), (w, .010, H / 2 + (.006 if i % 5 == 2 else 0)), 2, rot=rot, seed=i, bev=.003, wob=.0015, cuts=2), bo)
    for z, w in ((.075, .026), (.275, .026)):
        k.add(hoop(R0 + (R1 - R0) * z / H + .0115, z, w=w, t=.004, n=32), fe)
    # l'eau, un peu creusée au milieu, qui monte contre les douelles
    k.add(geo.lathe('eau', [(.0005, H - .040), (.070, H - .039), (.140, H - .037), (.170, H - .032), (.168, H - .060)], 28), ea)
    # l'anse relevée, ses deux oreilles, et la poignée tournée par la main
    b = np.linspace(0, math.pi, 20)
    k.add(geo.sweep('anse', np.stack([np.cos(b) * (R1 + .014), np.zeros(20), H - .030 + np.sin(b) * .245], 1), .0062, 7), fe)
    for s in (-1, 1):
        k.add(geo.box('oreille', (s * (R1 + .010), 0, H - .034), (.006, .020, .030), .003, 1), fe)
    p, q = A([-.052, 0, H + .213]), A([.052, 0, H + .213])
    k.add(geo.axisuv(geo.sweep('poignee', np.linspace(p, q, 5), [.013, .016, .0165, .016, .013], 9), p, q), bo)
    finish(k, quality=78)
