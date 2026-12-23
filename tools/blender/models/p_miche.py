"""Miche de campagne, 25 cm : pâton allongé, trois grignes ouvertes, croûte cuite et farinée. Origine au sol, sous la miche."""
import numpy as np
from lib import geo
from lib.bake import Kit, finish
from lib.nodes import G
from lib.sdf import Noise, Solid, coords, decimate, smooth

A = np.array
L, W, H = .125, .070, .050
CUTS = (-.058, .0, .058)


def path(x0, n=9):
    """Coup de lame en biais, posé sur le dos de la miche."""
    u = np.linspace(-1, 1, n)
    x, y = x0 + .030 * u, .046 * u
    r = np.clip(1 - (x / L) ** 2 - (y / W) ** 2, .02, 1)
    return np.stack([x, y, .040 + H * np.sqrt(r)], 1), u


def crust():
    g = G('croute')
    x, y, z = g.xyz(g.P)
    n0, n1, n2 = g.noise(14, 4), g.noise(60, 5, .6), g.noise(330, 4, .65)
    open_ = g.attr('fil')
    top = z.step(.015, .085)
    bake = (top * .62 + n0 * .55 + n1 * .25 - .12).sat()
    col = g.mix((.42, .215, .075), (.225, .082, .022), bake.step(.25, .72))
    col = g.mix(col, (.075, .026, .010), bake.step(.70, 1.0) * .8)
    # la mie saisie des grignes reste claire, son bord brûle
    crumb = g.mix((.60, .385, .175), (.42, .215, .075), n1.step(.35, .7))
    col = g.mix(col, crumb, open_.step(.45, .80))
    col = g.mix(col, (.085, .030, .011), open_.step(.10, .32) * open_.step(.62, .40) * .75)
    flour = (n1 * .6 + n2 * .6).step(.60, .80) * top * open_.step(.35, .10)
    col = g.mix(col, (.70, .63, .52), flour * .50)
    col = g.mulc(col, g.grey(g.ao(.02) * .55 + .45))
    crack = g.voro(75, 'DISTANCE_TO_EDGE', g.warp(g.P, .008, 60)).step(0, .05)
    return g.finish(col, n1 * .25 + .58 + flour * .2, 0.0, n1 * .0016 + n2 * .0005 + crack * .0007, bevel=0, ao=.05)


def build():
    k = Kit('p_miche', 512, maxtri=2000)
    so = Solid((-.150, -.095, -.010), (.150, .095, .120), .0026)
    so.ell((0, 0, .040), (L, W, H), 0)
    so.ell((-.030, .004, .040), (.085, .074, .052), .02)
    for x0 in CUTS:
        P, u = path(x0)
        r = .0135 * np.sqrt(np.clip(1 - .85 * u ** 2, .05, 1))
        so_pts = [(tuple(p + A([0, 0, .002])), float(q)) for p, q in zip(P, r)]
        for (a, ra), (b, rb) in zip(so_pts[:-1], so_pts[1:]):
            so.cone(a, b, ra, rb, .003, op='sub')
        # oreille : la lèvre soulevée par le four
        Q = P + A([.0145, -.006, -.0015])
        so.chain([(tuple(p), float(.0050 * np.sqrt(max(.05, 1 - v * v)))) for p, v in zip(Q, u)], .005)
    so.cut((0, 0, 0), (0, 0, -1), .006)
    nz = Noise(9)
    so.displace(lambda P: .0032 * nz(P.astype(np.float32), 22, 2), .012)
    ob = so.mesh('miche')
    smooth(ob, 1, .4)
    decimate(ob, 1950)
    C = coords(ob).astype(float)
    d = np.full(len(C), 9.0)
    for x0 in CUTS:
        P, u = path(x0, 33)
        w = .0150 * np.sqrt(np.clip(1 - .85 * u ** 2, .05, 1))
        d = np.minimum(d, (np.linalg.norm(C[:, None] - P[None], axis=2) / w).min(1))
    geo.attr(ob, 'fil', np.clip(1.55 - d, 0, 1))
    k.add(ob, crust(), sharp=60, keep=True)
    finish(k, quality=76)
