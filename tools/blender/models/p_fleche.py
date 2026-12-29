"""La flèche de Sifa : plantée dans trois pierres, penchée, l'empenne grise et un fil bleu. 58 cm."""
import math
import numpy as np
from lib import geo, mats, mats2
from lib.bake import Kit, finish

A = np.array


def build():
    k = Kit('p_fleche', 256, maxtri=1900)
    bo = mats.wood('fut', (.300, .205, .115), wear=.6, soot=.15, edge=.001)
    pl = mats.cloth('plume', (.200, .205, .215), weave=700, soot=.15, mud=.1)
    fi = mats.cloth('fil', (.060, .120, .260), weave=600, soot=.1, mud=.1)
    pi = mats.iron('pierre', (.165, .165, .172), rust=.0, wear=.3, soot=.2, pits=1.4)
    M = geo.M4(geo.R('Y', 16) @ geo.R('X', -7), (0, 0, .02))
    k.add(geo.xf(geo.sweep('fut', [(0, 0, -.03), (.0015, 0, .28), (0, 0, .560)], [.0052, .0056, .0050], 7), M), bo)
    for i in range(3):
        R = geo.M4(geo.R('Z', 120 * i + 20))
        k.add(geo.xf(geo.plate('plume', [(.004, .400), (.024, .418), (.030, .505), (.022, .535), (.004, .520)], .0016), M @ R), pl)
    for z in (.392, .398, .404, .530):
        a = np.linspace(0, 2 * math.pi, 10, endpoint=False)
        k.add(geo.xf(geo.sweep('fil', np.stack([np.cos(a) * .0062, np.sin(a) * .0062, z + 0 * a], 1), .0024, 5, up=(0, 0, 1), closed=True), M), fi)
    k.add(geo.xf(geo.sweep('brin', geo.smooth_path([(.006, 0, .398), (.030, .010, .380), (.040, .016, .335), (.052, .010, .300)], 12), .0022, 5), M), fi)
    for (x, y, s, rz) in ((-.070, .010, .062, 10), (.052, .058, .052, 70), (.034, -.066, .056, 130)):
        k.add(geo.xf(geo.box('pierre', (0, 0, 0), (s, s * .74, s * .46), s * .22, 2, taper=.78), geo.M4(geo.R('Z', rz) @ geo.R('X', 7), (x, y, s * .36))), pi)
    finish(k, quality=76)
