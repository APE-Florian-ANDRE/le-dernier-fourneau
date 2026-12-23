"""Éclat de scorie, 2,8 cm : croûte vitreuse et noire, bulles crevées, feu dans les fissures. Origine au centre."""
import numpy as np
from lib import geo
from lib.bake import Kit, finish
from lib.nodes import G
from lib.sdf import Noise, Solid, decimate

A = np.array


def slag():
    """La chaleur sort des fissures et du creux des bulles ; la croûte, elle, est froide."""
    g = G('scorie')
    n0, n1, n2 = g.noise(95, 3), g.noise(260, 5, .6), g.noise(900, 4, .65)
    c = g.voro(210, 'DISTANCE_TO_EDGE', g.warp(g.P, .0030, 230))
    live = n0.step(.42, .62)
    hot = c.step(.060, .0) * (live * .95 + .12) + (1 - g.ao(.0035)) * .80 * (live * .7 + .3) + (n1 - .5) * .45 - .08
    ash = n2.step(.50, .72) * hot.step(.40, .10)
    col = g.mix(g.mix((.012, .011, .011), (.042, .034, .030), n1.step(.35, .68)), (.17, .155, .145), ash * .55)
    em = g.mix((0., 0., 0.), (.60, .038, .004), hot.step(.14, .46))
    em = g.mix(em, (1., .24, .030), hot.step(.42, .74))
    em = g.mix(em, (1., .52, .13), hot.step(.78, 1.05))
    return g.finish(col, n1 * .5 + .42, 0.0, n2 * .0003 + c.step(0, .12) * .0006, emit=em, bevel=0, ao=.010)


def build():
    k = Kit('p_scorie', 256, maxtri=460)
    so = Solid((-.020, -.018, -.016), (.020, .018, .016), .0008)
    so.ell((0, 0, 0), (.0150, .0105, .0085), 0)
    so.ell((.0065, .003, .003), (.0075, .0060, .0058), .002)
    rg = np.random.default_rng(23)
    # cassures nettes, comme du verre épais
    for i in range(9):
        n = rg.normal(size=3)
        n /= np.linalg.norm(n)
        so.cut(n * A([.0125, .0085, .0068]) * rg.uniform(.80, 1.0), n, .0006)
    for i in range(7):
        n = rg.normal(size=3)
        n /= np.linalg.norm(n)
        so.ell(n * A([.0135, .0095, .0075]), A([1, 1, 1]) * rg.uniform(.0018, .0036), .0006, op='sub')
    nz = Noise(4)
    so.displace(lambda P: .0007 * nz(P.astype(np.float32), 260, 2), .004)
    ob = so.mesh('eclat')
    decimate(ob, 440)
    k.add(ob, slag(), sharp=34, keep=True)
    finish(k, quality=70)
