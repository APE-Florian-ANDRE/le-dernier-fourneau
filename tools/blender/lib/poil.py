"""Chevelures, foulards et barbes posés sur un visage (repère de tête d'adulte, voir lib/face.py)."""
import math
import numpy as np
from . import geo
from .body import NZ, bvh, onto
from .face import lock
from .rig import unit
from .sdf import Solid, coords, decimate, push, smooth

A = np.array


def cap(F, infl=.007, front=.062, nape=-.075, tri=900, ridge=.0022, freq=60, side=.012, bald=None, name='chevelure'):
    """Calotte de cheveux : hauteur de la racine au front et à la nuque ; bald retire le dessus."""
    W = F.o['width']
    so = Solid((-.105, -.110, -.120), (.105, .130, .145), .0034)
    so.ell((0, .014, .034), A([.0745 * W, .0925, .086]) + infl, 0)
    so.ell((0, .040, -.030), A([.060 * W, .060, .060]) + infl, .03)
    f = lambda G: np.interp(G[..., 1], [-.10, -.055, -.030, .012, .030, .10], [front, front - .010, side + .012, side - .040, nape + .02, nape])
    so.cut((0, 0, 0), (0, 0, -1), wob=lambda G: f(G) + .006 * NZ(G, 40, 2) + 0 * G[..., 0])
    if bald is not None:
        so.cut((0, 0, bald), (0, -.25, 1), wob=lambda G: .006 * NZ(G + 3, 30, 2))
    ob = so.mesh(name)
    push(ob, lambda P, N: ridge * NZ.ridge(P * A([1, 1, .18], np.float32) + .02 * np.stack([NZ(P, 14), NZ(P + 4, 14), 0 * P[:, 0]], -1), freq))
    decimate(ob, tri)
    geo.axisuv(ob, (0, .01, -.1), (0, .01, .1), .08)
    return ob


def tousled(F, n=90, L=.050, w=.0085, seed=1, z0=.0, out=.5, down=.55, swirl=.5, n_side=4, pts=5):
    """Mèches ébouriffées sur tout le crâne, au-dessus de z0 et hors du visage."""
    rg, T = np.random.default_rng(seed), []
    W = F.o['width']
    i = 0
    while len(T) < n and i < n * 12:
        i += 1
        u = unit(rg.normal(size=3))
        c = A([0, .014, .034])
        p = c + u * (A([.0745 * W, .0925, .086]) + .002)
        fr = np.interp(p[1], [-.10, -.055, -.030, .012, .030, .10], [.075, .060, z0 + .030, z0 - .005, z0 - .05, z0 - .06])
        if p[2] < fr:
            continue
        nrm = unit(u / (A([.0745 * W, .0925, .086]) ** 1))
        flow = unit(A([p[0] * 5 + swirl * math.sin(p[1] * 40), (p[1] - .02) * 5, -down]))
        t = unit(flow - nrm * (flow @ nrm) + rg.normal(0, .28, 3))
        l = L * rg.uniform(.7, 1.25)
        q = [p - nrm * .004, p + t * l * .35 + nrm * l * out * .30, p + t * l * .75 + nrm * l * out * .26, p + t * l + nrm * l * out * .06 - A([0, 0, l * .15])]
        T.append(lock(q, w * rg.uniform(.75, 1.2), n_side, .45, up=nrm, pts=pts))
    return geo.join(T, 'meches')


def kerchief(F, tri=1000, front=.050, nape=-.050):
    """Foulard noué sur la nuque : calotte plissée, nœud, deux pans."""
    ob = cap(F, .0125, front, nape, tri, .0016, 34, side=.030, name='foulard')
    P = coords(ob)
    out = [ob]
    c = A([0, .112, -.018])
    kn = Solid(c - .05, c + .05, .003)
    kn.ell(c, (.017, .012, .013), 0)
    k = kn.mesh('noeud'); push(k, lambda P, N: .0015 * NZ(P, 70, 2)); decimate(k, 160)
    out.append(k)
    for sx in (-1, 1):
        v = np.linspace(0, 1, 9)
        cx = np.stack([sx * (.006 + .030 * v), .114 + .018 * np.sin(v * 3), -.022 - .085 * v], 1)
        w = .010 + .016 * v ** .7
        g = np.stack([cx + np.stack([w * u, .004 * np.sin(v * 7 + u * 2), 0 * v + .012 * u * sx * v], 1) for u in np.linspace(-1, 1, 5)], 1)
        out.append(geo.outward(geo.grid('pan', g, thick=.003)))
    return out


def beard(F, L=.16, tri=1700, w=1.0, seed=0, vox=.0032):
    """Barbe pleine : masse des joues au menton puis pointe tombante, bouche dégagée."""
    W, mz = F.o['width'], F.mz
    so = Solid((-.10, -.165, -.135 - L), (.10, .06, .02), vox)
    for sx in (-1, 1):
        so.chain([((sx * .064 * W, -.004, -.015), .011), ((sx * .058 * W, -.018, -.052), .018), ((sx * .042 * W, -.044, -.084), .024), ((sx * .014, -.074, -.104), .026)], .02)
    so.chain([((0, -.076, -.104), .034 * w), ((0, -.086, -.110 - L * .45), .038 * w), ((.004, -.080, -.112 - L), .010)], .03, flat=((0, 1, 0), .62))
    so.ell((0, -.100, mz - .002), (.024, .030, .0085), .008, op='sub')
    ob = so.mesh('barbe')
    q = lambda P: P * A([1, 1, .16], np.float32) + seed + .035 * np.stack([NZ(P, 13), NZ(P + 4, 13), 0 * P[:, 0]], -1)
    push(ob, lambda P, N: .0062 * (NZ.ridge(q(P), 46) - .35) + .0022 * NZ.ridge(q(P) * 2, 60))
    decimate(ob, tri)
    geo.axisuv(ob, (0, -.05, -.30), (0, -.05, 0), .05)
    T = []
    rg = np.random.default_rng(seed)
    for sx in (-1, 1):  # moustache
        for i in range(6):
            q = i / 5
            z = mz + .017 - .005 * q
            pts = [(sx * (.003 + .008 * q), -.106 + .003 * q, z), (sx * (.018 + .005 * q), -.103 + .004 * q, z - .006), (sx * (.032 + .004 * q), -.091 + .006 * q, z - .020), (sx * (.036 + .006 * q), -.084, z - .044 - .010 * rg.random())]
            T.append(lock(pts, .0056, 5, .7, up=(0, -1, 0), pts=8))
    # pointes libres au bas de la barbe
    for i in range(12):
        x = rg.uniform(-.026, .026) * w
        z = -.10 - L * rg.uniform(.35, .75)
        T.append(lock([(x, -.104, z), (x * 1.05, -.110, z - .03), (x * .8 + rg.normal(0, .004), -.100, z - .075)], .0070, 5, .6, up=(0, -1, 0), pts=6))
    return ob, geo.join(T, 'meches')


def beard_bind(F):
    """La barbe suit la mâchoire en haut, la tête en bas."""
    def f(P):
        z = (P[:, 2] - F.c[2]) / F.k
        y = (P[:, 1] - F.c[1]) / F.k
        j = np.clip((F.mz + .004 - z) / .012, 0, 1) * np.clip((-.012 - y) / .03, 0, 1)
        lo = np.clip((-.13 - z) / .12, 0, 1)
        return {'jaw': j * (1 - lo * .7), 'head': 1 - j * (1 - lo * .7) - lo * .15, 'chest': lo * .15}
    return f


def brow_tufts(F, n=16, L=.018, w=.0016, seed=5):
    """Sourcils broussailleux d'ancien."""
    rg, T = np.random.default_rng(seed), []
    for sx in (-1, 1):
        for q in np.linspace(0, 1, n):
            x = .013 + .040 * q
            z = F.ez + .022 + F.o['browz'] - 9 * (x - .034) ** 2 + rg.normal(0, .002)
            h = onto(F.tree, (sx * x, -.3, z), (0, 1, 0), -.001)
            if h:
                d = unit(A([sx * (.6 + q * .5), -.25, .30 - .75 * q]) + rg.normal(0, .14, 3))
                T.append(geo.sweep('cil', [h[0], h[0] + d * L * .5 + h[1] * .003, h[0] + d * L - A([0, 0, L * .25])], [w, w * .8, w * .15], 4, cap=(False, False)))
    return geo.xf(geo.join(T, 'sourcils'), F.M)
