"""Sac d'un garde qui n'est pas revenu : havresac affaissé, couverture roulée dessus, une poignée d'épée et un gantelet en dépassent. 62 cm de haut."""
import math
import numpy as np
from lib import geo, mats
from lib.body import NZ
from lib.bake import Kit, finish
from lib.sdf import Solid, decimate, push

A = np.array


def build():
    k = Kit('p_sac', 512, maxtri=4200)
    to = mats.cloth('toile', (.215, .180, .115), weave=130, soot=.25, mud=.45, var=.6)
    la = mats.cloth('couverture', (.150, .175, .215), weave=90, soot=.2, mud=.15, var=.6)
    cu = mats.leather('sangle', (.110, .058, .032), wear=.9, soot=.3, mud=.3, edge=.003)
    fe = mats.iron('acier', (.330, .325, .315), rust=.25, wear=.9, soot=.2, edge=.003)
    br = mats.bronze('laiton', (.42, .28, .11), patina=.3, soot=.3, edge=.002)
    so = Solid((-.25, -.21, -.02), (.25, .21, .44), .013)
    so.ell((0, 0, .150), (.195, .140, .165), 0)
    so.ell((.020, .01, .270), (.155, .110, .110), .06)
    so.ell((-.110, -.060, .080), (.090, .080, .080), .05)
    so.ell((.110, -.105, .130), (.072, .050, .075), .015)
    so.cut((0, 0, .004), (0, 0, -1), .008)
    b = so.mesh('sac')
    push(b, lambda P, N: (.0085 * np.sin(P[:, 0] * 26 + P[:, 2] * 34) * np.clip((P[:, 2] - .10) / .2, 0, 1) + .0060 * NZ(P, 11, 2)).astype(np.float32))
    decimate(b, 1200)
    k.add(b, to)
    # rabat
    u, v = np.linspace(-1, 1, 11), np.linspace(0, 1, 8)
    P = A([[(x * (.150 - .012 * q) + .018, .070 - .235 * q, .372 - .010 * x * x - .150 * max(0, q - .52) ** 1.1 * 2.2 + .006 * math.sin(x * 7 + q * 5)) for x in u] for q in v])
    k.add(geo.outward(geo.grid('rabat', P, thick=.008)), to, den=.9, keep=True)
    # couverture roulée
    k.add(geo.xf(geo.lathe('rouleau', [(.0005, -.185), (.040, -.187), (.058, -.180), (.060, -.06), (.057, 0), (.060, .07), (.058, .180), (.040, .187), (.0005, .185)], 16), geo.M4(geo.R('Y', 90) @ geo.R('X', 4), (.012, .035, .420))), la)
    a = np.linspace(0, 2 * math.pi, 18, endpoint=False)
    for x in (-.085, .105):
        k.add(geo.sweep('sangle', np.stack([x + 0 * a, .035 + np.cos(a) * .064, .420 + np.sin(a) * .064], 1), .0062, 5, up=(1, 0, 0), closed=True), cu)
        k.add(geo.sweep('courroie', geo.smooth_path([(x, -.020, .385), (x, -.150, .310), (x, -.172, .215), (x, -.155, .150)], 9), .0070, 5), cu)
        k.add(geo.box('boucle', (x, -.176, .235), (.016, .006, .014), .002, 1), br)
    # poignée d'épée, sortie de biais derrière le rouleau
    M = geo.M4(geo.R('Y', 24) @ geo.R('X', -10), (.120, .085, .330))
    k.add(geo.xf(geo.box('lame', (0, 0, -.02), (.022, .0045, .120), .002, 1), M), fe)
    k.add(geo.xf(geo.box('garde', (0, 0, .108), (.082, .012, .010), .004, 2), M), br)
    k.add(geo.xf(geo.lathe('fusee', [(.0005, .115), (.0125, .116), (.0150, .150), (.0125, .185), (.0140, .205), (.0005, .206)], 10), M), cu)
    k.add(geo.xf(geo.lathe('pommeau', [(.0005, .203), (.016, .206), (.022, .221), (.016, .236), (.0005, .240)], 12), M), br)
    # gantelet posé contre le sac
    M = geo.M4(geo.R('Z', -28) @ geo.R('X', 74), (-.205, -.120, .040))
    k.add(geo.xf(geo.lathe('manchette', [(.030, 0), (.036, .010), (.044, .070), (.058, .120), (.053, .121), (.039, .070), (.030, .012)], 14, cap=(False, False)), M), fe)
    k.add(geo.xf(geo.box('main', (0, 0, -.040), (.036, .015, .042), .010, 2), M), fe)
    for i in range(4):
        k.add(geo.xf(geo.box('doigt', (-.027 + .018 * i, -.008, -.104 + .005 * abs(i - 1.5)), (.0078, .0095, .030), .004, 1), M), fe)
    finish(k, quality=76)
