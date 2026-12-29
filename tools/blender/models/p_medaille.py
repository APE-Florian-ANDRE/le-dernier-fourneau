"""Médaille d'un roi inconnu : disque d'argent noirci, profil usé, ruban fané. 17 cm avec le ruban."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_medaille', 256, maxtri=1500)
    ar = mats.steel('argent', (.56, .54, .50), grime=.75, rust=0)
    ru = mats.cloth('ruban', (.095, .150, .260), weave=380, soot=.25, mud=.2)
    k.add(geo.lathe('disque', [(.0005, 0), (.046, 0), (.050, .004), (.049, .010), (.044, .0105), (.042, .0075), (.0005, .0075)], 30), ar)
    k.add(geo.xf(geo.plate('profil', [(-.012, -.026), (.012, -.026), (.010, -.012), (.018, -.006), (.015, .000), (.020, .004), (.015, .012), (.012, .022), (-.006, .024), (-.017, .012), (-.015, -.006), (-.008, -.014)], .005), geo.M4(geo.R('X', -90), (0, 0, .0095))), ar)
    for i in range(3):
        k.add(geo.xf(geo.box('pointe', (0, 0, 0), (.0035, .0065, .0025), .001, 1), geo.M4(geo.R('Z', 14 - 14 * i), (-.007 + .008 * i, .029, .0095))), ar)
    a = np.linspace(0, 2 * math.pi, 12, endpoint=False)
    k.add(geo.sweep('belier', np.stack([np.cos(a) * .010, .058 + np.sin(a) * .010, .006 + 0 * a], 1), .0024, 5, up=(0, 0, 1), closed=True), ar)
    for s in (-1, 1):
        P = A([[((s * .010 * v * 2.2) + u * .015, .058 + .085 * v, .007 + .005 * math.sin(v * 7 + s) + .002 * (s + 1)) for u in np.linspace(-1, 1, 4)] for v in np.linspace(0, 1, 9)])
        k.add(geo.outward(geo.grid('ruban', P, thick=.0022)), ru, den=.9, keep=True)
    finish(k, quality=76)
