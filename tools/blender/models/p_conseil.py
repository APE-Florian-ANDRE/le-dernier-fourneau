"""La table du conseil : trois planches sur deux tréteaux, une jatte de bois clair près d'une écuelle et d'une cuillère, une jatte de fonte près d'une torche éteinte. 1,50 m de long, 84 cm au bord des jattes, devant vers -Y. Jattes en x = ∓0,40."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import hoop, nails, plank

A = np.array
TOP = .740


def bowl(name, r, h, t, wob=0.0):
    """Jatte creuse : dehors, bord, puis dedans."""
    out = [(.0005, 0), (r * .42, 0), (r * .46, .008), (r * .74, h * .36), (r * .94, h * .76), (r, h - .004), (r - t * .4, h), (r - t, h - .003)]
    ins = [(r * .94 - t, h * .74), (r * .70 - t * .8, h * .38), (r * .36, t + .010), (.0005, t + .006)]
    f = (lambda P: wavy(P, wob)) if wob else None
    return geo.lathe(name, out + ins, 32, wob=f)


def wavy(P, a):
    t = np.arctan2(P[..., 1], P[..., 0])
    P[..., :2] *= (1 + a * np.sin(t * 2 + .5) + a * .5 * np.sin(t * 5))[..., None]
    return P


def build():
    k = Kit('p_conseil', 1024, maxtri=5200)
    bo = mats.wood('planche', (.165, .102, .056), wear=.8, soot=.25, mud=.15, edge=.005)
    tr = mats.wood('treteau', (.120, .074, .042), wear=.6, soot=.35, mud=.45, edge=.005)
    cl = mats.wood('erable', (.420, .290, .165), wear=.7, soot=.05, edge=.003)
    fo = mats.iron('fonte', (.070, .068, .068), rust=.25, wear=.9, soot=.6, edge=.003)
    fe = mats.iron('clou', (.150, .142, .132), rust=.5, wear=1.0, soot=.3, edge=.002)
    li = mats2.linen('chiffon', (.250, .205, .140), soot=.9, blood=0, mud=.4)
    # le plateau : trois planches inégales
    for i, (y, L) in enumerate(((-.178, .750), (.000, .738), (.180, .746))):
        k.add(plank((.004 * (i - 1), y, TOP - .018), (L, .0865, .018), 0, seed=i * 3 + 1, bev=.005, wob=.004, cuts=7), bo)
        k.add([*nails([(s * .52, y + d, TOP + .001) for s in (-1, 1) for d in (-.045, .045)], (0, 0, 1), .0075)], fe)
    # deux tréteaux
    for s in (-1, 1):
        x = s * .520
        k.add(plank((x, 0, TOP - .064), (.036, .262, .030), 1, seed=s + 9, bev=.004, wob=.003), tr)
        for e in (-1, 1):
            for d in (-1, 1):
                rot = geo.R('X', e * 13) @ geo.R('Y', -d * 7)
                k.add(plank((x + d * .040, e * .218, .338), (.024, .026, .350), 2, rot=rot, seed=s * 5 + e * 2 + d, bev=.004, wob=.003), tr)
        k.add(plank((x, 0, .250), (.014, .285, .026), 1, seed=s + 21, bev=.003, wob=.003), tr)
    k.add(plank((0, 0, .262), (.560, .013, .024), 0, seed=33, bev=.003, wob=.003), tr)
    # la jatte claire, tournée dans l'érable
    M = geo.M4(None, (-.400, -.020, TOP))
    k.add(geo.xf(bowl('jatte', .165, .096, .013, .006), M), cl)
    # la jatte de fonte, et ses deux oreilles
    M = geo.M4(None, (.400, -.020, TOP))
    k.add(geo.xf(bowl('marmite', .162, .098, .010), M), fo)
    for s in (-1, 1):
        a = np.linspace(0, math.pi, 9)
        k.add(geo.sweep('oreille', np.stack([.400 + s * (.150 + np.sin(a) * .036), -.020 + np.cos(a) * .034, np.full(9, TOP + .078)], 1), .0072, 7), fo)
    # près de la claire : une écuelle renversée et une cuillère
    k.add(geo.xf(bowl('ecuelle', .068, .046, .008, .01), geo.M4(geo.R('X', 180), (-.640, .130, TOP + .047))), cl)
    p = A([[-.330, .205, TOP + .010], [-.430, .216, TOP + .011], [-.520, .205, TOP + .010]])
    k.add(geo.sweep('manche', p, [.0062, .0052, .0075], 7), cl)
    k.add(geo.xf(geo.lathe('cuilleron', [(.0005, 0), (.020, .003), (.027, .012), (.024, .013), (.0005, .006)], 14), geo.M4(None, (-.542, .203, TOP + .001))), cl)
    # près de la noire : une torche éteinte, sa tête de chiffon brûlé
    a, b = A([.180, .215, TOP + .020]), A([.560, .165, TOP + .030])
    k.add(geo.axisuv(geo.sweep('torche', np.linspace(a, b, 6), [.015, .016, .0155, .017, .018, .017], 9), a, b), tr)
    d = (b - a) / np.linalg.norm(b - a)
    t = np.linspace(0, 1, 8)
    k.add(geo.sweep('tete', b + d * (t[:, None] * .125 - .025), [.018, .030, .036, .034, .037, .033, .024, .006], 12), li)
    for z in (.015, .070):
        k.add(geo.sweep('lien', [b + d * z + A([0, math.cos(q), math.sin(q)]) * .036 for q in np.linspace(0, 2 * math.pi, 15)[:-1]], .0035, 5, closed=True), fe)
    finish(k, quality=80)
