"""Lanterne de guet à main, pendue à une hampe de lance plantée fer en bas. 1,35 m. Sa flamme est posée par le jeu, qui la fait faiblir ou reprendre."""
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish
from models.p_lampe_mine import C, crook

A = np.array


def build():
    k = Kit('p_lampe_guet', 512, maxtri=3000)
    bo = mats.wood('hampe', (.120, .078, .048), soot=.4, wear=.7, mud=.4, edge=.004)
    fe = mats.iron('cage', (.118, .112, .106), rust=.45, wear=1.0, soot=.45, edge=.003)
    dr = mats.cloth('drap', (.055, .085, .150), weave=420, soot=.3, mud=.3)
    p = geo.smooth_path([(-.030, .045, -.22), (-.010, .012, .45), (0, 0, 1.33)], 16)
    k.add(geo.sweep('hampe', p, .0185, 10), bo)
    k.add(geo.xf(geo.lathe('talon', [(.0005, -.030), (.010, -.024), (.022, .010), (.023, .070), (.0185, .076)], 12), geo.M4(geo.R('X', 180), (0, 0, 1.345))), fe)
    k.add(geo.xf(geo.lathe('bague', [(.020, -.014), (.025, -.010), (.025, .010), (.020, .014)], 12, cap=(False, False)), geo.M4(np.eye(3), (0, 0, .955))), fe)
    crook(k, fe, 1.03)
    y = C[1]
    k.add(geo.box('fond', (0, y, .672), (.062, .062, .012), .004, 1), fe)
    k.add(geo.xf(geo.lathe('toit', [(.094, .886), (.090, .896), (.034, .934), (.018, .940), (.014, .950), (.0005, .952)], 4), geo.M4(geo.R('Z', 45), (0, y, 0))), fe)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.add(geo.sweep('montant', [(sx * .054, y + sy * .054, .672), (sx * .058, y + sy * .058, .890)], .0052, 5), fe)
    for s in (-1, 1):
        k.add(geo.sweep('barreau', [(-.056, y + s * .056, .782), (.056, y + s * .056, .782)], .0036, 5), fe)
        k.add(geo.sweep('barreau', [(s * .056, y - .056, .782), (s * .056, y + .056, .782)], .0036, 5), fe)
    # le ruban de la garde, noué haut
    a = np.linspace(0, 2 * np.pi, 15)
    k.add(geo.sweep('tour', np.stack([np.cos(a) * .024, np.sin(a) * .024, 1.16 + .005 * np.sin(a)], 1), [.010] * 15, 6, (1, 1.3)), dr)
    for s, n in ((1, .24), (-1, .17)):
        q = geo.smooth_path([(.022 * s, .010, 1.158), (.050 * s, .020, 1.135), (.062 * s, .030, 1.16 - n * .6), (.048 * s, .022, 1.15 - n)], 12)
        k.add(geo.sweep('ruban', q, np.interp(np.linspace(0, 1, 12), [0, .2, 1], [.010, .020, .023]), 6, (1.2, .18), up=(0, 1, 0)), dr)
    finish(k, quality=78)
