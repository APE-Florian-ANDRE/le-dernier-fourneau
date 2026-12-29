"""Le croc d'Ilse : un croc de halage et sa corde, tranchée net. 60 cm à plat."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_croc', 256, maxtri=2600)
    fe = mats.iron('croc', (.13, .125, .12), rust=.45, wear=1.0, soot=.3, edge=.003)
    co = mats.cloth('corde', (.250, .195, .120), weave=260, twill=True, soot=.3, mud=.35)
    ne = mats.cloth('coupe', (.480, .400, .270), weave=600, soot=.05, mud=.05)
    a = np.radians(np.linspace(-200, 55, 20))
    c = np.stack([np.cos(a) * .058, np.sin(a) * .058, .016 + 0 * a], 1)
    p = np.concatenate([[(-.054, .175, .018), (-.055, .110, .017), (-.056, .060, .016)], c])
    n = len(p)
    k.add(geo.sweep('croc', geo.smooth_path(p, 34), np.interp(np.linspace(0, 1, 34), [0, .6, .9, 1], [.0125, .0135, .010, .0015]), 8, up=(0, 0, 1)), fe)
    b = np.linspace(0, 2 * math.pi, 16, endpoint=False)
    k.add(geo.sweep('anneau', np.stack([-.054 + np.cos(b) * .026, .200 + np.sin(b) * .026, .016 + 0 * b], 1), .0090, 7, up=(0, 0, 1), closed=True), fe)
    q = geo.smooth_path([(-.054, .222, .024), (-.030, .260, .020), (.050, .270, .016), (.130, .210, .016), (.150, .110, .016), (.100, .020, .017), (.160, -.070, .016), (.240, -.060, .016), (.270, .020, .018)], 46)
    k.add(geo.sweep('corde', q, [.0135 + .0014 * (i % 2) for i in range(46)], 7, up=(0, 0, 1)), co)
    k.add([geo.sweep('tour', np.stack([-.044 + np.cos(b) * .021, .240 + j * .012 + 0 * b, .020 + np.sin(b) * .019], 1), .0070, 6, up=(0, 1, 0), closed=True) for j in range(3)], co, it=0)
    d = q[-1] - q[-2]
    d = d / np.linalg.norm(d)
    k.add(geo.xf(geo.lathe('coupe', [(.0005, 0), (.0132, 0), (.0132, .0020), (.0005, .0020)], 10), geo.look(q[-1], d)), ne)
    finish(k, quality=76)
