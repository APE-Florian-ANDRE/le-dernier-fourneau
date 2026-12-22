"""Mannequin d'armure : pied en croix, buste de bois tourné, plastron, ceinturon, cape courte, heaume posé. Hauteur 1,85 m, face vers -Y."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import band, hoop, plank
from lib.sdf import push

A = np.array
TAU = 2 * math.pi
# Buste : hauteur, demi-largeur, demi-profondeur, recul.
BUST = A([(.860, .128, .090, 0), (.900, .150, .106, 0), (.960, .146, .102, 0), (1.020, .136, .096, 0), (1.100, .146, .106, -.002), (1.200, .166, .122, -.006), (1.290, .182, .126, -.006),
          (1.370, .190, .116, 0), (1.420, .182, .100, .004), (1.455, .150, .084, .006), (1.480, .098, .068, .006), (1.505, .058, .056, .006)])
_z = np.linspace(BUST[0, 0], BUST[-1, 0], 240)
_c = geo.smooth_path(BUST, 600)
SEC = [np.interp(_z, _c[:, 0], _c[:, i]) for i in (1, 2, 3)]


def sec(z):
    return [np.interp(z, _z, s) for s in SEC]


def skin(a, z, off=0.0):
    """Point du buste à l'angle a (0 = devant, vers +X), écarté de off."""
    a, z = np.broadcast_arrays(A(a, float), A(z, float))
    rx, ry, yc = sec(z)
    return np.stack([np.sin(a) * (rx + off), yc - np.cos(a) * (ry + off), z], -1)


def half(front, off, n=23, m=13):
    """Plastron ou dossière : échancrure du cou, emmanchures, arête médiane devant."""
    s = np.linspace(-1, 1, n)
    k = np.clip(np.abs(s) / .72, 0, 1)
    top = (1.392 if front else 1.425) + (.062 if front else .032) * k ** 2 * (3 - 2 * k)
    P = np.empty((m, n, 3))
    for j, t in enumerate(np.linspace(0, 1, m)):
        z = 1.000 + (top - 1.000) * t
        rx = sec(z)[0] + off
        w = np.interp(z, [1.0, 1.19, 1.235, 1.29, 1.35, 1.40, 1.46], [1, 1, .97, .855, .745, .715, .74])
        a = s * np.arcsin(np.clip(np.where(w < 1, w, 1), 0, 1))
        p = skin(a, z, off)
        if front:   # panse et arête
            b = np.exp(-((z - 1.20) / .13) ** 2)
            p[:, 1] -= (.016 * b + .010 * np.clip(1 - np.abs(p[:, 0]) / .075, 0, 1) * np.clip((1.43 - z) / .1, 0, 1)) * np.cos(a)
        else:
            p[:, 1] = 2 * sec(z)[2] - p[:, 1]
        P[j] = p
    if not front:
        P = P[:, ::-1]
    return P


def edge(P):
    """Contour d'une demi-cuirasse, taille exceptée : emmanchure, cou, emmanchure."""
    return np.concatenate([P[:, 0], P[-1, 1:-1], P[::-1, -1]])


def helm(z0=1.520, zs=1.705, zt=1.850):
    """Deux coques séparées par la fente de vue ; renvoie aussi le placement d'un point de surface."""
    def ring(a, z, off=0.0):
        t = np.clip((z - z0) / (zs - z0), 0, 1)
        r = .1170 - .003 * t + .003 * (1 - t) ** 2
        f = np.clip(np.cos(a), 0, 1) ** 3
        return np.stack([np.sin(a) * (r + off), .004 - np.cos(a) * (r * 1.15 + off + (.012 + .014 * (np.sin(np.pi * t))) * f), np.broadcast_to(z, np.shape(a)) + 0 * a], -1)
    a = np.linspace(-math.pi, math.pi, 38, endpoint=False)
    front = np.clip((np.cos(a) - .30) / .10, 0, 1)
    lo = []
    for t in np.linspace(0, 1, 7):
        top = zs + .010 - .019 * front
        base = z0 - .020 * np.clip(np.cos(a), 0, 1) ** 2
        lo.append(ring(a, base + (top - base) * t))
    up = [ring(a, zs + .005 + q, .0035) for q in (0, .014, .030)]
    for t in np.linspace(.16, 1, 7):
        an = t * math.pi / 2 * .985
        c = math.cos(an) ** .93
        q = ring(a, zs + .035, .0035)
        q[:, 0] *= c; q[:, 1] = .004 + (q[:, 1] - .004) * c
        q[:, 2] = zs + .035 + (zt - zs - .035) * math.sin(an)
        up.append(q)
    return A(lo), A(up), ring


def cape(n=44):
    zc = [1.514, 1.500, 1.480, 1.455, 1.425, 1.385, 1.32, 1.24, 1.15, 1.06, .97, .885, .815]
    u = np.linspace(0, 1, n)
    hem = geo.ragged(u, 3, .020, 9)
    P, big = [], np.zeros((2, n))
    for j, z in enumerate(zc):
        t = j / (len(zc) - 1)
        a0 = math.radians(np.interp(z, [.8, 1.1, 1.38, 1.46, 1.51], [112, 104, 80, 58, 40]))
        a = a0 + (TAU - 2 * a0) * u
        zz = np.full(n, z) + (hem if j == len(zc) - 1 else 0)
        rx, ry, yc = sec(np.minimum(z, 1.505))
        off = .030 if z < 1.47 else .022
        off = np.interp(z, [.80, 1.02, 1.12], [.078, .052, off])   # passe au-dessus des tassettes
        big = np.maximum(big, A([np.full(n, rx + off), np.full(n, ry + off)]))
        fall = np.clip((1.42 - z) / .6, 0, 1)
        ph = u * TAU * 6.5 + .9 * np.sin(u * 9 + 1) + .35 * fall
        fold = (np.sin(ph) + .45 * np.sin(ph * 2 + 1.3)) * (.004 + .024 * fall ** .8) * np.clip((1.49 - z) / .06, 0, 1)
        fold += .020 * fall * NZ(np.stack([u * 6 + 2, 0 * u + t * 2, 0 * u], -1).astype(np.float32), 1.0)
        ex = .012 * fall
        P.append(np.stack([np.sin(a) * (big[0] + ex + np.maximum(fold, -.012)), .006 - np.cos(a) * (big[1] + ex + .045 * fall + np.maximum(fold, -.012)), zz], -1))
    return geo.outward(geo.grid('cape', A(P[::-1]), False, .0055))


def build():
    k = Kit('p_mannequin', 1024, maxtri=11000)
    bo = mats.wood('buste', (.235, .140, .070), wear=.7, soot=.25, edge=.004)
    pi = mats.wood('pied', (.150, .088, .046), wear=.8, soot=.45, mud=.45, edge=.005)
    fe = mats.steel('plates', (.27, .262, .25), grime=.7, rust=.34, rough=.42, edge=.0025)
    fn = mats.iron('ferrures', (.13, .122, .115), rust=.4, wear=1.2, soot=.4, edge=.003)
    la = mats.bronze('laiton', (.42, .26, .11), patina=.35, soot=.35, edge=.002)
    cu = mats.leather('cuir', (.090, .048, .025), wear=.8, soot=.35, mud=0, edge=.003)
    dr = mats.cloth('cape', (.185, .040, .026), weave=170, soot=.25, mud=.1, folds=.5)
    no = mats.iron('ombre', (.012, .011, .010), rust=0, wear=0, soot=.8)

    # pied : deux traverses à mi-bois, poteau, quatre jambes de force
    for i, ax in enumerate((0, 1)):
        h = (.315, .038, .034) if ax == 0 else (.038, .285, .034)
        k.add(plank((0, 0, .058), h, ax, seed=3 + i, bev=.009, wob=.003), pi)
        for s in (-1, 1):
            c = (s * .270, 0, .013) if ax == 0 else (0, s * .240, .013)
            k.add(geo.box('patin', c, (.045, .047, .013) if ax == 0 else (.047, .045, .013), .004, 1), pi)
            d = A([s, 0, 0]) if ax == 0 else A([0, s, 0])
            p, q = d * .215 + A([0, 0, .080]), d * .020 + A([0, 0, .345])
            m, L = (p + q) / 2, np.linalg.norm(q - p) / 2
            k.add(geo.axisuv(geo.sweep('contrefiche', np.linspace(p - (q - p) * .03, q, 5), .024, 8, (1, .8), up=(0, 0, 1), power=5), p, q), pi)
            k.add(geo.rivet(d * .235 + A([0, 0, .0915]), (0, 0, 1), .0105), fn)
    post = geo.lathe('poteau', [(.036, .08), (.036, .36), (.040, .375), (.040, .395), (.031, .415), (.029, .60), (.031, .77), (.040, .79), (.046, .815), (.046, .835), (.075, .850), (.080, .866)], 16)
    k.add(geo.axisuv(post, (0, 0, 0), (0, 0, 1), .034), pi)
    k.add(hoop(.0365, .345, .026, .003, 20), fn)

    # buste, moignons d'épaule tournés, tête
    zs = np.concatenate([[.862], np.linspace(.885, 1.505, 17)])
    a = np.linspace(-math.pi, math.pi, 36, endpoint=False)
    b = geo.outward(geo.grid('buste', A([skin(a, z) for z in zs]), True, cap=(True, True)))
    push(b, lambda P, N: .0012 * NZ(P, 14, 2))
    k.add(geo.axisuv(b, (0, 0, .8), (0, 0, 1.5), .13), bo)
    for s in (-1, 1):
        e = geo.lathe('epaule', [(.058, -.030), (.060, .004), (.056, .020), (.040, .031), (.016, .035), (.001, .035)], 20, cap=(False, False))
        k.add(geo.xf(e, geo.look((s * .163, .002, 1.365), (s, 0, .10))), bo)
        k.add(geo.rivet(A([s * .198, .002, 1.3685]), (s, 0, .1), .014, .5, 8), fn)
    t = geo.lathe('tete', [(.047, 1.49), (.043, 1.52), (.045, 1.56), (.070, 1.60), (.088, 1.65), (.092, 1.70), (.080, 1.76), (.045, 1.80), (.001, 1.81)], 20, cap=(False, False))
    k.add(geo.axisuv(t, (0, 0, 1.4), (0, 0, 1.8), .08), bo, den=.8)

    # plastron et dossière, bords roulés
    for fr in (True, False):
        P = half(fr, .013 if fr else .010)
        o = geo.outward(geo.grid('plastron' if fr else 'dossiere', P, False, .004))
        push(o, lambda P, N: .0009 * NZ(P, 22, 2))
        k.add(o, fe, den=1.25 if fr else .6, keep=fr, sharp=50)
        E = edge(P)
        E = E[np.concatenate([[True], np.linalg.norm(np.diff(E, axis=0), axis=1) > .004])]
        k.add(geo.sweep('ourlet', E, .0050, 5), fe, keep=True)
    F = half(True, .0175)
    for i in (3, 6, 8, 11):
        for j in (2, -3):
            q = F[i, j]
            k.add(geo.rivet(q, (q[0], q[1] * 1.6, 0), .0065, k=6), la)
    # pattes d'épaule bouclées
    for s in (-1, 1):
        p = [(s * .098, -.092, 1.405), (s * .100, -.082, 1.446), (s * .100, -.045, 1.482), (s * .098, .010, 1.489), (s * .096, .055, 1.470), (s * .094, .088, 1.425)]
        nn = [(0, -1, .2), (0, -.8, .6), (s * .15, -.35, 1), (s * .15, .05, 1), (s * .1, .6, .8), (0, 1, .3)]
        c = geo.smooth_path(p, 18)
        k.add(geo.strap('patte', c, .034, .004, geo.smooth_path(nn, 18)), cu)
        k.add(geo.rivet(c[1] + A([0, -.006, .001]), nn[0], .008, k=8), la)
    # tassettes : trois lames évasées qui se recouvrent
    a = np.linspace(-math.pi, math.pi, 30, endpoint=False)
    for i in range(3):
        z1, z0 = 1.016 - .058 * i, .944 - .058 * i
        o0, o1 = (.0165, .018, .030)[i], .030 + .013 * i
        R = []
        for t in np.linspace(0, 1, 3):
            z = z0 + (z1 - z0) * t
            p = skin(a, 1.0, o1 + (o0 - o1) * t)
            p[:, 2] = z - .014 * np.cos(a) ** 2 * (np.cos(a) > 0) * (1 - t)
            R.append(p)
        k.add(geo.outward(geo.grid('lame', A(R), True, .0035)), fe, sharp=50, keep=True)
        q = skin(A([-1.05, -.42, .42, 1.05]), 1.0, o1 - .001)
        k.add([geo.rivet((x, y, z0 + .016 - .010 * abs(y) / .12), (x, y * 1.5, 0), .0062, k=7) for x, y, _ in q], la)

    # ceinturon : tour, boucle, pan qui retombe, bourse
    a = np.linspace(-math.pi, math.pi, 49) + math.pi
    B = skin(a, 1.022, .0225)
    B[:, 1] -= .008 * np.clip(np.cos(a), 0, 1)
    k.add(geo.strap('ceinturon', B, .046, .0055, np.stack([np.sin(a), -np.cos(a), 0 * a], 1)), cu)
    y0 = B[0, 1] - .0065
    th = np.linspace(0, TAU, 20, endpoint=False)
    sq = lambda v: np.sign(v) * np.abs(v) ** .55
    k.add(geo.sweep('boucle', np.stack([sq(np.cos(th)) * .029, 0 * th + y0 - .003, 1.022 + sq(np.sin(th)) * .034], 1), .0052, 6, up=(0, 1, 0), closed=True), la)
    k.add(geo.sweep('ardillon', [(-.030, y0 - .004, 1.022), (0, y0 - .008, 1.022), (.031, y0 - .006, 1.022)], .0036, 6), la)
    k.add(band([(.034, y0 + .002, 1.030), (.050, y0 - .006, 1.010), (.056, y0 - .012, .95), (.058, y0 - .020, .88), (.057, y0 - .025, .815)], .034, .0045, (.15, -1, 0), 14), cu)
    k.add(geo.box('bout', (.057, y0 - .027, .812), (.018, .0045, .014), .002, 1), la)
    M = geo.M4(geo.R('Z', 62), (.180, -.080, .950))
    bag = geo.subdiv(geo.box('bourse', (0, 0, 0), (.040, .021, .046), 0, taper=(.78, .7)), 2)
    push(bag, lambda P, N: .003 * NZ(P, 30, 2) + .004)
    k.add(geo.xf(geo.boxuv(bag), M), cu)
    k.add(geo.xf(geo.box('rabat', (0, -.020, .024), (.036, .0045, .024), .003, 1), M), cu)
    k.add(geo.xf(geo.rivet((0, -.0245, .008), (0, -1, 0), .007), M), la)
    k.add(geo.xf(band([(0, .008, .034), (0, .026, .046), (0, .035, .056), (0, .035, .090), (0, .044, .100)], .024, .004, (0, -1, .35), 9), M), cu)

    # cape, col, agrafes et chaînette
    k.add(cape(), dr, den=.85, keep=True)
    a = np.linspace(math.radians(40), TAU - math.radians(40), 26)
    k.add(geo.sweep('col', np.stack([np.sin(a) * .083, .006 - np.cos(a) * .081, 1.512 + .004 * np.sin(a * 5)], 1), .013 + .002 * np.sin(np.linspace(0, 17, 26)), 7), dr)
    D = []
    for s in (-1, 1):
        d = A([s * .078, -.104, 1.442])
        D.append(d)
        k.add(geo.xf(geo.lathe('agrafe', [(.021, -.004), (.021, .003), (.016, .006), (.012, .004), (.007, .008), (.001, .009)], 14, cap=(False, False)), geo.look(d, (s * .35, -1, .35))), la)
    c, _ = geo.chain([D[0] + A([.014, -.010, -.006]), (-.035, -.132, 1.410), (0, -.140, 1.401), (.035, -.132, 1.410), D[1] + A([-.014, -.010, -.006])], .016, .011, .0017, 8, 4)
    k.add(c, la)

    # heaume légèrement tourné, comme on le repose
    M = geo.M4(geo.R('Z', 5) @ geo.R('X', 2.5), (0, 0, 0))
    M[:3, 3] = A([0, 0, 1.65]) - M[:3, :3] @ A([0, 0, 1.65])
    lo, up, ring = helm()
    H = []
    H.append((geo.outward(geo.grid('heaume', lo, True, .0035)), fe, 1.3))
    H.append((geo.outward(geo.grid('timbre', up, True, 0, (False, True))), fe, 1.2))
    aa = np.linspace(-math.pi, math.pi, 49)
    n_ = np.stack([np.sin(aa), -np.cos(aa), 0 * aa], 1)
    H.append((geo.strap('bandeau', ring(aa, 1.725, .0045), .022, .003, n_), la, 1))
    f = np.linspace(-1.27, 1.27, 19)
    nf = np.stack([np.sin(f), -np.cos(f), 0 * f], 1)
    H.append((geo.strap('sourciere', ring(f, 1.690, .0005), .016, .003, nf), la, 1))
    z = np.linspace(1.515, 1.752, 11)
    H.append((geo.strap('nasal', A([ring(A(0.), q, .0055)[...] for q in z]), np.interp(z, [1.515, 1.68, 1.75], [.012, .024, .022]), .004, (0, -1, 0)), la, 1))
    H.append((geo.sweep('bord', lo[0], .005, 6, up=(0, 0, 1), closed=True), fe, 1))
    for s in (-1, 1):
        for r in range(4):
            for c_ in range(4 - (r % 2)):
                an = s * (.27 + .115 * (c_ + .5 * (r % 2)))
                p = ring(A(an), 1.655 - .024 * r, .0014)
                H.append((geo.xf(geo.lathe('trou', [(.0050, 0), (.0002, .0008)], 7, cap=(False, False)), geo.look(p, (math.sin(an), -math.cos(an), 0))), no, .5))
        for an in (.75, 1.45, 2.15, 2.85):
            H.append((geo.rivet(ring(A(s * an), 1.725, .0075), (s * math.sin(an), -math.cos(an), 0), .0058, k=6), fe, 1))
    for o, m, d in H:
        k.add(geo.xf(o, M), m, den=d, keep=o.name.startswith(('heaume', 'timbre')), sharp=50)
    finish(k, quality=74)
