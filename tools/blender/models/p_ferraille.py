"""Ferraille de galerie : un fer de pic sans manche, trois maillons, deux crampons de rail et une plaque percée, en tas. 46 cm."""
import math
import numpy as np
from lib import geo, mats
from lib.bake import Kit, finish

A = np.array


def link(c, rot, L=.040, R=.022, r=.0075):
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    P = np.stack([np.cos(a) * R + np.sign(np.cos(a)) * L * .5, np.sin(a) * R, 0 * a], 1)
    return geo.xf(geo.sweep('maillon', P, r, 6, up=(0, 0, 1), closed=True), geo.M4(rot, c))


def build():
    k = Kit('p_ferraille', 256, maxtri=1900)
    fe = mats.iron('fer', (.120, .112, .106), rust=.55, wear=.9, soot=.2, edge=.003)
    ro = mats.iron('rouille', (.150, .100, .072), rust=.95, wear=.6, soot=.2, edge=.003)
    # fer de pic : deux bras courbes et l'oeil
    q = np.linspace(-1, 1, 13)
    P = np.stack([q * .215, .02 + 0 * q, .066 - .040 * q ** 2], 1)
    k.add(geo.sweep('pic', P, [float(.0050 + .0170 * (1 - abs(v)) ** .6) for v in q], 8), fe)
    k.add(geo.xf(geo.box('oeil', (0, 0, 0), (.030, .027, .026), .006, 2), geo.M4(geo.R('Y', 4), (0, .02, .064))), fe)
    # crampons
    for i, (x, y, a) in enumerate(((-.075, -.070, 24), (.085, -.055, -38))):
        M = geo.M4(geo.R('Z', a) @ geo.R('Y', 90), (x, y, .013 + .006 * i))
        k.add(geo.xf(geo.box('crampon', (0, 0, 0), (.0095, .0095, .076), .002, 1), M), ro)
        k.add(geo.xf(geo.box('tete', (.007, 0, .076), (.019, .015, .009), .003, 1), M), ro)
    # maillons
    for i, (c, z, x) in enumerate((((.020, -.105, .010), 12, 4), ((.076, -.112, .018), -30, 72), ((.128, -.095, .010), 40, 8))):
        k.add(link(c, geo.R('Z', z) @ geo.R('X', x)), fe)
    # plaque pliée
    k.add(geo.xf(geo.box('plaque', (0, 0, 0), (.080, .052, .0045), .002, 1), geo.M4(geo.R('Z', 18) @ geo.R('X', 14) @ geo.R('Y', -7), (-.105, .075, .022))), ro)
    finish(k, quality=76)
