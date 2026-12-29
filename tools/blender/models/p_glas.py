"""La grande cloche, rendue au village : fendue du bord à l'épaule, pendue à deux chevalets de chêne ferrés. Une masse de bois attend au pied. 2,5 m de haut, face vers -Y."""
import math
import os
import sys
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import band, plank
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from p_cloche import ASIDE, LIP, X, cracked

A = np.array
TOP, SPAN, K = 2.28, 1.02, 1.95       # axe de la poutre, demi-écart des chevalets, échelle de la cloche


def build():
    k = Kit('p_glas', 1024, maxtri=6500)
    bo = mats.wood('chene', (.150, .092, .050), wear=.7, soot=.25, mud=.3, edge=.006)
    fe = mats.iron('fer', (.125, .116, .108), rust=.45, wear=1.1, soot=.35, edge=.004)
    br = mats.bronze('bronze', (.42, .25, .105), patina=.45, wear=1.0, soot=.5, edge=.006)
    co = mats2.rope('corde', turns=40)
    k.add(plank((0, 0, TOP), (1.34, .098, .105), 0, seed=5, bev=.016, wob=.009, cuts=9), bo)
    for s in (-1, 1):
        x = s * SPAN
        # deux jambes croisées sous la poutre, une entretoise, une semelle
        for d in (-1, 1):
            p, q = A([x, d * .74, .05]), A([x, -d * .085, TOP + .16])
            k.add(geo.axisuv(geo.sweep('jambe', np.linspace(p, q, 6), .068, 8, power=5), p, q), bo)
        p, q = A([x, -.44, .92]), A([x, .44, .92])
        k.add(geo.axisuv(geo.sweep('entretoise', np.linspace(p, q, 3), .046, 8, power=5), p, q), bo)
        k.add(plank((x, 0, .045), (.095, .90, .045), 1, seed=12 + s, bev=.013, wob=.006), bo)
        p, q = A([x, 0, .92]), A([x - s * .52, 0, TOP - .08])
        k.add(geo.axisuv(geo.sweep('gousset', np.linspace(p, q, 4), .044, 8, power=5), p, q), bo)
        k.add(geo.box('frette', (s * 1.30, 0, TOP), (.030, .108, .115), .007, 1), fe)
        for z in (-.03, .035):
            k.add(geo.sweep('lien', [(x + z + math.cos(a) * .02, math.cos(a) * .118, TOP + math.sin(a) * .124) for a in np.linspace(0, 6.283, 18, endpoint=False)], .017, 6, up=(1, 0, 0), closed=True), co)
    # la cloche : la même fêlure que ses petites sœurs, tournée vers la place
    zt = TOP - .30 - .652 * K
    back = geo.M4(p=(-(X - .055), -ASIDE, -(LIP - .015)))
    bell = geo.xf(geo.xf(cracked(), back), geo.M4(geo.R('Y', -8) * K, (0, 0, zt)))
    k.add(bell, br, den=1.3, sharp=35)
    for s in (-1, 1):
        k.add(band([(s * .16, -.112, TOP - .20), (s * .16, -.116, TOP + .02), (s * .16, -.096, TOP + .122), (s * .16, .096, TOP + .122), (s * .16, .116, TOP + .02), (s * .16, .112, TOP - .20)], .066, .017, (1, 0, 0), 14), fe)
        k.add(geo.sweep('anse', [(s * .16, 0, TOP - .16), (s * .19, 0, TOP - .24), (s * .10, 0, TOP - .34)], .030, 8), fe)
    k.add(geo.sweep('axe', [(-.24, 0, TOP - .185), (.24, 0, TOP - .185)], .030, 8), fe)
    # la masse de bois, appuyée au chevalet
    p, q = A([.70, -.62, .06]), A([.93, -.30, 1.12])
    k.add(geo.axisuv(geo.sweep('manche', np.linspace(p, q, 5), .022, 8), p, q), bo)
    u = (q - p) / np.linalg.norm(q - p)
    side = np.cross(u, (0, 0, 1)); side /= np.linalg.norm(side)
    c = p + u * .10
    k.add(geo.axisuv(geo.sweep('tete', [c - side * .17, c - side * .15, c + side * .15, c + side * .17], [.082, .092, .092, .082], 12), c - side * .17, c + side * .17), bo)
    finish(k, quality=76)
