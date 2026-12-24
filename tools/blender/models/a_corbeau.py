"""Corbeau posé, ailes repliées. Clips : aux aguets, picore. Le même oiseau en vol : a_corbeau_vol."""
import math
import numpy as np
from lib import geo, mats2, body
from lib.bake import Kit, finish
from lib.clips import write_all
from lib.rig import Skel, unit
from lib.sdf import Solid, decimate, push
from lib.solve import about, rx

A = np.array
tau = 2 * math.pi


def plume(p, d, L, w, up=(0, 0, 1), bow=.05):
    """Une penne : lame mince, arrondie au bout, légèrement cambrée."""
    d, up = unit(A(d, float)), A(up, float)
    q = A([0, .35, .8, 1.])
    P = [A(p) + d * L * k - up * L * bow * k * k for k in q]
    ob = geo.sweep('plume', P, w * A([.6, 1, .85, .15]), 4, (.10, 1), up=up)
    return geo.axisuv(ob, p, A(p) + d * L, w)


def matter():
    return (mats2.hair('plumage', (.011, .012, .017), freq=300, rough=.60), mats2.horn('bec', (.030, .029, .030), soot=0, mud=.1))


def torso(tilt):
    """Corps, cou et tête : tilt en degrés, 0 à l'horizontale. Renvoie l'objet et les repères de la tête et de la queue."""
    R = geo.R('X', -tilt)
    c = A([0, 0, .185])
    w = lambda *p: c + R @ A(p, float)
    head = A([0, -.150, .300]) if tilt else A([0, -.215, .215])
    so = Solid((-.09, -.36, .03), (.09, .24, .37), .0040)
    so.ell(c, (.056, .125, .060), 0, rot=R)
    so.chain([(w(0, -.055, .010), .052), (w(0, -.115, .030), .040), (head, .033)], .035)
    so.chain([(w(0, .085, -.006), .038), (w(0, .165, -.010), .018)], .03, flat=((0, 0, 1), .55))
    so.ell(head + A([0, -.006, .002]), (.031, .040, .031), .012)
    ob = so.mesh('corps')
    push(ob, lambda P, N: .0030 * body.NZ.ridge(P * A([1, .5, 1], np.float32), 48) + .0014 * body.NZ(P, 90, 2))
    decimate(ob, 1300)
    geo.axisuv(ob, w(0, .16, 0), head, .05)
    return ob, head, w, R


def beak(head):
    P = [head + A([0, -.030, -.002]), head + A([0, -.058, -.002]), head + A([0, -.084, -.007]), head + A([0, -.100, -.016])]
    return geo.sweep('bec', geo.smooth_path(P, 8), np.linspace(.0145, .0014, 8), 8, (1.15, .72), up=(0, 0, 1))


def eyes(k, head, mat, bone):
    for sx in (-1, 1):
        k.add(geo.rivet(head + A([sx * .0285, -.018, .008]), (sx, -.25, .1), .0054, .7, 8), mat, bone, keep=True)


def build():
    S = Skel()
    S.H = 1.0
    S.add('pattes', None, (0, .01, 0), (0, .01, .10), .03)
    S.add('corps', 'pattes', (0, .015, .115), (0, -.07, .22), .06)
    S.add('cou', 'corps', (0, -.095, .235), (0, -.145, .290), .04)
    S.add('tete', 'cou', (0, -.140, .285), (0, -.25, .285), .035)
    k = Kit('a_corbeau', 512, S)
    noir, bec = matter()
    ob, head, w, R = torso(24)
    k.add(ob, noir, ['corps', 'cou', 'tete'], soft=.4, it=3, keep=True)
    k.add(beak(head), bec, 'tete', keep=True)
    eyes(k, head, bec, 'tete')
    # ailes repliées : bras, couvertures, pennes croisées sur la queue
    for sx in (-1, 1):
        so = Solid((-.10, -.14, .06), (.10, .20, .30), .0042)
        so.ell(w(sx * .050, .010, .010), (.017, .105, .044), 0, rot=R @ geo.R('Z', sx * 5))
        a = so.mesh('aile')
        push(a, lambda P, N: .0022 * body.NZ.ridge(P * A([1, .5, 1.6], np.float32), 60))
        decimate(a, 260)
        geo.axisuv(a, w(0, -.1, 0), w(0, .12, 0), .05)
        k.add(a, noir, 'corps')
        for i in range(6):
            q = i / 5
            k.add(plume(w(sx * (.057 - .010 * q), .020 + .020 * q, -.020 + .040 * q), R @ A([-sx * (.13 + .05 * q), 1, -.03 - .03 * q]), .150 + .035 * q, .0125, up=R @ A([sx, 0, .35]), bow=.02), noir, 'corps', keep=True)
    for i in range(7):
        q = (i - 3) / 3
        k.add(plume(w(.008 * q, .120, -.010 - .002 * abs(q)), R @ A([.16 * q, 1, -.02]), .150 - .014 * abs(q), .0125, up=R @ A([.15 * q, 0, 1]), bow=.02), noir, 'corps', keep=True)
    # culottes, tarses et doigts
    for sx in (-1, 1):
        hip, foot = A([sx * .026, .022, .130]), A([sx * .032, .006, .010])
        kn = A([sx * .029, .026, .078])
        c = geo.sweep('culotte', [hip, hip * .5 + kn * .5, kn], [.026, .021, .009], 8)
        # le haut suit le corps qui bascule, le bas reste sur la patte
        k.add(c, noir, lambda P: {'corps': np.clip((P[:, 2] - .080) / .045, 0, 1) + 1e-6, 'pattes': 1 - np.clip((P[:, 2] - .080) / .045, 0, 1) + 1e-6}, it=0, keep=True)
        k.add(geo.sweep('tarse', [kn + A([0, 0, .006]), kn * .5 + foot * .5 + A([0, .003, 0]), foot], [.0048, .0040, .0046], 6), bec, 'pattes', keep=True)
        for d, L in (((-.45, -1, 0), .036), ((0, -1, 0), .042), ((.45, -1, 0), .036), ((0, 1, 0), .030)):
            e = unit(A(d, float))
            k.add(geo.sweep('doigt', [foot, foot + e * L * .55 + A([0, 0, .001]), foot + e * L - A([0, 0, .007])], [.0044, .0036, .0010], 5), bec, 'pattes', keep=True)
    J = {n: b.head for n, b in S.b.items()}

    def pose(corps, cou, tete, z=0.0):
        D = {'pattes': np.eye(4)}
        D['corps'] = about(J['corps'], rx(corps), (0, 0, z))
        D['cou'] = D['corps'] @ about(J['cou'], rx(cou))
        D['tete'] = D['cou'] @ about(J['tete'], rx(tete))
        return D

    def hold(t, ks):
        """Regards d'oiseau : la tête saute d'une pose à l'autre en un dixième de seconde."""
        v = A(ks[-1][1], float)
        for at, to in ks:
            q = min(1, max(0, (t - at) / .10))
            v = v + (A(to, float) - v) * q * q * (3 - 2 * q)
        return v

    def guet(t):
        b = math.sin(t / 5 * tau * 4)
        g = hold(t, [(.3, (0, 0, 32)), (1.0, (6, 14, 40)), (1.7, (-6, 0, -8)), (2.6, (0, -12, -38)), (3.4, (8, 0, -30)), (4.2, (0, 0, 0))])
        return pose((1.2 * b, 0, 0), (0, 0, g[2] * .35), (g[0], g[1], g[2] * .65), .001 * b)

    def picore(t):
        # deux coups de bec, un regard
        e = lambda a, b, c, d: (lambda u: u * u * (3 - 2 * u))(max(0., min(1., (t - a) / (b - a)))) * (1 - (lambda u: u * u * (3 - 2 * u))(max(0., min(1., (t - c) / (d - c)))))
        lo = e(.10, .45, 1.35, 1.75)
        hit = max(0, math.sin((t - .45) / .30 * math.pi)) if .45 < t < 1.35 else 0
        g = hold(t, [(1.85, (0, 0, 30)), (2.3, (0, 10, -24)), (2.75, (0, 0, 0))])
        return pose((41 * lo + 5 * hit * lo, 0, 0), (24 * lo + 5 * hit, 0, g[2] * .3), (-18 * lo + g[0], g[1], g[2] * .7))
    finish(k, lambda arm: write_all(arm, S, {'Idle': (5.0, guet, True), 'Peck': (3.0, picore, True)}))
