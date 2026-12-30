"""Bracelet d'un trait gardé : deux cordons tressés, un jeton de descente percé. Poignet gauche."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from models.m_commun import at, rad

A = np.array


def build():
    k = Kit('m_bracelet', 512, maxtri=2600)
    co = mats2.rope('cordon', (.20, .115, .060), turns=60, soot=.35)
    br = mats.bronze('jeton', (.46, .27, .11), patina=.35, wear=1.2, soot=.35, edge=.0012)
    a = np.linspace(0, 2 * math.pi, 72, endpoint=False)
    for s in (0, math.pi):
        k.add(geo.sweep('cordon', A([at(t, rad(.250) + .0028 + .0016 * math.cos(t * 14 + s), .250 + .0026 * math.sin(t * 14 + s)) for t in a]), .0021, 7, closed=True), co)
    # Le jeton pend à plat sur l'acier, percé près du bord.
    t0 = .25
    d = geo.lathe('jeton', [(.0005, 0), (.0118, 0), (.0128, .0008), (.0128, .0017), (.0115, .0024), (.0098, .0018), (.0005, .0019)], 28)
    B = np.eye(4); B[:3, 2] = [math.cos(t0), math.sin(t0), 0]; B[:3, 1] = [0, 0, 1]; B[:3, 0] = np.cross(B[:3, 1], B[:3, 2]); B[:3, 3] = at(t0, rad(.232) + .0020, .232)
    k.add(geo.xf(d, B), br)
    for i in range(3):
        k.add(geo.xf(geo.box('trait', (0, 0, 0), (.0008, .0042 - .0009 * i, .0006), .0003, 1), B @ geo.M4(geo.R('Z', 6 * i), (-.0035 + .0035 * i, -.001, .0022))), br)
    c = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    k.add(geo.sweep('anneau', A([at(t0, rad(.243) + .0042 + .0030 * math.cos(t), .2445 + .0052 * math.sin(t)) for t in c]), .0009, 6, closed=True), br)
    finish(k, quality=80)
