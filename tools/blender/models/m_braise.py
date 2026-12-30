"""Braise noire gardée : un caillou de laitier encore vif, pris dans trois griffes de fer sur un cordon. Poignet droit."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from models.m_commun import at, rad

A = np.array


def build():
    k = Kit('m_braise', 512, maxtri=2600)
    em = mats2.ember('braise', 1.0)
    fe = mats.iron('griffe', (.12, .115, .11), rust=.25, wear=1.0, soot=.6, edge=.0010, rough=.45)
    cu = mats.leather('lacet', (.060, .034, .020), wear=.7, soot=.5, mud=0, edge=.0010)
    a = np.linspace(0, 2 * math.pi, 60, endpoint=False)
    for dz in (-.0024, .0024):
        k.add(geo.sweep('lacet', A([at(t, rad(.254) + .0022 + .0003 * math.sin(t * 9 + dz * 900), .254 + dz) for t in a]), .0019, 7, closed=True), cu)
    t0 = .25
    B = np.eye(4); B[:3, 2] = [math.cos(t0), math.sin(t0), 0]; B[:3, 1] = [0, 0, 1]; B[:3, 0] = np.cross(B[:3, 1], B[:3, 2]); B[:3, 3] = at(t0, rad(.254) + .0025, .254)
    R = lambda P: P * (1 + .10 * np.sin(P[..., :1] * 520 + 1) + .09 * np.sin(P[..., 1:2] * 610 + P[..., 2:3] * 380))
    th, ph = np.meshgrid(np.linspace(0, 2 * math.pi, 22, endpoint=False), np.linspace(.02, math.pi - .02, 13))
    P = np.stack([np.sin(ph) * np.cos(th) * .0098, np.sin(ph) * np.sin(th) * .0112, .0068 - np.cos(ph) * .0074], -1)
    k.add(geo.xf(geo.outward(geo.grid('caillou', R(P), True)), B), em)
    for i in range(3):
        q = math.radians(90 + 120 * i)
        k.add(geo.xf(geo.sweep('griffe', geo.smooth_path([(math.cos(q) * r, math.sin(q) * r, z) for r, z in ((.0070, -.0008), (.0122, .0022), (.0125, .0080), (.0082, .0138), (.0050, .0150))], 14), np.linspace(.0016, .0008, 14), 6), B), fe)
    k.add(geo.xf(geo.lathe('assise', [(.0005, -.0012), (.0085, -.0012), (.0092, 0), (.0080, .0010), (.0005, .0010)], 20), B), fe)
    finish(k, quality=80)
