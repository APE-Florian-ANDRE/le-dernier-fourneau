"""Boussole noyée : boîtier de laiton verdi, couvercle ouvert, aiguille collée vers le bas. 15 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_boussole', 256, maxtri=1500)
    la = mats.bronze('laiton', (.46, .30, .12), patina=.75, soot=.25, edge=.002)
    ca = mats.cloth('cadran', (.55, .50, .38), weave=500, soot=.25, mud=.15)
    fe = mats.steel('aiguille', (.10, .14, .22), grime=.3)
    k.add(geo.lathe('boite', [(.0005, 0), (.060, 0), (.070, .006), (.072, .024), (.068, .030), (.062, .030), (.060, .018), (.0005, .018)], 26), la)
    k.add(geo.lathe('cadran', [(.0005, .0205), (.059, .0205), (.059, .017), (.0005, .017)], 24), ca)
    k.add(geo.xf(geo.lathe('couvercle', [(.0005, .010), (.050, .008), (.070, 0), (.066, -.003), (.048, .003), (.0005, .005)], 26), geo.M4(geo.R('X', -112), (0, .098, .092))), la)
    k.add(geo.box('charniere', (0, .074, .027), (.016, .006, .006), .002, 1), la)
    k.add(geo.xf(geo.plate('aiguille', [(-.007, 0), (0, -.050), (.007, 0), (0, .046)], .003), geo.M4(geo.R('X', -90), (0, 0, .024))), fe)
    a = np.linspace(0, 2 * math.pi, 14, endpoint=False)
    k.add(geo.sweep('anneau', np.stack([np.cos(a) * .015, -.086 + np.sin(a) * .015, .014 + 0 * a], 1), .003, 5, up=(0, 0, 1), closed=True), la)
    finish(k, quality=76)
