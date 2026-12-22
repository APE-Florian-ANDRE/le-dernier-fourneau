"""Visages et mains au repos : sculpture par volumes, yeux, paupières et mâchoire animables, mèches de cheveux et de barbe."""
import math
import numpy as np
from . import geo
from .body import NZ, bvh, onto
from .gear import hc
from .rig import unit
from .sdf import Solid, coords, decimate, push, smooth
from .solve import about, rx

A = np.array
EX, EY, EZ, ER = .0318, -.0735, .0, .0128      # œil : écart, avancée, hauteur, rayon (tête d'adulte de référence)
MZ = -.0620                                      # ligne des lèvres
BASE = dict(width=1.0, jaw=1.0, chin=1.0, nose=1.0, nosew=1.0, bridge=1.0, brow=1.0, cheek=1.0, lips=1.0, mouth=1.0, eye=1.0, open=1.0, age=0.0, hollow=0.0, browz=.0, browh=1.0, tilt=0.0, child=0.0)


class Face:
    def __init__(s, S, **o):
        s.S, s.o = S, {**BASE, **o}
        c, r = hc(S)
        s.k = r[2] / .119
        s.M = geo.M4(p=c, s=s.k)
        s.c = c
        J = S.j
        w = lambda p: s.c + A(p, float) * s.k
        s.w = w
        if s.o['child']:
            s.ez, s.mz = EZ - .010, MZ - .003
        else:
            s.ez, s.mz = EZ, MZ
        J['jaw'] = w((0, .004, -.022))
        S.add('jaw', 'head', J['jaw'], w((0, -.075, -.095)), .03)
        for n, sx in (('l', 1), ('r', -1)):
            J['eye_' + n] = w((sx * EX, EY, s.ez))
            S.add('lid_' + n, 'head', J['eye_' + n], w((sx * EX, EY - .02, s.ez)), .01)

    def extra(s):
        J = s.S.j
        g = lambda c, n: float(np.atleast_1d(c.get(n, 0))[0])
        out = {'jaw': lambda D, c: D['head'] @ about(J['jaw'], rx((g(c, 'jaw'), 0, 0)))}
        for n in 'lr':
            out['lid_' + n] = lambda D, c, n=n: D['head'] @ about(J['eye_' + n], rx((g(c, 'lid') * 44, 0, 0)))
        return out

    def lay(s, pts, off=.004):
        """Plaque un tracé [(x, y, z)] sur la peau : chaque point est projeté depuis l'intérieur du crâne."""
        out = []
        for q in pts:
            o = A([0, .010, float(np.clip(q[2], -.05, .045))])
            d = unit(A(q, float) - o)
            h = onto(s.tree, o + d * .3, -d)
            out.append(h[0] + d * off if h else A(q, float))
        return out

    # --- sculpture, en repère de tête ---
    def skin(s, tri=3600, vox=.0021):
        o = s.o
        W, ez, mz, ch, age = o['width'], s.ez, s.mz, o['child'], o['age']
        so = Solid((-.100, -.140, -.175), (.100, .118, .130), vox)
        so.ell((0, .014, .034), (.0745 * W, .0925, .086), 0)
        so.ell((0, -.030, -.026), (.0585 * W * (.70 + .30 * min(o['jaw'], 1)), .0600, .084), .03)
        for sx in (-1, 1):
            jr = .017 * (1 - .22 * ch) * (.55 + .45 * o['jaw'])
            so.chain([((sx * .052 * W * (.4 + .6 * o['jaw']), .006, -.040), jr), ((sx * .044 * W * o['jaw'], -.022, -.078 + .006 * ch), jr), ((sx * .014, -.066, -.099 + .003 * ch), .015)], .030)
            so.ell((sx * .045 * W, -.060, -.020), A([.020, .019, .016]) * (.8 + .2 * o['cheek']), .022)
            so.ell((sx * .034, -.066, -.046), A([.019, .020, .022]) * (1.0 - .16 * o['hollow'] + .10 * ch), .022)
        so.ell((0, -.077, -.099), A([.019 * o['chin'], .0155, .0150]), .018)
        b = .0095 * o['brow']
        so.chain([((-.054, -.062, ez + .020 - o['tilt'] * .003), b * .8), ((-.030, -.080, ez + .0215), b), ((-.010, -.0855, ez + .0165 + o['tilt'] * .001), b * .85), ((.010, -.0855, ez + .0165 + o['tilt'] * .001), b * .85), ((.030, -.080, ez + .0215), b), ((.054, -.062, ez + .020 - o['tilt'] * .003), b * .8)], .018)
        for sx in (-1, 1):   # orbites
            so.ell((sx * .0325, -.0985, ez + .001), (.0205, .0170, .0135), .016, op='sub')
        # nez
        nl, nw = o['nose'], o['nosew']
        nz = ez - .034 * (.7 + .3 * nl) + .004 * ch
        ny = -.1075 - .009 * (nl - 1) + .010 * ch
        so.chain([((0, -.0845, ez + .010), .0062 * nw), ((0, -.0930 - .004 * (o['bridge'] - 1), ez - .010), .0066 * nw * o['bridge']), ((0, ny + .002, nz + .003), .0084 * nw)], .012)
        so.ell((0, ny, nz), A([.0098, .0092, .0082]) * nw, .008)
        for sx in (-1, 1):
            so.ell((sx * .0112 * nw, ny + .0125, nz - .0025), A([.0072, .0100, .0068]) * nw, .007)
            so.ell((sx * .0060 * nw, ny + .008, nz - .0100), (.0034 * nw, .0052, .0044), .003, op='sub')
        # bouche : museau, lèvres
        so.ell((0, -.072, mz + .001), (.0290, .0215, .0250), .018)
        m, lp = .0235 * o['mouth'], o['lips']
        yl = lambda x: -.0905 + 9.5 * x * x
        for z, rr, dy, dz in ((mz + .0042 * lp, .0040 * lp, 0, 1.8), (mz - .0046 * lp, .0050 * lp, .0012, -3.5)):
            pts = [((x, yl(x) + dy, z - dz * x * x * .9 - (.0008 if abs(x) < .001 and dz > 0 else 0)), max(rr * (1 - (abs(x) / m) ** 2.2 * .75), .0012)) for x in np.linspace(-m, m, 9)]
            so.chain(pts, .0035)
        so.chain([((0, -.0935, mz + .021), .0022), ((0, -.0955, mz + .010), .0026)], .005, op='sub')
        # paupières : calotte autour du globe, fente ouverte
        for sx in (-1, 1):
            e = A([sx * EX, EY, ez])
            so.ell(e, A([1, 1, 1]) * (ER * o['eye'] + .0021), .004)
            rot = geo.R('Y', -sx * (5 - 7 * age))
            so.ell(e + A([0, -.0175, -.0006]), A([.0128 * o['eye'], .0150, .0047 * o['eye'] * o['open']]), .0016, rot=rot, op='sub')
            so.ell(e, A([1, 1, 1]) * (ER * o['eye'] + .0002), 0, op='sub')
        # oreilles
        for sx in (-1, 1):
            Rm = geo.R('Z', sx * 22) @ geo.R('X', -10)
            so.ell((sx * .0765 * W, .010, -.010), (.0070, .0185, .0300), .006, rot=Rm)
            so.ell((sx * .0850 * W, .006, -.006), (.0060, .0115, .0200), .004, rot=Rm, op='sub')
        # cou
        nk = W * (1 - .26 * ch) * (.6 + .4 * o['jaw'])
        so.cone((0, .022, -.050), (0, .036, -.165), .050 * nk, .0525 * nk, .03)
        ob = so.mesh('visage')
        smooth(ob, 2, .5)

        def sculpt(P, N):
            x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
            fr = np.clip((-y - .03) / .03, 0, 1)
            g = lambda d, w: np.exp(-(d / w) ** 2)
            d = -.0034 * g(z - mz - 1.2 * x ** 2 * 6 + .0002, .0016) * (x < m * 1.02) * (y < -.07)          # commissure des lèvres
            fold = z - (nz - .004) + (x - .016) * 1.9
            d -= (.0008 + .0032 * age) * g(fold, .0050) * (x > .015) * (x < .036) * fr                         # sillon nasogénien
            d -= .0030 * age * g(z - (ez - .0155) + (x - EX) ** 2 * 9, .0032) * g(x - EX, .018) * fr             # poches
            for i in range(4):
                d -= .0012 * age * g(z - (ez + .040 + i * .0095) - .004 * np.sin(x * 60), .0016) * fr * (x < .045)
            for i in range(3):
                d -= .0011 * age * g((z - ez) - (i - 1) * .0065 - (x - .052) * (i - 1) * .5, .0014) * (x > .050) * (x < .064) * fr
            d -= .0016 * age * g(x - .0070, .0018) * g(z - ez - .020, .010) * fr
            return d + .0004 * NZ(P, 60, 2)
        push(ob, sculpt)
        P = coords(ob)
        decimate(ob, tri)
        s.paint(ob)
        geo.axisuv(ob, (0, 0, -.1), (0, 0, .1), .07)
        s.weights = s._weights(coords(ob).astype(float))
        s.tree = bvh(ob)
        return geo.xf(ob, s.M)

    def paint(s, ob):
        P, o = coords(ob).astype(float), s.o
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        g = lambda d, w: np.exp(-(d / w) ** 2)
        fr = np.clip((-y - .045) / .02, 0, 1)
        m, lp = .0235 * o['mouth'], o['lips']
        hw = np.sqrt(np.clip(1 - (x / m) ** 2, 0, 1))
        geo.attr(ob, 'lips', np.clip((hw * .0105 * lp - np.abs(z - s.mz + .0004)) / .0022, 0, 1) * (y < -.066))
        # Trait sombre entre les lèvres : c'est lui qui s'étire quand la mâchoire s'ouvre.
        geo.attr(ob, 'gap', g(z - s.mz + .0004 - 7.2 * x ** 2, .0015) * np.clip((m * .97 - x) / .004, 0, 1) * (y < -.066))
        geo.attr(ob, 'blush', np.clip(g(x - .044, .018) * g(z + .030, .016) + .8 * g(x, .012) * g(z - s.ez + .034, .012) + .7 * g(y - .010, .02) * (x > .074), 0, 1))
        bz = s.ez + .0225 + o['browz'] - 9 * (x - .034) ** 2 + (x - .034) * o['tilt'] * -.25
        geo.attr(ob, 'brow', np.clip(1.5 - np.abs(z - bz) / (.0034 * o['browh'] * np.clip(1.25 - (x - .012) * 14, .45, 1.2)), 0, 1) * np.clip((x - .013) / .006, 0, 1) * (x < .056) * fr)
        be = np.clip((-.028 - z - np.clip(.05 - x, 0, .05) * .35) / .012, 0, 1) * (y < .02) * np.clip((z + .125) / .02, 0, 1)
        be = np.maximum(be, g(z - s.mz - .015, .008) * (x < .032) * fr)
        geo.attr(ob, 'beard', be)
        geo.attr(ob, 'socket', np.clip(g(x - EX, .017) * g(z - s.ez, .012) * fr, 0, 1))
        return ob

    def _weights(s, P):
        """Poids : mâchoire sous la ligne des lèvres, paupières supérieures, cou."""
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        line = s.mz - .0004 + np.clip((y + .070) * .55, 0, .06)
        soft = .0016 + np.clip((y + .088) * .30, 0, .02) + np.clip(x - .020, 0, 1) * .5
        jaw = np.clip((line - z) / soft + .5, 0, 1) * np.clip((.012 - y) / .03, 0, 1) * np.clip((z + .150) / .035, 0, 1)
        neck = np.clip((-.085 - z) / .05, 0, 1) * np.clip((y + .060) / .035, 0, 1)
        w = {'jaw': jaw * (1 - neck), 'neck': neck}
        for n, sx in (('l', 1), ('r', -1)):
            e = A([sx * EX, EY, s.ez])
            d = np.linalg.norm(P - e, axis=1)
            q = np.clip((ER * s.o['eye'] + .0040 - d) / .0018, 0, 1) * np.clip((z - s.ez + .0002) / .0012, 0, 1) * (y < EY - .003)
            w['lid_' + n] = q * np.clip(1.35 - (z - s.ez) / .0125, 0, 1)
        w['head'] = np.clip(1 - w['jaw'] - w['neck'] - w['lid_l'] - w['lid_r'], 0, 1)
        return w

    def bind(s):
        W = s.weights
        return lambda P: W

    def eyes(s):
        out = []
        for sx in (-1, 1):
            r = ER * s.o['eye']
            a = np.concatenate([[.004], np.linspace(.15, .5, 4), np.linspace(.7, 1.6, 4)])
            th = np.linspace(0, 2 * math.pi, 14, endpoint=False)
            bul = lambda t: r * (1 + .045 * math.exp(-(t / .36) ** 4))
            P = A([np.stack([np.cos(th) * math.sin(t) * bul(t), np.full(14, -math.cos(t) * bul(t)), np.sin(th) * math.sin(t) * bul(t)], 1) for t in a])
            ob = geo.outward(geo.grid('oeil', P, True))
            li, _, _ = geo.loops(ob)
            c = coords(ob)[li]
            ang = np.arccos(np.clip(-c[:, 1] / np.linalg.norm(c, axis=1), -1, 1))
            geo._setuv(ob, np.stack([ang, np.arctan2(c[:, 2], c[:, 0]) * .01], 1))
            geo.xf(ob, geo.M4(geo.R('Z', -sx * 2.0), (sx * EX, EY, s.ez)))
            out.append(geo.xf(ob, s.M))
        return out

    def lashes(s, r=.00075):
        """Ligne de cils au bord des paupières supérieures : [(côté, objet)], à lier à lid_l et lid_r."""
        out, R = [], ER * s.o['eye'] + .0016
        hw, hz = .0118 * s.o['eye'], .0047 * s.o['eye'] * s.o['open']
        for n, sx in (('l', 1), ('r', -1)):
            rot, P = geo.R('Y', -sx * (5 - 7 * s.o['age'])), []
            for t in np.linspace(-.97, 1.02, 11):
                x, z = sx * t * hw, hz * math.sqrt(max(0, 1 - min(1, abs(t)) ** 2)) - .0004
                q = rot @ A([x, 0, z])
                P.append((q[0], -math.sqrt(max(R * R - q[0] ** 2 - q[2] ** 2, 1e-8)), q[2]))
            P = A(P) + A([sx * EX, EY, s.ez])
            w = r * np.interp(np.linspace(0, 1, 11), [0, .3, .8, 1], [.35, .9, 1.25, .5])
            out.append((n, geo.xf(geo.sweep('cils', P, w, 5), s.M)))
        return out

    def on(s, d, o=(0, .01, .02), off=0.0):
        """Point et normale de la peau dans la direction d depuis le centre, en repère de tête."""
        h = onto(s.tree, A(o, float) + unit(d) * .3, -unit(d), off)
        return h

    def brows(s, L=.0080, n=24, r=.0010):
        """Sourcils en relief : poils couchés vers la tempe."""
        rg, T = np.random.default_rng(3), []
        for sx in (-1, 1):
            for q in np.linspace(0, 1, n):
                x = .0155 + .0365 * q + rg.normal(0, .0008)
                z = s.ez + .0220 + s.o['browz'] - 9 * (x - .034) ** 2 + (x - .034) * s.o['tilt'] * -.25 + rg.normal(0, .0013) * (1.2 - q)
                h = onto(s.tree, (sx * x, -.3, z), (0, 1, 0), -.0004)
                if h:
                    d = unit(A([sx * (.85 + q * .3), .15 + q * .4, .38 - .70 * q]) + rg.normal(0, .07, 3))
                    p = h[0]
                    T.append(geo.sweep('cil', [p, p + d * L * .5 + h[1] * .0012, p + d * L + h[1] * .0002], [r, r * .85, r * .15], 4, cap=(False, False)))
        return geo.xf(geo.join(T, 'sourcils'), s.M)


def lock(p, w, n=5, flat=.42, up=(0, -1, 0), pts=8):
    """Mèche effilée le long de p."""
    p = geo.smooth_path(p, pts)
    t = np.linspace(0, 1, pts)
    r = w * np.clip(np.sin(np.clip(t * 1.15 + .20, 0, 1) * math.pi) ** .6, .06, 1)
    r[-1] = w * .05
    ob = geo.sweep('meche', p, r, n, (flat, 1), up=up, cap=(False, False))
    return geo.axisuv(ob, p[0], p[-1], w)


def hand(S, n, s=1.0, curl=(16, 26, 20), spread=1.0, tri=1500, vox=.0032, thick=0.0):
    """Main détendue, repère de l'os weapon_n : X = phalanges, Y = pouce, dos vers sg*Z."""
    k = S.H / 1.8 * s
    sg = 1 if n == 'r' else -1
    M = S.b['weapon_' + n].M
    so = Solid(A([-.12, -.065, -.085]) * k, A([.135, .085, .060]) * k, vox)
    p = lambda x, y, z: A([x * k, y * k, sg * z * k])
    so.ell(p(-.018, -.002, .002), A([.046, .041, .0145]) * k + thick, 0)
    so.ell(p(-.022, .024, -.006), A([.032, .016, .014]) * k + thick, .012 * k)
    so.cone(p(-.030, 0, .002), (-.046 * S.H - .03 * k, 0, 0), .024 * k + thick, .0225 * k + thick, .02 * k, flat=((0, 0, 1), .78))
    for i, y in enumerate((.0290, .0100, -.0095, -.0275)):
        L = (.94, 1.05, 1.0, .80)[i]
        q, a = A([.018 - .004 * abs(i - 1.2), y * .92, .003]), 4.0 + 3 * i
        yw = math.radians((6, 1, -4, -10)[i] * spread)
        pts = [(p(*q), .0094 * k + thick)]
        for l, da, r in zip((.044, .028, .021), curl, (.0084, .0077, .0062)):
            a += da * (1 + .10 * i)
            q = q + A([math.cos(math.radians(a)) * math.cos(yw), math.sin(yw), -math.sin(math.radians(a))]) * l * L
            pts.append((p(*q), r * k * (.92 if i == 3 else 1) + thick))
        so.chain(pts, .004 * k)
    so.chain([(p(-.040, .026, -.006), .0130 * k + thick), (p(-.008, .046, -.018), .0112 * k + thick), (p(.022, .052, -.026), .0092 * k + thick), (p(.042, .050, -.033), .0070 * k + thick)], .007 * k)
    ob = so.mesh('main')
    decimate(ob, tri)
    for a in ('lips', 'brow', 'beard', 'socket'):
        geo.attr(ob, a, np.zeros(len(ob.data.vertices)))
    P = coords(ob) / k
    geo.attr(ob, 'blush', np.clip((P[:, 0] - .02) / .06, 0, 1) * .5)
    geo.axisuv(ob, (-.1, 0, 0), (0.05, 0, 0), .03)
    return geo.xf(ob, M)


def nude(ob):
    """Attributs de peau neutres pour un membre nu."""
    for a in ('lips', 'brow', 'beard', 'socket', 'blush'):
        geo.attr(ob, a, np.zeros(len(ob.data.vertices)))
    return ob
