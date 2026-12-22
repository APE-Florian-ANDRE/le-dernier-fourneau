"""Cuirassé : plastron de fonte cabossé, rapiécé, deux épaulières à lames, sangles croisées dans le dos (le dos reste nu)."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from models.e_commun import A, buckle, dents, rough, strap

Z = [-.30, -.20, -.10, 0, .10, .20, .25, .30]
D = [.372, .345, .305, .288, .284, .262, .240, .212]
AX = (0, .05, 0)
W = [.292, .280, .266, .262, .262, .262, .258, .250]


def skin(a, z, off=0.0):
    """Point du plastron à l'angle a (0 = devant, vers +X)."""
    a, z = np.broadcast_arrays(A(a, float), A(z, float))
    d, w = np.interp(z, Z, D) + off, np.interp(z, Z, W) + off
    c = np.cos(a)
    y = -d * np.sign(c) * np.abs(c) ** .82
    y = y - .014 * np.clip(1 - np.abs(a) / .30, 0, 1) * np.clip((.20 - z) / .12, 0, 1)     # arête de coulée
    return np.stack([np.sin(a) * w, y, z], -1)


def upper(n=27, m=13):
    s = np.linspace(-1, 1, n)
    k = np.abs(s)
    top = .206 + .088 * np.clip((k - .22) / .55, 0, 1) ** 1.3
    bot = -.115 - .030 * (1 - k ** 2)
    top = top - np.where(s > .62, .020, 0) * np.clip((s - .62) / .1, 0, 1)
    P = np.empty((m, n, 3))
    for j, t in enumerate(np.linspace(0, 1, m)):
        z = bot + (top - bot) * t
        lim = np.interp(z, [-.15, .02, .08, .16, .24, .30], [1.42, 1.38, 1.18, .82, .70, .66])
        P[j] = skin(s * lim, z)
    return P


def lower(n=23, m=6):
    """Pansière boulonnée sous le plastron, bord inférieur ébréché."""
    s = np.linspace(-1, 1, n)
    bot = -.272 - .022 * (1 - s ** 2) + geo.ragged(s * .5 + .5, 2, .016, 7)
    bot += .050 * np.exp(-((s + .52) / .075) ** 2)                                          # éclat manquant
    P = np.empty((m, n, 3))
    for j, t in enumerate(np.linspace(0, 1, m)):
        z = bot + (-.085 - bot) * t
        P[j] = skin(s * 1.30, z, -.013 + .020 * (1 - t) ** 2)
    return P


def dome(sx, f0, f1, r, flare, psi=(-82, 78), n=13, m=5, seed=0, thick=.007):
    """Lame d'épaulière : f, de l'encolure (négatif) vers le bras ; psi, d'avant en arrière."""
    c = A([.222, .000, .205])
    ps = np.radians(np.linspace(*psi, n))
    P = []
    for t in np.linspace(0, 1, m):
        f = math.radians(f0 + (f1 - f0) * t)
        rr = A([.178, .158, .172]) * r + flare * t ** 2
        nib = geo.ragged(np.linspace(0, 1, n), seed + 3, .010, 6) if t == 1 else 0
        P.append(np.stack([c[0] + (rr[0] - nib) * math.sin(f) + 0 * ps, c[1] + np.sin(ps) * rr[1] * (math.cos(f) * .55 + .45), c[2] + np.cos(ps) * rr[2] * math.cos(f) - .035 * np.sin(np.abs(ps)) ** 3], -1))
    P = A(P) * A([sx, 1, 1])
    return geo.outward(geo.grid('epauliere', P, False, thick if sx < 0 else -thick)), P


def build():
    k = Kit('e_plaque', 768, maxtri=5400)
    fo = mats.iron('fonte', (.150, .142, .134), rust=.46, wear=.85, soot=.45, edge=.004)
    bo = mats.iron('bourrelet', (.135, .127, .120), rust=.40, wear=.40, soot=.40, edge=.003)
    ra = mats.iron('rapiece', (.125, .108, .098), rust=.75, wear=1.0, soot=.45, edge=.004)
    fe = mats.iron('ferrures', (.17, .16, .15), rust=.35, wear=1.3, soot=.35, edge=.003)
    cu = mats.leather('cuir', (.075, .043, .025), wear=.8, soot=.45, mud=0, edge=.004)

    hits = [((.120, -.255, .070), .085, .017), ((-.085, -.285, -.010), .100, .018), ((-.165, -.215, .120), .070, .013), ((.040, -.300, -.080), .065, .011),
            ((.190, -.200, -.040), .085, .015), ((-.030, -.285, .130), .060, .008), ((-.20, -.17, -.06), .07, .012)]
    P = upper()
    o = geo.outward(geo.grid('plastron', P, False, .011))
    dents(o, hits, AX); rough(o, .0022, 17)
    k.add(o, fo, den=1.35, sharp=70, keep=True)
    # bourrelet de coulée : emmanchures et encolure
    E = np.concatenate([P[3:, 0], P[-1, 1:-1], P[::-1][:-3, -1]])
    b = geo.sweep('bourrelet', geo.smooth_path(E, 40), .0095, 5)
    dents(b, hits, AX); rough(b, .0015, 40)
    k.add(b, bo, keep=True)
    q = lower()
    o = geo.outward(geo.grid('pansiere', q, False, .009))
    dents(o, [((-.02, -.34, -.20), .095, .015), ((.17, -.27, -.22), .075, .014)], AX); rough(o, .002, 18)
    k.add(o, ra, den=1.2, sharp=70, keep=True)
    for a in (-1.12, -.72, -.30, .30, .72, 1.12):
        k.add(geo.rivet(skin(a, -.098, .001), (math.sin(a), -math.cos(a), -.1), .0125, .6, 8), fe)
    # pièce rapportée, posée de travers sur une brèche
    s, t = np.meshgrid(np.linspace(-1, 1, 7), np.linspace(-1, 1, 7))
    ca, sa = math.cos(.22), math.sin(.22)
    pp = skin(.46 + (s * ca - t * sa) * .235, .055 + (s * sa + t * ca) * .066, .0085)
    pt = geo.outward(geo.grid('piece', pp, False, .008))
    rough(pt, .0018, 24)
    k.add(pt, ra, den=1.2)
    for i, j in ((0, 0), (0, 6), (6, 0), (6, 6), (3, 0), (3, 6)):
        c = pp[i, j] * .90 + pp[3, 3] * .10
        k.add(geo.rivet(c + A([0, -.002, 0]), (c[0], c[1] * 1.4, 0), .0095, .6, 7), fe)
    # estafilades profondes : bourrelets de métal refoulé
    for a0, z0, a1, z1 in ((-.62, .120, -.12, -.045), (-.50, .150, -.16, .035), (.02, -.02, .34, -.105)):
        u = np.linspace(0, 1, 7)
        for d in (-.0042, .0042):
            c = skin(a0 + (a1 - a0) * u, z0 + (z1 - z0) * u + d, .0004)
            o = geo.sweep('entaille', c, .0034 * np.sin(np.pi * np.clip(u, .04, .96)) + .0004, 4)
            dents(o, hits, AX)
            k.add(o, fe)

    # épaulières : trois lames, plus un garde-cou ; la gauche plus haute
    for sx, big in ((1, 1.06), (-1, .98)):
        for i, (f0, f1, r, fl) in enumerate(((40, 76, .985, .026), (12, 48, 1.03, .026), (-34, 20, 1.075, .020))):
            o, R = dome(sx, f0, f1, r * big, fl, seed=i + (sx > 0) * 4)
            h = {(1, 2): [((.25, -.07, .39), .095, .017)], (-1, 2): [((-.21, -.10, .36), .085, .016)], (-1, 1): [((-.33, -.05, .33), .085, .015)], (1, 1): [((.34, -.09, .29), .08, .014)]}.get((sx, i), [])
            dents(o, h, (sx * .222, 0, .205)); rough(o, .0018, 22)
            k.add(o, ra if (sx, i) in ((1, 0), (-1, 1)) else fo, den=1.1, sharp=70, keep=True)
            for j in (2, 10):
                c, nn = R[1, j], R[1, j] - A([sx * .222, 0, .205])
                if i:
                    c = R[3, j]
                k.add(geo.rivet(c + nn / np.linalg.norm(nn) * .002, nn, .0095, .6, 7), fe)
        if sx > 0:   # garde-cou rivé, tordu
            ps = np.radians(np.linspace(-62, 40, 11))
            H = []
            for t in np.linspace(0, 1, 4):
                f = math.radians(-14)
                H.append(np.stack([.222 + .19 * math.sin(f) - .030 * t ** 2 + 0 * ps, np.sin(ps) * .168, .205 + np.cos(ps) * .190 * math.cos(f) + (.062 - .012 * np.sin(ps * 3)) * t], -1))
            o = geo.outward(geo.grid('gardecou', A(H), False, .007))
            dents(o, [((.16, -.06, .43), .06, .012)], (.05, 0, .40))
            k.add(o, fo, keep=True)
    # sangles : bretelles du plastron, croisées dans le dos, et ceinture
    for s in (-1, 1):
        k.add(strap('bretelle', [(s * .135, -.225, .235), (s * .140, -.185, .305), (s * .142, -.080, .372), (s * .135, .050, .355), (s * .100, .140, .270), (s * .010, .182, .130), (-s * .120, .178, -.030), (-s * .205, .090, -.140), (-s * .262, -.050, -.165)],
                    [(0, -1, .3), (0, -.8, .6), (0, -.2, 1), (0, .5, .9), (0, 1, .4), (0, 1, 0), (-s * .4, 1, 0), (-s, .5, 0), (-s, 0, 0)], .040, .006, 26), cu)
        k.add(buckle((s * .137, -.236, .262), (0, -1, .55), (0, .5, 1)), fe)
        k.add(geo.rivet(skin(s * 1.27, -.125, .006), (s, -.2, 0), .011, .6, 7), fe)
    finish(k, quality=50)
