"""Grappin d'Ilse : trois griffes de fer autour d'un corps rivé, œil au talon. Origine à l'œil, griffes vers le haut (+Y dans le jeu)."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('w_grappin', 512, maxtri=2600)
    ir = mats.iron('griffe', (.160, .150, .143), rust=.32, wear=1.4, soot=.4, edge=.0025, rough=.42)
    br = mats.bronze('laiton', (.45, .27, .11), patina=.4, soot=.45, edge=.0015)
    a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    k.add(geo.sweep('oeil', np.stack([np.cos(a) * .020, 0 * a, np.sin(a) * .020], 1), .0056, 7, up=(0, 1, 0), closed=True), ir)
    k.add(geo.lathe('corps', [(.0050, .018), (.0150, .024), (.0170, .040), (.0145, .090), (.0180, .118), (.0135, .142), (.0060, .178), (.0004, .205)], 16), ir)
    k.add(geo.lathe('frette', [(.0150, .058), (.0200, .062), (.0200, .076), (.0150, .080)], 16), br)
    for i in range(3):
        c, s = math.cos(i * 2.0944), math.sin(i * 2.0944)
        q = [(r * c, r * s, z) for r, z in ((.010, .108), (.045, .128), (.078, .112), (.092, .072), (.082, .036))]
        k.add(geo.sweep('griffe', geo.smooth_path(q, 16), np.interp(np.linspace(0, 1, 16), [0, .35, .8, 1], [.0105, .0095, .0062, .0008]), 8, (1, .75), up=(-s, c, 0)), ir)
    finish(k)
