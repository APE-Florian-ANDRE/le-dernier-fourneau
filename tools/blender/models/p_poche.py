"""La poche d'Ysaure, rendue au village : pleine de braise sur son trépied de fer, le long manche relevé, deux creux là où elle posait les mains. 1,5 m."""
import math
import os
import sys
import numpy as np
from lib import geo, mats, sourd
from lib.bake import Kit, finish
from lib.sdf import Solid, decimate
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from f_fondeuse import POCHE, poche

UP = geo.R('Y', -90)


def build():
    k = Kit('p_poche', 1024, maxtri=9000)
    _, fers, corps, metal = poche()
    fonte = mats.iron('fonte', (.115, .108, .104), rust=.45, wear=1.3, soot=.5, edge=.006)
    fer = mats.iron('fer', (.135, .125, .118), rust=.35, wear=1.5, soot=.35, edge=.004)
    # la poche, dressée : son milieu revient à l'origine, son ouverture vers le haut
    droit = lambda o: geo.xf(geo.xf(o, geo.M4(np.eye(3), (0, 0, -POCHE))), geo.M4(UP, (0, 0, .52)))
    for o in corps:
        k.add(droit(o), fonte, den=1.1, keep=True)
    k.add(droit(fers[-1]), fer, den=1.1)
    k.add(droit(metal), sourd.lueur(scale=.45), den=.9)
    # trépied : couronne et trois pieds
    k.add(geo.sweep('couronne', [(math.cos(a) * .205, math.sin(a) * .205, .37) for a in np.linspace(0, 6.283, 28, endpoint=False)], .014, 7, up=(0, 0, 1), closed=True), fer)
    for i in range(3):
        a = i * 2.094 + .5
        c, s = math.cos(a), math.sin(a)
        k.add(geo.sweep('pied', geo.smooth_path([(c * .205, s * .205, .375), (c * .25, s * .25, .20), (c * .29, s * .29, .015), (c * .345, s * .345, .012)], 10), [.015] * 10, 7), fer)
    # le manche, relevé depuis l'anneau ; deux creux, à la place des mains
    zs = np.linspace(0, 1.22, 34)
    creux = lambda z: .0045 * (math.exp(-((z - .56) / .055) ** 2) + math.exp(-((z - .96) / .055) ** 2))
    M = geo.M4(geo.R('Y', 32), (.215, 0, .53))
    k.add(geo.xf(geo.sweep('manche', [(0, 0, z) for z in zs], [.0205 - creux(z) for z in zs], 10), M), fer, den=1.3)
    k.add(geo.xf(geo.sweep('oeil', [(0, math.cos(a) * .045, 1.262 + math.sin(a) * .045) for a in np.linspace(0, 6.283, 14, endpoint=False)], .012, 7, up=(1, 0, 0), closed=True), M), fer)
    finish(k, quality=78)
