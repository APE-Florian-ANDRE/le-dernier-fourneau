"""Pot à résine : godet de terre cuite cerclé, plein d'une résine d'ambre qui déborde, spatule de bois plantée. 24 cm de haut."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish
from lib.bois import plank

A = np.array


def build():
    k = Kit('p_resine', 256, maxtri=1900)
    te = mats.leather('terre', (.300, .130, .070), wear=.5, soot=.35, mud=.3, edge=.003)
    am = mats2.wax('ambre', (.720, .270, .030), soot=.02)
    fe = mats.iron('cercle', (.125, .116, .108), rust=.6, wear=.8, soot=.3, edge=.002)
    bo = mats.wood('spatule', (.205, .135, .080), wear=.7, soot=.2, mud=.1, edge=.003)
    k.add(geo.lathe('pot', [(.0005, 0), (.056, 0), (.070, .020), (.084, .075), (.086, .120), (.078, .146), (.084, .160), (.078, .164), (.071, .150), (.0005, .140)], 22), te)
    k.add(geo.lathe('resine', [(.0005, .163), (.030, .161), (.060, .156), (.0735, .148), (.0735, .138), (.0005, .138)], 20), am)
    for a, L in ((-1.9, .085), (-1.35, .050), (.9, .068)):
        n = 9
        q = np.linspace(0, 1, n)
        rr = np.interp(q, [0, .22, .5, 1], [.066, .086, .089, .088])
        z = np.interp(q, [0, .22, 1], [.157, .163, .163 - L])
        P = np.stack([np.cos(a) * rr, np.sin(a) * rr, z], 1)
        k.add(geo.sweep('coulure', P, [.010] * (n - 3) + [.0095, .0120, .0070], 7), am)
    a = np.linspace(0, 2 * math.pi, 24, endpoint=False)
    k.add(geo.sweep('cercle', np.stack([np.cos(a) * .0865, np.sin(a) * .0865, .098 + 0 * a], 1), .0050, 5, up=(0, 0, 1), closed=True), fe)
    k.add(plank((.024, .016, .185), (.012, .005, .070), 2, geo.R('Y', 17) @ geo.R('X', -9), seed=4, bev=.003), bo)
    finish(k, quality=76)
