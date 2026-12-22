"""Enragé : lames rompues, hampe cassée, coins et broches de forge plantés dans le dos, en éventail."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.sdf import push
from models.e_commun import A, NZ, rough


def blade(L, w, t, seed, curve=0.0, gut=True):
    """Lame rompue net : section à gouttière, brèches au fil, cassure en biseau dentelé. Repère : +Z vers la cassure."""
    n = 9
    rg = np.random.default_rng(seed)
    P = []
    for i, u in enumerate(np.linspace(0, 1, n)):
        a = w * (1 - .16 * u)
        nk = [a - (rg.uniform(0, .007) if 0 < i < n - 1 else 0) for _ in (0, 1)]
        g = t * (.45 if gut else 1.0)
        S = [(nk[0], 0), (a * .55, t), (0, g), (-a * .55, t), (-nk[1], 0), (-a * .55, -t), (0, -g), (a * .55, -t)]
        z = np.full(8, u * L)
        if i == n - 1:
            z += A([-.055, -.022, .006, .020, .034, .020, .002, -.026]) * (1 if seed % 2 else -1) * w / .030 + rg.uniform(-.006, .006, 8)
        P.append(np.stack([A([q[0] for q in S]) + curve * u * u, A([q[1] for q in S]), z], 1))
    return geo.outward(geo.grid('lame', A(P), True, cap=(True, True)))


def bar(pts, r, sq=4.0, head=False):
    n = 12
    p = geo.smooth_path(pts, n)
    u = np.linspace(0, 1, n)
    rr = r * np.interp(u, [0, .75, 1], [1, .95, .62])
    return geo.sweep('broche', p, rr, 8, (1, .86), up=(.3, 1, .2), power=sq)


def splinters(z, r, seed):
    """Éclats de bois de la hampe rompue."""
    rg = np.random.default_rng(seed)
    out = []
    for i in range(6):
        a = i / 6 * 2 * math.pi + rg.uniform(-.3, .3)
        L = rg.uniform(.035, .115)
        d = A([math.cos(a), math.sin(a)]) * r * .62
        P = [(d[0], d[1], z - .02), (d[0] * 1.05, d[1] * 1.05, z + L * .4), (d[0] * (1.1 + rg.uniform(0, .5)), d[1] * 1.2, z + L)]
        out.append(geo.sweep('eclat', P, [r * .50, r * .36, .0008], 5, (1, .6)))
    return out


def wound(p, d, r, seed):
    """Bourrelet de cuir déchiré et de croûte autour de l'entrée."""
    o = geo.lathe('plaie', [(r * 1.15, -.070), (r * 1.30, -.022), (r * 1.02, -.004), (r * .62, .004), (r * .28, -.004)], 11, cap=(False, False))
    push(o, lambda P, N: .0110 * NZ(P + seed, 40, 2))
    return geo.xf(o, geo.look(p, d))


def build():
    k = Kit('e_fers', 768, maxtri=5200)
    ac = mats.steel('acier', (.34, .33, .32), grime=.75, rust=.50, rough=.42, edge=.0022, blood=.30)
    ro = mats.iron('rouille', (.13, .118, .108), rust=.80, wear=1.0, soot=.35, edge=.004, blood=.25)
    fe = mats.iron('fer', (.145, .135, .126), rust=.45, wear=1.1, soot=.40, edge=.0035, blood=.30)
    bo = mats.wood('hampe', (.150, .088, .046), wear=.7, soot=.45, edge=.003, blood=.30)
    cu = mats.leather('fusee', (.060, .036, .024), wear=.7, soot=.5, mud=0, edge=.003)
    pl = mats.leather('plaie', (.034, .018, .014), wear=.15, soot=.55, mud=0, edge=.006, blood=.60, rough=.55)

    def put(o, m, p, d, roll=0, **w):
        M = geo.look(A(p, float), d) @ geo.M4(geo.R('Z', roll))
        for q in (o if isinstance(o, list) else [o]):
            k.add(geo.xf(q, M), m, **w)

    def at(x, z, ax, el):
        """Point d'entrée et direction : ax écarte vers le côté, el lève vers le cou (degrés)."""
        a, e = math.radians(ax), math.radians(el)
        d = A([math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)])
        s = A([x, .158 - .9 * max(0, abs(x) - .11), z])
        return s - d * .10, s, d
    # deux grandes lames rompues, une plus courte, une épée enfoncée jusqu'à mi-lame
    for i, (x, z, ax, el, L, w, r, m, c) in enumerate(((-.075, .165, -16, 50, .66, .033, 24, ac, .0), (.155, .150, 38, 44, .52, .029, -30, ac, .012), (-.185, .045, -56, 26, .40, .036, 60, ro, -.015), (.050, -.060, 12, 14, .30, .027, 80, ac, .0))):
        b, s, d = at(x, z, ax, el)
        put(blade(L + .10, w, .0052, 3 + i, c, i != 2), m, b, d, r, sharp=26, den=1.15)
        k.add(wound(s, d, .036, i), pl)
    b, s, d = at(.045, .215, 9, 62)
    M = [blade(.30, .026, .0050, 21)]
    put(M, ac, b, d, 12, sharp=26)
    g = geo.sweep('garde', [(-.098, 0, .285), (-.050, 0, .293), (0, 0, .295), (.050, 0, .293), (.104, .004, .280)], [.0085, .0095, .012, .0095, .0085], 8, (1, .8), power=3.0)
    put(g, fe, b, d, 12)
    f = geo.sweep('fusee', [(0, 0, z) for z in np.linspace(.300, .415, 12)], [.0145 + .0014 * (i % 2) for i in range(12)], 9, (1.1, .85))
    put(f, cu, b, d, 12)
    put(geo.lathe('pommeau', [(.010, .412), (.022, .420), (.027, .434), (.022, .449), (.008, .456)], 11), fe, b, d, 12)
    k.add(wound(s, d, .034, 9), pl)
    # hampe de pique cassée, douille et attelles
    b, s, d = at(-.020, .080, -6, 33)
    sh = geo.sweep('hampe', [(.003 * math.sin(z * 11), 0, z) for z in np.linspace(.10, .53, 9)], .0165, 9)
    put(geo.axisuv(sh, (0, 0, 0), (0, 0, 1), .0165), bo, b, d)
    put([geo.axisuv(o, (0, 0, 0), (0, 0, 1), .0165) for o in splinters(.53, .0165, 4)], bo, b, d)
    put(geo.lathe('douille', [(.017, .02), (.021, .10), (.0215, .185), (.0225, .192), (.0205, .197)], 11), fe, b, d)
    for y in (-1, 1):
        put(geo.strap('attelle', [(0, y * .017, z) for z in np.linspace(.18, .33, 5)], [.014, .014, .013, .011, .007], .004, (0, y, 0)), fe, b, d)
        put(geo.rivet((0, y * .021, .30), (0, y, 0), .0055, k=6), fe, b, d)
    k.add(wound(s, d, .038, 5), pl)
    # broches tordues et coins de mine
    for i, (x, z, ax, el, L, r, bend) in enumerate(((.110, .050, 30, 30, .46, .0115, .09), (-.120, .205, -34, 58, .44, .0105, -.07), (-.095, -.100, -26, 6, .30, .012, -.05), (.195, -.020, 60, 20, .34, .0110, .06))):
        b, s, d = at(x, z, ax, el)
        T = L + .10
        put(bar([(0, 0, 0), (0, 0, T * .45), (bend * .35, .01, T * .75), (bend, .02, T)], r), ro if i % 2 else fe, b, d, 15 * i, sharp=34)
        k.add(wound(s, d, .026, 11 + i), pl)
    for i, (x, z, ax, el, L) in enumerate(((.105, .235, 22, 66, .19), (-.030, -.010, -10, 20, .17), (.120, -.130, 26, 0, .16))):
        b, s, d = at(x, z, ax, el)
        T = L + .10
        put(geo.box('coin', (0, 0, T / 2), (.011, .008, T / 2), .002, 1, taper=(1.9, 1.7)), fe, b, d, 25 * i)
        hd = geo.lathe('tete', [(.019, T - .012), (.027, T - .004), (.029, T + .004), (.024, T + .010), (.006, T + .012)], 10)
        rough(hd, .0022, 60)
        put(hd, fe, b, d, 25 * i)
        k.add(wound(s, d, .028, 17 + i), pl)
    finish(k, quality=58)
