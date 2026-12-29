"""Le seau de la source : douelles et cercles de fer, pris dans une plaque de glace, l'eau gelée en dôme au ras du bord, une louche dressée dedans. 46 cm, anse vers -Y."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import hoop, plank

A = np.array


def wavy(P, a, n, b):
    """Bord irrégulier : la glace ne fait pas de cercle."""
    t = np.arctan2(P[..., 1], P[..., 0])
    P[..., :2] *= (1 + a * np.sin(t * n + .6) + b * np.sin(t * 7))[..., None]
    return P


def build():
    k = Kit('p_seau', 512, maxtri=4200)
    bo = mats.wood('douelle', (.155, .096, .052), wear=.7, soot=.2, mud=.2, edge=.004)
    fe = mats.iron('cercle', (.125, .118, .110), rust=.55, wear=1.0, soot=.3, edge=.003)
    gl = mats2.wax('glace', (.50, .66, .76), soot=.03)
    H, R0, R1, N = .36, .150, .182, 14
    for i in range(N):
        a = 2 * math.pi * i / N
        r = (R0 + R1) / 2
        w = math.pi * r / N * .985
        rot = geo.R('Z', math.degrees(a) + 90) @ geo.R('X', math.degrees(math.atan2(R1 - R0, H)))
        k.add(plank((math.cos(a) * r, math.sin(a) * r, H / 2 + .012), (w, .010, H / 2 + (.006 if i % 5 == 2 else 0)), 2, rot=rot, seed=i, bev=.003, wob=.0015, cuts=2), bo)
    for z, w in ((.075, .026), (.275, .026)):
        k.add(hoop(R0 + (R1 - R0) * z / H + .0115, z, w=w, t=.004, n=32), fe)
    # la glace : un dôme fendu, au ras du bord, et ce qui a débordé au pied
    k.add(geo.lathe('dome', [(.0005, H - .010), (.060, H - .014), (.120, H - .026), (.168, H - .046), (.160, H - .070)], 24, wob=lambda P: wavy(P, .02, 5, 0)), gl)
    k.add(geo.lathe('flaque', [(.0005, .030), (.17, .028), (.25, .020), (.31, .010), (.335, -.004)], 30, wob=lambda P: wavy(P, .10, 3, .05)), gl)
    for i, (a, L) in enumerate(((.4, .10), (1.0, .15), (1.5, .08), (3.6, .12), (4.1, .17), (5.2, .09))):
        r = R1 + .010
        k.add(geo.sweep('coulure', [(math.cos(a) * r, math.sin(a) * r, H - .004), (math.cos(a) * (r + .004), math.sin(a) * (r + .004), H - L * .5), (math.cos(a) * (r - .004), math.sin(a) * (r - .004), H - L)], [.013, .010, .002], 6), gl)
    # l'anse, retombée d'un côté, et ses deux oreilles
    b = np.linspace(0, math.pi, 16)
    k.add(geo.sweep('anse', np.stack([np.cos(b) * (R1 + .014), -np.sin(b) * .205, H - .030 - np.sin(b) * .045], 1), .0062, 7), fe)
    for s in (-1, 1):
        k.add(geo.box('oreille', (s * (R1 + .010), 0, H - .034), (.006, .020, .030), .003, 1), fe)
    # la louche, prise debout
    p, q = A([.050, .030, H - .03]), A([.105, .075, H + .27])
    k.add(geo.axisuv(geo.sweep('manche', np.linspace(p, q, 5), [.0085, .008, .008, .0085, .010], 7), p, q), bo)
    finish(k, quality=78)
