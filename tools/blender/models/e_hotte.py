"""Ardent : hotte de fer à claire-voie pleine de braises, dossier de bois et de cuir, bretelles, couvercle grillagé."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.bois import plank
from lib.nodes import G
from lib.sdf import Solid, coords, decimate, push
from models.e_commun import A, NZ, dents, harness, rough

C = .372          # axe de la hotte, en retrait du dos
TAU = 2 * math.pi


def ring(a, z, off=0.0):
    """Section en D : plate contre le dos, ronde derrière, évasée vers le haut. a = 0 vers l'arrière."""
    a, z = np.broadcast_arrays(A(a, float), A(z, float))
    w = np.interp(z, [-.32, -.10, .30], [.150, .178, .212]) + off
    d = np.interp(z, [-.32, -.10, .30], [.118, .136, .156]) + off
    c, s = np.cos(a), np.sin(a)
    k = (np.abs(c) ** 2.7 + np.abs(s) ** 2.7) ** (-1 / 2.7)
    return np.stack([s * k * w, C + c * k * d, z], -1)


def nrm(a):
    return np.stack([np.sin(a), np.cos(a), 0 * a], -1)


def hoop(z, w=.030, t=.006, off=.003, tilt=0.0, n=26):
    a = np.linspace(0, TAU, n + 1)
    return geo.strap('cercle', ring(a, z + tilt * np.sin(a), off), w, t, nrm(a))


def coals(name='braise'):
    """Charbon de bois : croûte noire et cendreuse, feu dans les fissures et dans les creux du tas."""
    g = G(name)
    n0, n1, n2 = g.noise(9, 3), g.noise(24, 5, .6), g.noise(95, 5, .65)
    c = g.voro(27, 'DISTANCE_TO_EDGE', g.warp(g.P, .030, 22))
    live = n0.step(.36, .62)
    hot = c.step(.085, .0) * (live * .75 + .22) + (1 - g.ao(.035)) * .95 * (live * .55 + .45) + (n1 - .5) * .35 - .10
    ash = n2.step(.46, .68) * hot.step(.42, .12)
    col = g.mix(g.mix((.010, .009, .008), (.034, .028, .025), n1.step(.35, .65)), (.24, .225, .21), ash * .75)
    em = g.mix((0., 0., 0.), (.62, .040, .004), hot.step(.16, .50))
    em = g.mix(em, (1., .25, .030), hot.step(.45, .78))
    em = g.mix(em, (1., .52, .13), hot.step(.80, 1.05))
    return g.finish(col, .92, 0.0, n2 * .004 + c.step(0, .12) * .005, emit=em, bevel=0)


def build():
    k = Kit('e_hotte', 768, maxtri=6000)
    fe = mats.iron('fer', (.130, .118, .108), rust=.58, wear=1.0, soot=.60, edge=.004)
    fo = mats.iron('fond', (.105, .094, .086), rust=.60, wear=.7, soot=.80, edge=.004)
    em = coals()
    bo = mats.wood('bois', (.105, .062, .034), wear=.7, soot=.65, edge=.004)
    cu = mats.leather('cuir', (.072, .041, .025), wear=.8, soot=.5, mud=0, edge=.004, burn=.6)

    # fond riveté, bosselé
    a = np.linspace(0, TAU, 32, endpoint=False)
    zs = [(-.335, -.045), (-.335, -.010), (-.322, .0), (-.24, .0), (-.155, .002)]
    P = A([ring(a, z, o) for z, o in zs])
    o = geo.outward(geo.grid('fond', P, True, 0, (True, False)))
    dents(o, [((.13, .47, -.24), .06, .014), ((-.08, .51, -.22), .07, .012)], (0, C, -.2)); rough(o, .002, 22)
    k.add(o, fo, sharp=60)
    for z, w, t in ((-.158, .032, .0), (.045, .024, .004), (.292, .036, -.004)):
        h = hoop(z, w, .0065, .0035, t)
        rough(h, .0012, 30)
        k.add(h, fe, keep=True)
    # lattes verticales, l'une rompue et recourbée par la chaleur
    A0 = [-.0, .52, 1.04, 1.52, 2.05, 2.62, 3.14, 3.66, 4.23, 4.76, 5.24, 5.76]
    for i, b in enumerate(A0):
        z = np.linspace(-.185, .305, 5)
        q = ring(np.full(5, b), z, .0005)
        if i == 1:
            z = np.linspace(-.185, .185, 9)
            q = ring(np.full(9, b), z, .0005)
            q[6:] += nrm(np.full(3, b)) * A([.010, .032, .068])[:, None] + A([[.004, 0, 0], [.012, 0, -.004], [.022, 0, -.016]])
        k.add(geo.strap('latte', q, .024 if i % 3 else .030, .0055, nrm(np.full(len(q), b))), fe, sharp=50)
        for zz in (-.158, .292):
            if i == 1 and zz > .2:
                continue
            k.add(geo.rivet(ring(A(b), zz, .0095), nrm(A(b)), .0085, .6, 5), fe)
    # braises : tas serré, charbons saillants
    so = Solid((-.24, C - .19, -.22), (.24, C + .19, .38), .0105)
    rg = np.random.default_rng(12)
    for z in np.linspace(-.17, .20, 8):
        w, d = ring(A(math.pi / 2), z)[0] - .026, ring(A(0.), z)[1] - C - .026
        so.box((0, C, z), (w, d, .045), .05, .01)
    so.ell((.01, C, .235), (.165, .112, .075), .02)
    for i in range(120):
        z = rg.uniform(-.17, .29)
        b = rg.uniform(0, TAU)
        r = rg.uniform(.82, .97) if z < .215 else rg.uniform(0, .80)
        p = ring(A(b), min(z, .28), -.026)
        c = A([p[0] * r, C + (p[1] - C) * r, z + (.030 * (1 - r) if z > .215 else 0)])
        so.box(c, A([1, .8, .72]) * rg.uniform(.019, .036), .008, .003, rot=geo.R('Z', rg.uniform(0, 180)) @ geo.R('X', rg.uniform(-50, 50)))
    ob = so.mesh('braises')
    push(ob, lambda P, N: .003 * NZ(P, 34, 2))
    decimate(ob, 1150)
    k.add(ob, em, den=1.05, keep=True, sharp=32)
    # couvercle : cadre et barreaux bombés, gonds, moraillon
    for x in np.linspace(-.145, .145, 5):
        y1 = .148 * (1 - (abs(x) / .235) ** 2.7) ** (1 / 2.7)
        y = np.linspace(-y1, y1, 7)
        k.add(geo.sweep('barreau', np.stack([0 * y + x, C + y, .318 + .040 * (1 - (y / y1) ** 2) * (1 - (x / .24) ** 2)], 1), .0066, 6, power=3.0), fe)
    x = np.linspace(-.196, .196, 11)
    for y0 in (-.045, .055):
        k.add(geo.sweep('traverse', np.stack([x, 0 * x + C + y0, .330 + .036 * (1 - (x / .2) ** 2)], 1), .0060, 6, power=3.0), fe)
    b = np.linspace(0, TAU, 37)
    k.add(geo.strap('cadre', ring(b, .317, -.004), .016, .008, nrm(b)), fe)
    k.add(geo.strap('moraillon', [(0, C + .150, .330), (0, C + .172, .322), (0, C + .176, .290), (0, C + .172, .245)], .028, .005, [(0, .4, 1), (0, 1, .5), (0, 1, 0), (0, 1, 0)]), fe)
    k.add(geo.rivet((0, C + .180, .268), (0, 1, 0), .010, .7, 8), fe)
    # dossier : deux montants, trois traverses, coussin de cuir ; pattes de fer jusqu'aux cercles
    for s in (-1, 1):
        k.add(plank((s * .128, .212, .010), (.017, .015, .372), 2, seed=2 + s, bev=.005, wob=.003, cuts=3), bo)
        for z in (-.158, .292):
            k.add(geo.strap('patte', [(s * .128, .194, z), (s * .152, .200, z), (s * .156, .232, z), (s * .166, .285, z)], .030, .005, [(0, -1, 0), (s, -1, 0), (s, 0, 0), (s, .2, 0)]), fe)
            k.add(geo.rivet((s * .128, .190, z), (0, -1, 0), .008, k=6), fe)
    for i, z in enumerate((-.265, .020, .330)):
        k.add(plank((0, .200, z), (.158, .011, .026), 0, seed=7 + i, bev=.004, wob=.003, cuts=3), bo)
    cs = geo.box('coussin', (0, .180, .160), (.106, .018, .120), .016, 2)
    push(cs, lambda P, N: .005 * NZ(P, 16, 2))
    k.add(cs, cu)
    harness(k, cu, fe, .040)
    finish(k, quality=38)
