"""Terrier du Fouisseur : bourrelet de terre soulevée, creux au milieu, pavés arrachés et mottes. 2,3 m de large, 0,24 m de haut."""
import math
import numpy as np
from lib import geo
from lib.bake import Kit, finish
from lib.body import NZ
from lib.nodes import G
from lib.sdf import Solid, decimate, push
from models.p_aieule import stone
from models.p_cairn import rock

A = np.array


def earth():
    """Terre remuée : brun froid, grumeaux, cailloux clairs, gel sur les crêtes."""
    g = G('terre')
    n0, n1, n2 = g.noise(4, 5), g.noise(26, 6, .62), g.noise(150, 4, .6)
    c = g.voro(46, vec=g.warp(g.P, .02, 24))
    col = g.mix((.030, .021, .015), (.095, .066, .045), (n0 * .5 + n1 * .5).step(.34, .66))
    col = g.mix(col, (.20, .185, .165), c.step(.20, .12) * n0.step(.48, .60) * .8)
    col = g.mulc(col, g.grey(g.ao(.06) * .65 + .35))
    return g.finish(col, n2 * .10 + .88, 0.0, n1 * .009 + n2 * .003, bevel=.006)


def heap():
    so = Solid((-1.22, -1.22, -.10), (1.22, 1.22, .30), .022)
    P = []
    rg = np.random.default_rng(5)
    for i in range(20):   # bourrelet irrégulier, ouvert par endroits
        a = i / 20 * 2 * math.pi
        r = .74 + rg.uniform(-.07, .09)
        q = rg.uniform(.12, .20)
        so.ell((math.cos(a) * r, math.sin(a) * r, -.02), (q * 1.5, q * 1.5, q), .06)
    for i in range(26):   # mottes éboulées
        a, r = rg.uniform(0, 6.283), rg.uniform(.88, 1.10)
        q = rg.uniform(.025, .060)
        so.ell((math.cos(a) * r, math.sin(a) * r, .0), (q * 1.2, q, q), .02)
    so.ell((0, 0, -.030), (.80, .80, .090), .06)   # fond du trou, à peine bombé : la bête s'y tient
    ob = so.mesh('terrier')
    push(ob, lambda P, N: (.028 * NZ(P, 5, 3) + .010 * NZ(P + 2, 17, 2)) * np.clip(np.hypot(P[:, 0], P[:, 1]) * 1.6, .35, 1))
    return decimate(ob, 1500)


def build():
    k = Kit('p_terrier', 512, maxtri=2700)
    k.add(heap(), earth(), keep=True)
    st = stone()
    rg = np.random.default_rng(9)
    for i in range(11):   # pavés arrachés, dressés dans le bourrelet
        a = i / 11 * 2 * math.pi + rg.uniform(-.2, .2)
        r = rg.uniform(.70, .96)
        q = rg.uniform(.85, 1.2, 3) * A([.135, .11, .060])
        z = .10 if r < .84 else .035
        o = decimate(rock(i + 40, q), 90)
        k.add(geo.xf(o, geo.M4(geo.R('Z', math.degrees(a)) @ geo.R('Y', -rg.uniform(18, 62)) @ geo.R('X', rg.uniform(-22, 22)), (math.cos(a) * r, math.sin(a) * r, z))), st)
    finish(k, quality=74)
