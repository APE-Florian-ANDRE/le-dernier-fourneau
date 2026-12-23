"""Bannière de la Fosse : mât ferré dans un pied de fonte, vergue, longue toile fendue peinte d'un anneau d'où montent cinq étincelles. 3,40 m, face vers -Y.
La toile pend devant le mât, entre -.06 et -.20 en Y : le jeu s'en sert pour ne faire flotter qu'elle."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.nodes import G
from lib.sdf import coords

A = np.array
YARD, TOP, LOW, HW = 3.02, 2.965, .92, .43


def painted(base=(.300, .052, .022), ink=(.560, .330, .080)):
    g = G('toile')
    u, v = g.u, g.v
    k = 190 * math.pi
    w = ((u * k).sin() * (v * k).sin()) * .5 + .5
    n1, n2, n3 = g.noise(4, 6, .6), g.noise(22, 5, .62), g.noise(120, 3)
    col = g.mix(tuple(c * .55 for c in base), tuple(c * 1.25 for c in base), (n1 * .6 + n2 * .4).step(.32, .68))
    wob = (n2 - .5) * .016
    x, y = u + wob, v + wob
    # anneau ouvert vers le haut : la fosse
    cy = 2.02
    d = (x * x + (y - cy) * (y - cy)).sqrt()
    gap = (x.abs() - (y - cy) * .42).step(-.006, .006).max(y.step(cy + .004, cy - .004))
    m = (d - .205).abs().step(.034, .028) * gap
    m = m.max((d - .140).abs().step(.0095, .0060) * gap)
    # le métal au fond
    m = m.max((d.step(.112, .106)) * y.step(cy - .012 + .0, cy - .018))
    # étincelles en losange
    for sx, sy, s in ((0, .115, .060), (-.075, .245, .042), (.075, .245, .042), (0, .340, .050), (0, .470, .030)):
        q = (x - sx).abs() * 1.9 + (y - cy - sy).abs()
        m = m.max(q.step(s + .004, s - .003))
    # galon et chevrons du bas
    m = m.max((u.abs() - (HW - .052)).abs().step(.0105, .0075))
    zig = ((u * 9.3).fract() - .5).abs() * .11
    m = m.max((v - 1.395 - zig).abs().step(.013, .009)).max((v - 1.335 - zig).abs().step(.007, .004))
    m = m * (n3 * .5 + n2 * .7).step(.34, .52) * .95
    col = g.mix(col, g.mix(ink, tuple(c * .6 for c in ink), n1.step(.35, .7)), m)
    col = g.mulc(col, g.grey(w * .45 + .72))
    dirt = (v + g.noise(7, 4) * .45).step(1.55, 1.00) * n2.step(.25, .62)
    col = g.mix(col, (.042, .030, .022), dirt * .62)
    col = g.mix(col, tuple(c * .25 for c in base), g.noise(7, 5, .65, 1.2).step(.58, .68) * .5)
    f = g.noise(6, 3, .5, 1.6, vec=g.vec(u * 2.4, v * .35))
    return g.finish(col, n2 * .10 + .85, 0.0, w * .0005 + (1 - (f * 2 - 1).abs()) * .009 + n2 * .001, bevel=.002)


def cloth(n=23, m=21):
    u = np.linspace(-1, 1, n)
    ties = np.abs(np.sin((u + 1) * math.pi * 3))
    top = TOP - .018 * ties
    tail = .34 * (1 - np.abs(u)) ** 1.0                      # queue d'aronde
    bot = LOW + tail + geo.ragged(u * .5 + .5, 4, .055, 7)
    P = []
    for t in np.linspace(0, 1, m):
        z = top + (bot - top) * t
        q = np.stack([u * 1.5, np.full(n, t * 1.3), 0 * u], -1).astype(np.float32)
        y = -.085 - .022 * t - .030 * t ** .7 * np.sin(u * 6.5 + t * 1.8 + .4) - .012 * t * np.sin(u * 15 - t * 2) - .022 * t * NZ(q, 1.2, 2) + .010 * ties * (1 - t)
        x = u * HW * (1 - .05 * math.sin(math.pi * min(t * 1.05, 1)) * np.abs(u) ** 2)
        P.append(np.stack([x, np.clip(y, -.20, -.062), z], 1))
    o = geo.outward(geo.grid('toile', A(P)[::-1], False, .004))
    li, _, _ = geo.loops(o)
    geo._setuv(o, coords(o)[li][:, [0, 2]])
    return o


def build():
    k = Kit('p_banniere', 1024, maxtri=5200)
    bo = mats.wood('mat', (.150, .092, .050), wear=.8, soot=.45, mud=.2, edge=.004)
    fe = mats.iron('fonte', (.120, .112, .105), rust=.50, wear=1.0, soot=.5, edge=.005)
    br = mats.bronze('bronze', (.42, .26, .11), patina=.40, soot=.4, edge=.003)
    co = mats2.rope('corde', turns=60)
    z = np.linspace(.06, 3.24, 15)
    k.add(geo.axisuv(geo.sweep('mat', np.stack([.006 * np.sin(z * 2.1), .005 * np.sin(z * 2.7 + 1), z], 1), .037 - .0035 * z, 10), (0, 0, 0), (0, 0, 1), .032), bo, den=.8)
    # pied : croisillon de fonte et douille boulonnée
    for i in range(4):
        d = A([math.cos(math.pi / 4 + i * math.pi / 2), math.sin(math.pi / 4 + i * math.pi / 2), 0])
        k.add(geo.sweep('griffe', geo.smooth_path([d * .045 + A([0, 0, .200]), d * .110 + A([0, 0, .095]), d * .235 + A([0, 0, .035]), d * .335 + A([0, 0, .022])], 9), np.linspace(.026, .021, 9), 6, (1, 1.1), power=4), fe)
        k.add(geo.box('semelle', d * .335 + A([0, 0, .011]), (.045, .045, .011), .004, 1, geo.R('Z', 45)), fe)
        k.add(geo.rivet(d * .335 + A([0, 0, .022]), (0, 0, 1), .014, .6, 7), fe)
    k.add(geo.lathe('douille', [(.060, .015), (.064, .03), (.056, .07), (.047, .11), (.046, .30), (.052, .305), (.052, .335), (.040, .340)], 14), fe)
    k.add(geo.rivet((0, -.046, .25), (0, -1, 0), .012, k=7), fe)
    # vergue, collier, embouts de bronze
    x = np.linspace(-.50, .50, 9)
    k.add(geo.axisuv(geo.sweep('vergue', np.stack([x, -.052 + 0 * x, YARD + .006 * np.sin(x * 5)], 1), .0185, 8), (-1, 0, YARD), (1, 0, YARD), .018), bo)
    for s in (-1, 1):
        k.add(geo.xf(geo.lathe('embout', [(.021, 0), (.024, .006), (.021, .020), (.030, .040), (.022, .062), (.002, .072)], 11, cap=(True, False)), geo.look((s * .490, -.052, YARD), (s, 0, 0))), br)
        k.add(geo.sweep('hauban', [(s * .34, -.052, YARD + .015), (s * .17, -.020, YARD + .085), (s * .02, 0, YARD + .150)], .0055, 5), co)
    k.add(geo.lathe('collier', [(.031, YARD - .035), (.037, YARD - .031), (.037, YARD + .031), (.031, YARD + .035)], 12, cap=(False, False)), fe)
    k.add(geo.box('etrier', (0, -.036, YARD), (.030, .030, .012), .003, 1), fe)
    # sommet : flamme de fer forgé dans un anneau
    k.add(geo.lathe('coiffe', [(.030, 3.19), (.036, 3.20), (.034, 3.235), (.016, 3.255), (.012, 3.275)], 11), br)
    W = [(0, .010, 0), (.18, .030, .004), (.40, .038, .010), (.65, .026, -.006), (.85, .012, .004), (1, .002, .010)]
    P = [np.stack([o + A([w, .3 * w, 0, -.3 * w, -w, -.3 * w, 0, .3 * w]), A([0, .5, 1, .5, 0, -.5, -1, -.5]) * .010 * min(1, w / .02), np.full(8, 3.265 + t * .150)], 1) for t, w, o in W]
    k.add(geo.outward(geo.grid('flamme', A(P), True, cap=(True, True))), br, sharp=28)
    k.add(cloth(), painted(), den=1.35, keep=True, sharp=60)
    for u in np.linspace(-1, 1, 7):
        t = np.linspace(0, 2 * math.pi, 9, endpoint=False)
        k.add(geo.sweep('lacet', np.stack([u * .415 + .005 * np.cos(t), -.066 + np.cos(t) * .026, YARD - .022 + np.sin(t) * .044], 1), .0045, 5, closed=True), co)
    finish(k, quality=76)
