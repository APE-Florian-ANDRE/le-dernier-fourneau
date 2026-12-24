"""L'enclume de la mère de Maud : bigorne double, table polie, un coin manquant, sur un bloc de pierre taillée. Marteau posé dessus. 0,92 m."""
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from lib.body import NZ
from lib.bois import grain
from lib.nodes import G
from lib.sdf import Solid, decimate, push

A = np.array


def stone():
    g = G('pierre')
    n0, n1, n2 = g.noise(5, 5), g.noise(38, 5, .6), g.noise(220, 3)
    col = g.mix((.175, .165, .155), (.30, .285, .265), n0.step(.3, .7))
    col = g.mix(col, (.085, .080, .076), n1.step(.58, .72) * .6)
    col = g.mulc(col, g.grey(g.ao(.05) * .6 + .4))
    return g.finish(col, n1 * .15 + .78, 0.0, n1 * .004 + n2 * .0012, bevel=.006)


def anvil(z0=.46):
    so = Solid((-.52, -.20, z0 - .02), (.52, .20, .95), .0068)
    so.box((0, 0, z0 + .035), (.200, .135, .036), .014, 0)
    so.box((0, 0, z0 + .090), (.145, .100, .030), .016, .045)
    so.box((0, 0, z0 + .185), (.092, .070, .085), .022, .060)
    so.box((0, 0, z0 + .330), (.235, .092, .070), .008, .050)
    so.box((0, 0, z0 + .380), (.235, .092, .024), .005, 0)
    for s in (-1, 1):
        so.chain([((s * .20, 0, z0 + .345), .062), ((s * .32, 0, z0 + .355), .046), ((s * .42, 0, z0 + .372), .026), ((s * .485, 0, z0 + .386), .010)], .02, flat=((0, 0, 1), .86))
    # le coin cassé d'un coup de marteau d'enfant
    so.box((.245, -.105, z0 + .415), (.050, .042, .045), .004, .002, geo.R('Z', 38) @ geo.R('X', 24), op='sub')
    so.box((-.190, .025, z0 + .41), (.013, .013, .08), .001, .002, op='sub')
    ob = so.mesh('aieule')
    push(ob, lambda P, N: .0014 * NZ(P, 16, 3) - .0052 * np.maximum(NZ(P + 3, 18, 2) - .40, 0) * (np.abs(P[:, 1]) > .06))
    return decimate(ob, 3000)


def build():
    k = Kit('p_aieule', 1024, maxtri=6000)
    fer = mats.iron('aieule', (.150, .140, .132), rust=.30, wear=1.9, soot=.30, edge=.009, rough=.36)
    ma = mats.wood('manche', (.20, .12, .06), wear=.9, soot=.25, edge=.002)
    k.add(anvil(), fer, den=1.3, keep=True, sharp=50)
    so = Solid((-.36, -.30, -.02), (.36, .30, .50), .013)
    so.box((0, 0, .225), (.285, .225, .235), .022, 0)
    so.box((0, 0, .040), (.325, .262, .050), .018, .01)
    o = so.mesh('socle')
    push(o, lambda P, N: .007 * NZ(P, 9, 3) + .003 * NZ(P + 5, 40, 2))
    so = decimate(o, 1500)
    k.add(so, stone(), den=.8)
    M = geo.M4(geo.R('Z', -22) @ geo.R('Y', 90), (-.02, .005, .882))
    k.add(geo.xf(grain(geo.sweep('manche', [(0, 0, z) for z in np.linspace(-.22, .15, 7)], [.0150, .0138, .012, .012, .0125, .011, .0105], 8), 2), M), ma)
    k.add(geo.xf(geo.box('tete', (0, 0, .150), (.022, .064, .022), .005, 2), M), fer, den=1.2)
    finish(k, quality=78)
