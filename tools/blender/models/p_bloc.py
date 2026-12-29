"""Bloc de corniche : rocher fendu et gelé, coiffé de sa neige tassée. 0,95 m de haut. Il tombe pendant les nuits de neige."""
import numpy as np
from lib import geo, mats2
from lib.bake import Kit, finish
from lib.body import NZ
from lib.sdf import Solid, decimate, push
from models.p_aieule import stone

A = np.array


def build():
    k = Kit('p_bloc', 1024, maxtri=2400)
    rg = np.random.default_rng(41)
    so = Solid((-.66, -.60, -.52), (.66, .60, .52), .034)
    so.box((0, 0, 0), (.44, .38, .33), .07, 0)
    so.box((.16, -.10, -.10), (.36, .34, .24), .06, .05)
    # Cassures franches : la glace l'a fendu, il n'est pas roulé.
    for i in range(11):
        n = rg.normal(size=3)
        n /= np.linalg.norm(n)
        so.cut(n * A([.50, .43, .37]) * rg.uniform(.78, .98), n, .012)
    rock = so.mesh('roche')
    push(rock, lambda P, N: .030 * NZ(P * 2.1 + 3.7, 1.4, 2) + .009 * NZ(P * 2.1, 7, 2))
    decimate(rock, 1500)
    k.add(geo.xf(rock, geo.M4(p=(0, 0, .43))), stone())
    # La neige qui le couvrait est venue avec lui.
    cap = Solid((-.56, -.50, -.16), (.56, .50, .24), .034)
    cap.ell((-.03, .02, .02), (.36, .30, .125), 0)
    cap.ell((.14, -.10, -.01), (.22, .19, .11), .06)
    top = cap.mesh('neige')
    push(top, lambda P, N: .018 * NZ(P * 3 + 1.3, 1.6, 2))
    decimate(top, 700)
    k.add(geo.xf(top, geo.M4(p=(0, 0, .71))), mats2.snow())
    finish(k, quality=76)
