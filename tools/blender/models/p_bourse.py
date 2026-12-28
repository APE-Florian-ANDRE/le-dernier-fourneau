"""Bourse perdue : cuir ventru noué d'un lacet rouge, trois pièces échappées, une couture qui bâille. 26 cm, face vers -Y Blender."""
import math
import numpy as np
from lib import geo, mats
from lib.body import NZ, folds
from lib.bake import Kit, finish
from lib.sdf import Solid, decimate, push

A = np.array


def coin(p, tilt, seed):
    """Pièce de Val-Tison : disque à bourrelet, enclume frappée au centre."""
    o = geo.lathe('piece', [(.0004, -.0014), (.0125, -.0014), (.0135, 0), (.0125, .0018), (.0108, .0011), (.0004, .0011)], 12, cap=(False, False))
    e = geo.box('frappe', (0, 0, .0014), (.0055, .0022, .0007), .0003, 1)
    return geo.xf(geo.join([o, e], 'piece'), geo.M4(geo.R('X', tilt[0]) @ geo.R('Y', tilt[1]) @ geo.R('Z', seed * 47), p))


def build():
    k = Kit('p_bourse', 256, maxtri=1500)
    cu = mats.leather('cuir', (.165, .082, .040), wear=.9, soot=.25, mud=.35, edge=.003)
    li = mats.cloth('lacet', (.260, .030, .018), weave=300, soot=.15, mud=.1)
    la = mats.bronze('or', (.62, .40, .13), patina=.15, soot=.15, edge=.001)
    so = Solid((-.13, -.12, -.01), (.13, .12, .22), .0055)
    so.ell((0, 0, .062), (.092, .082, .064), .02)
    so.ell((.030, -.012, .045), (.070, .066, .046), .03)
    so.cone((0, 0, .100), (-.012, .004, .150), .050, .022, .03)
    so.cone((-.012, .004, .150), (-.022, .008, .186), .020, .044, .012)
    so.cone((-.020, .008, .180), (-.026, .010, .215), .026, .050, .004, op='sub')
    so.cut((0, 0, .002), (0, 0, -1))
    b = so.mesh('sac')
    a0 = lambda P: np.arctan2(P[:, 0], -P[:, 1])
    push(b, lambda P, N: (.0050 * np.sin(a0(P) * 9 + 1.5) * np.clip((P[:, 2] - .070) / .06, 0, 1) + .0020 * NZ(P, 30, 2)).astype(np.float32))
    decimate(b, 820)
    k.add(b, cu)
    a = np.linspace(0, 2 * math.pi, 16, endpoint=False)
    for i in range(2):
        k.add(geo.sweep('lacet', np.stack([-.012 + np.cos(a) * .0265, .004 + np.sin(a) * .0265, .146 + .007 * i + .003 * np.sin(a + i * 2)], 1), .0040, 5, up=(0, 0, 1), closed=True), li)
    for sx, L in ((-1, .085), (1, .062)):
        q = geo.smooth_path([(-.012 + sx * .006, -.024, .150), (-.012 + sx * .030, -.062, .132), (-.010 + sx * .046, -.088, .150 - L), (sx * .060, -.100, .012)], 12)
        k.add(geo.sweep('brin', q, [.0036] * 10 + [.0060, .004], 5), li)
    k.add([coin((-.075, -.088, .0030), (3, -4), 1), coin((-.050, -.108, .0052), (14, 6), 2), coin((.088, -.070, .0032), (-4, 5), 3)], la)
    finish(k, quality=76)
