"""Le tambour du chemin : un fût de bois cerclé, deux peaux tendues par une corde en zigzag, monté sur trois piquets plantés dans la neige ; deux battes passées dans la corde. 95 cm de haut, face vers -Y."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import hoop

A = np.array


def build():
    k = Kit('p_tambour', 512, maxtri=5200)
    bo = mats.wood('fut', (.165, .088, .042), wear=.8, soot=.35, edge=.004)
    pi = mats.wood('piquet', (.110, .078, .050), wear=.5, soot=.2, mud=.5, edge=.004)
    pe = mats.leather('peau', (.46, .37, .25), wear=.5, soot=.25, mud=.1, crack=.5, edge=.002)
    co = mats2.rope('corde', turns=30)
    fe = mats.iron('cercle', (.120, .112, .105), rust=.5, wear=1.0, soot=.35, edge=.003)
    R, H, Z = .245, .40, .50
    tilt = geo.M4(geo.R('X', 14), (0, 0, Z))
    put = lambda o: geo.xf(o, tilt)
    k.add(put(geo.lathe('fut', [(R - .010, .012), (R + .006, .10), (R + .012, H / 2), (R + .006, H - .10), (R - .010, H - .012)], 30)), bo)
    for z, d in ((H, 1), (0, -1)):
        k.add(put(geo.lathe('peau', [(.0005, z - d * .004), (.12, z - d * .003), (R - .012, z), (R + .010, z - d * .006), (R + .014, z - d * .040), (R + .002, z - d * .048)][::d], 30)), pe)
        k.add(put(hoop(R + .017, z - d * .030, w=.024, t=.006, n=30)), bo)
    k.add(put(hoop(R + .013, H / 2, w=.030, t=.004, n=30)), fe)
    # la corde de tension : seize brins, d'un cercle à l'autre
    n, r = 9, R + .022
    pts = []
    for i in range(n * 2 + 1):
        a = math.pi * i / n
        pts.append((math.cos(a) * r, math.sin(a) * r, .034 if i % 2 else H - .034))
    for a, b in zip(pts, pts[1:]):
        m = (A(a) + A(b)) / 2
        m[:2] *= (R + .026) / np.linalg.norm(m[:2])
        k.add(put(geo.sweep('brin', geo.smooth_path([a, m, b], 6), .0058, 5)), co)
    # trois piquets, liés sous le fût
    for i in range(3):
        a = math.radians(90 + 120 * i)
        u = A([math.cos(a), math.sin(a), 0])
        p, q = u * .42 + A([0, 0, -.04]), u * .262 + A([0, 0, Z + .26 + .06 * (i == 0)])
        k.add(geo.axisuv(geo.sweep('piquet', np.linspace(p, q, 5), [.021, .020, .019, .018, .013], 8), p, q), pi)
        c = p + (q - p) * .74
        t = np.linspace(0, 2 * math.pi, 12, endpoint=False)
        side = A([-u[1], u[0], 0])
        for j in range(3):
            k.add(geo.sweep('lien', [c + u * math.cos(b) * .027 + side * math.sin(b) * .027 + A([0, 0, j * .012]) for b in t], .0062, 5, up=(0, 0, 1), closed=True), co, it=0)
    # les deux battes, glissées dans la corde, têtes de cuir
    for s in (-1, 1):
        p, q = A([s * .10, -R - .040, .02]), A([s * .03, -R - .036, H + .07])
        k.add(put(geo.axisuv(geo.sweep('batte', np.linspace(p, q, 4), .0095, 7), p, q)), pi)
        k.add(put(geo.xf(geo.lathe('tete', [(.0005, .036), (.022, .028), (.030, 0), (.022, -.028), (.0005, -.036)], 12), geo.M4(np.eye(3), q))), pe)
    finish(k, quality=78)
