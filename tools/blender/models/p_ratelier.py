"""Râtelier d'armes près du mannequin : deux épées, un marteau, une hache, un écu, un casque et un drap rouge. 1,45 m de large, 1,70 m de haut, face vers -Y."""
import math
import numpy as np
from lib import geo, mats, mats3
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import band, plank
from lib.sdf import push

A = np.array


def build():
    k = Kit('p_ratelier', 1024, maxtri=9000)
    bo = mats.wood('chene', (.175, .105, .055), wear=.8, soot=.35, mud=.25, edge=.005)
    ma = mats.wood('manche', (.215, .135, .070), wear=.9, soot=.2, edge=.003)
    ac = mats.steel('acier', (.50, .49, .47), grime=.35, rust=.12, rough=.30, edge=.002)
    fe = mats.iron('fer', (.13, .122, .115), rust=.4, wear=1.2, soot=.4, edge=.003)
    la = mats.bronze('laiton', (.42, .26, .11), patina=.3, soot=.3, edge=.002)
    cu = mats.leather('cuir', (.090, .048, .025), wear=.8, soot=.3, mud=0, edge=.003)
    dr = mats.cloth('drap', (.260, .045, .026), weave=170, soot=.2, mud=.1, folds=.5)
    ec = mats.wood('ecu', (.300, .185, .060), wear=.9, soot=.3, plank=.075, edge=.005)
    # bâti incliné vers l'arrière
    lean = geo.M4(geo.R('X', -9), (0, -.06, 0))
    put = lambda o, m, **w: k.add([geo.xf(q, lean) for q in o] if isinstance(o, list) else geo.xf(o, lean), m, **w)
    for s in (-1, 1):
        put(plank((s * .66, 0, .755), (.036, .034, .705), 2, seed=3 + s, bev=.008, wob=.004, cuts=6), bo)
        k.add(plank((s * .66, .05, .030), (.045, .31, .030), 1, seed=7 + s, bev=.008), bo)
        p, q = A([s * .66, .32, .05]), A([s * .66, .135, 1.02])
        k.add(geo.axisuv(geo.sweep('etai', np.linspace(p, q, 4), .024, 8, power=5), p, q), bo)
        put(geo.rivet((s * .66, -.036, 1.13), (0, -1, 0), .013, k=8), fe)
        put(geo.rivet((s * .66, -.036, .36), (0, -1, 0), .013, k=8), fe)
    put(plank((0, -.012, 1.13), (.75, .026, .045), 0, seed=11, bev=.007, wob=.004, cuts=8), bo)
    put(plank((0, -.012, .36), (.75, .026, .045), 0, seed=12, bev=.007, wob=.004, cuts=8), bo)
    put(plank((0, -.075, .305), (.74, .085, .016), 0, seed=13, bev=.005, wob=.003, cuts=6), bo)
    put(plank((0, -.150, .335), (.74, .010, .024), 0, seed=14, bev=.004, wob=.002, cuts=6), bo)
    put(plank((0, .005, 1.475), (.72, .050, .016), 0, seed=15, bev=.005, wob=.003, cuts=6), bo)
    # drap rouge jeté sur la planche haute
    u = np.linspace(-1, 1, 21)
    P = []
    for t, (y, z) in zip(np.linspace(0, 1, 12), geo.smooth_path([(.062, 1.30, 0), (.062, 1.44, 0), (.055, 1.496, 0), (0, 1.500, 0), (-.052, 1.497, 0), (-.066, 1.44, 0), (-.070, 1.32, 0), (-.074, 1.20, 0)], 12)[:, :2]):
        f = np.clip(abs(t - .38) * 1.9 - .2, 0, 1)
        P.append(np.stack([-.40 + u * .17 * (1 + .04 * f), y + np.sign(y) * f * .014 * (1 + np.sin(u * 8 + t)), z - f * .02 * np.sin(u * 3)], 1))
    put(geo.outward(geo.grid('drap', A(P), False, .005)), dr, keep=True, den=1.1)
    # crochets
    hook = lambda x, z: put([geo.sweep('crochet', geo.smooth_path([(x + s * .030, -.034, z), (x + s * .030, -.085, z - .004), (x + s * .030, -.115, z + .008), (x + s * .030, -.118, z + .034)], 8), .0065, 6) for s in (-1, 1)], fe)
    # deux épées pointe en bas, garde posée sur les crochets
    for x, L, sd in ((-.53, .70, 1), (-.27, .64, 2)):
        zg = 1.150
        hook(x, zg - .012)
        W = [(0, .026), (.55, .022), (.86, .017), (1, .002)]
        sec = [np.stack([x + A([w, 0, -w, 0]), -.092 + A([0, .0048, 0, -.0048]) * (1 if w > .01 else .2), np.full(4, zg - t * L)], 1) for t, w in W]
        put(geo.outward(geo.grid('lame', A(sec), True, cap=(True, True))), ac, sharp=20, den=1.3)
        put(geo.sweep('garde', geo.smooth_path([(x - .105, -.092, zg - .012), (x - .05, -.092, zg + .006), (x, -.092, zg + .010), (x + .05, -.092, zg + .006), (x + .105, -.092, zg - .012)], 9), .0115, 8, (1, 1.2)), la if sd == 1 else fe)
        put(geo.sweep('fusee', [(x, -.092, zg + .014), (x, -.092, zg + .07), (x, -.092, zg + .130)], [.0135, .0150, .0125], 9), cu)
        put(geo.xf(geo.lathe('pommeau', [(.012, 0), (.026, .010), (.029, .026), (.020, .042), (.001, .048)], 12, cap=(False, False)), geo.M4(p=(x, -.092, zg + .126))), la if sd == 1 else fe)
    # marteau et hache : fers en haut, manches calés dans l'auge
    for x, kind in ((.30, 'marteau'), (.56, 'hache')):
        hook(x, 1.020)
        z = np.linspace(.325, 1.27, 8)
        put(geo.axisuv(geo.sweep('manche', np.stack([x + .004 * np.sin(z * 6), -.082 + 0 * z, z], 1), .0165, 9), (x, 0, 0), (x, 0, 1), .017), ma)
        put(geo.lathe('virole', [(.0195, .326), (.021, .33), (.021, .37), (.0195, .374)], 10), fe) and None
        geo.xf(k.obs[-1], np.array(lean) @ geo.M4(p=(x, -.082, 0)) @ np.linalg.inv(np.array(lean)))
        if kind == 'marteau':
            put(geo.box('tete', (x, -.082, 1.215), (.078, .036, .036), .007, 2), fe)
            for s in (-1, 1):
                put(geo.box('table', (x + s * .088, -.082, 1.215), (.016, .043, .043), .006, 2), ac)
            put(geo.lathe('pointe', [(.017, 0), (.014, .02), (.001, .085)], 8), fe)
            geo.xf(k.obs[-1], np.array(lean) @ geo.M4(p=(x, -.082, 1.250)) @ np.linalg.inv(np.array(lean)))
        else:
            L = [(x - .020, 1.165), (x + .026, 1.165), (x + .070, 1.140), (x + .118, 1.085), (x + .142, 1.170), (x + .140, 1.260), (x + .112, 1.325), (x + .068, 1.262), (x + .026, 1.245), (x - .020, 1.245)]
            put(geo.xf(geo.plate('fer', L, .017, .005, 2), geo.M4(p=(0, -.082, 0))), ac, sharp=30)
            put(geo.box('douille', (x, -.082, 1.205), (.027, .026, .044), .006, 2), fe)
    # écu rond bombé, adossé au centre
    n = 34
    rr = [(.0008, .058), (.085, .055), (.170, .042), (.245, .020), (.292, 0)]
    M = geo.look((.012, -.215, .660), (0, -1, .20), (1, 0, 0))
    e = geo.lathe('ecu', [(r, z) for r, z in rr[::-1]], n, thick=.012, cap=(False, False))
    geo.boxuv(e)
    e = geo.xf(e, M)
    k.add(e, ec, keep=True, den=1.2)
    k.add(geo.xf(geo.lathe('orle', [(.276, .000), (.281, .014), (.297, .008), (.304, -.006), (.298, -.016), (.280, -.014)], n, cap=(False, False)), M), fe)
    k.add(geo.xf(geo.lathe('umbo', [(.082, .052), (.078, .062), (.062, .066), (.052, .088), (.030, .106), (.001, .112)], 20, cap=(False, False)), M), la)
    for i in range(12):
        a = i / 12 * 2 * math.pi
        p = M[:3, :3] @ A([math.cos(a) * .262, math.sin(a) * .262, .014]) + M[:3, 3]
        k.add(geo.rivet(p, M[:3, 2], .009, k=6), la)
    # casque ouvert posé sur la planche haute
    a = np.linspace(-math.pi, math.pi, 28, endpoint=False)
    T = []
    for t in np.linspace(0, 1, 9):
        an = t * math.pi / 2 * .99
        r = math.cos(an) ** .85
        T.append(np.stack([.36 + np.sin(a) * .104 * r, -.004 - np.cos(a) * .124 * r, np.full(28, 1.560 + .118 * math.sin(an))], 1))
    low = np.stack([.36 + np.sin(a) * .106, -.004 - np.cos(a) * .127, 1.494 + .050 * np.clip(np.cos(a) * 1.6, 0, 1)], 1)
    h = geo.outward(geo.grid('casque', np.concatenate([[low], T]), True, .003))
    push(h, lambda P, N: .0008 * NZ(P, 26, 2))
    put(h, ac, keep=True, sharp=50, den=1.2)
    q = np.concatenate([low, low[:1]])
    put(geo.strap('bandeau', np.stack([.36 + np.sin(np.append(a, a[0] + 2 * math.pi)) * .106, -.004 - np.cos(np.append(a, a[0] + 2 * math.pi)) * .127, np.full(29, 1.556)], 1), .022, .003, np.stack([np.sin(np.append(a, a[0])), -np.cos(np.append(a, a[0])), np.zeros(29)], 1)), la)
    c = np.linspace(-1.35, 1.35, 13)
    put(geo.strap('crete', np.stack([0 * c + .36, -.004 + np.sin(c) * .127, 1.560 + np.cos(c) * .120], 1), .016, .009, np.stack([0 * c, np.sin(c), np.cos(c)], 1)), la)
    put(geo.strap('nasal', [(.36, -.133, 1.565), (.36, -.137, 1.53), (.36, -.139, 1.475)], [.020, .017, .024], .005, (0, -1, 0)), la)
    finish(k, quality=74)
